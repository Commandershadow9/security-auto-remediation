"""
🔄 Self-Healing Loop
Versucht Fixes bis zu 3x, lernt von Fehlern, eskaliert wenn nötig
"""

import asyncio
from datetime import datetime
from typing import Dict, Any, List, Optional
import discord


class SelfHealingCoordinator:
    """
    Koordiniert Self-Healing mit Retry-Logik
    - Max 3 Versuche pro Fix
    - AI lernt von vorherigen Fehlern
    - Eskalation zu Human bei Max Retries
    - Circuit Breaker bei zu vielen Failures
    """

    def __init__(self, config, logger, ai_analyzer, auto_remediation_engine):
        self.config = config
        self.logger = logger
        self.ai = ai_analyzer
        self.engine = auto_remediation_engine

        # Failure Tracking
        self.failure_history: Dict[str, List[Dict]] = {}
        self.circuit_breaker_count = 0
        self.circuit_breaker_active = False
        self.circuit_breaker_reset_time = None

        # Config laden
        retry_config = getattr(config, 'ai', {}).get('auto_remediation', {}).get('retry', {})
        self.max_attempts = retry_config.get('max_attempts', 3)
        self.learn_from_failures = retry_config.get('learn_from_failures', True)
        self.escalate_after_max = retry_config.get('escalate_after_max', True)

        # Circuit Breaker Config
        safety = getattr(config, 'ai', {}).get('auto_remediation', {}).get('safety', {})
        cb_config = safety.get('circuit_breaker', {})
        self.circuit_breaker_enabled = cb_config.get('enabled', True)
        self.circuit_breaker_threshold = cb_config.get('failure_threshold', 5)
        self.circuit_breaker_reset_minutes = cb_config.get('reset_timeout_minutes', 60)

    async def heal_with_retry(
        self,
        vuln: Dict[str, Any],
        project: str,
        repo_path,
        discord_channel
    ) -> Dict[str, Any]:
        """
        Self-Healing Loop mit bis zu 3 Versuchen
        """
        vuln_id = vuln.get('cve_id', 'unknown')
        attempt = 0
        previous_failures = []

        # Circuit Breaker Check
        if self.circuit_breaker_active:
            return await self._handle_circuit_breaker_active(vuln_id, discord_channel)

        self.logger.info(f"🔄 Starting Self-Healing Loop for {vuln_id}")

        while attempt < self.max_attempts:
            attempt += 1

            self.logger.info(f"🔄 Attempt {attempt}/{self.max_attempts} for {vuln_id}")

            try:
                # Discord Update
                await self._send_attempt_update(discord_channel, vuln_id, attempt, self.max_attempts)

                # AI-Analyse (mit Context von vorherigen Fehlern!)
                ai_result = await self._analyze_with_failure_context(
                    vuln,
                    previous_failures
                )

                # Approval Check (wenn nötig)
                if await self._requires_approval(ai_result, vuln):
                    approved = await self._request_and_wait_approval(
                        vuln,
                        ai_result,
                        discord_channel
                    )

                    if not approved:
                        return {
                            'status': 'rejected',
                            'reason': 'Human rejected fix',
                            'attempts': attempt
                        }

                # Dry-Run
                dry_run_ok = await self.engine._dry_run_simulation(ai_result, repo_path)
                if not dry_run_ok:
                    raise Exception("Dry-run validation failed")

                # Rollback Test
                rollback_ok = await self.engine._test_rollback_strategy(ai_result, repo_path)
                if not rollback_ok:
                    raise Exception("Rollback test failed")

                # Apply Fix
                git_branch, git_commit = await self.engine._generate_and_apply_fix(ai_result, repo_path)

                # Run Tests
                test_result = await self.engine._run_tests(repo_path, discord_channel)

                if test_result['passed']:
                    # ✅ SUCCESS!
                    self.logger.info(f"✅ Self-Healing SUCCESS after {attempt} attempt(s)")

                    await self._send_success_update(
                        discord_channel,
                        vuln_id,
                        attempt,
                        git_branch,
                        git_commit
                    )

                    # Reset Circuit Breaker bei Erfolg
                    self.circuit_breaker_count = max(0, self.circuit_breaker_count - 1)

                    return {
                        'status': 'success',
                        'attempts': attempt,
                        'git_branch': git_branch,
                        'git_commit': git_commit
                    }
                else:
                    # ❌ Tests failed
                    error_msg = test_result.get('error', 'Tests failed')
                    raise Exception(f"Tests failed: {error_msg}")

            except Exception as e:
                self.logger.error(f"❌ Attempt {attempt} failed: {e}")

                # Speichere Failure
                failure = {
                    'attempt': attempt,
                    'error': str(e),
                    'timestamp': datetime.now().isoformat(),
                    'ai_analysis': ai_result if 'ai_result' in locals() else None
                }
                previous_failures.append(failure)

                # Discord Update
                await self._send_failure_update(
                    discord_channel,
                    vuln_id,
                    attempt,
                    self.max_attempts,
                    str(e)
                )

                # Wenn nicht letzter Versuch: AI analysiert Fehler
                if attempt < self.max_attempts:
                    await self._send_retry_analysis(discord_channel, vuln_id, str(e))
                    await asyncio.sleep(5)  # Kurze Pause vor Retry

        # Max Attempts erreicht
        self.logger.error(f"❌ Self-Healing FAILED after {self.max_attempts} attempts")

        # Circuit Breaker increment
        self.circuit_breaker_count += 1
        await self._check_circuit_breaker()

        # Human Escalation
        if self.escalate_after_max:
            await self._escalate_to_human(
                vuln,
                previous_failures,
                discord_channel
            )

        return {
            'status': 'failed',
            'attempts': self.max_attempts,
            'failures': previous_failures,
            'escalated': self.escalate_after_max
        }

    async def _analyze_with_failure_context(
        self,
        vuln: Dict,
        previous_failures: List[Dict]
    ) -> Dict[str, Any]:
        """
        AI-Analyse mit Context von vorherigen Fehlern
        AI sieht was vorher schief ging und versucht einen anderen Ansatz
        """
        if not previous_failures or not self.learn_from_failures:
            # Erste Analyse ohne Context
            return await self.ai.dual_analyze(vuln)

        # AI bekommt Context von Failures
        vuln_with_context = vuln.copy()
        vuln_with_context['previous_attempts'] = [
            {
                'attempt': f['attempt'],
                'error': f['error'],
                'what_was_tried': f.get('ai_analysis', {}).get('fix_strategy', {})
            }
            for f in previous_failures
        ]
        vuln_with_context['instruction'] = (
            "WICHTIG: Die vorherigen Versuche sind gescheitert! "
            "Analysiere die Fehler und versuche einen ANDEREN Ansatz. "
            "Was kann anders gemacht werden?"
        )

        return await self.ai.dual_analyze(vuln_with_context)

    async def _requires_approval(self, ai_result: Dict, vuln: Dict) -> bool:
        """Prüft ob Human Approval nötig ist basierend auf Config"""
        approval_mode = getattr(self.config, 'ai', {}).get('auto_remediation', {}).get('approval_mode', 'balanced')
        rules = getattr(self.config, 'ai', {}).get('auto_remediation', {}).get('approval_rules', {})

        # PARANOID: Alles braucht Approval
        if approval_mode == 'paranoid':
            return True

        # AGGRESSIVE: Fast nichts braucht Approval
        if approval_mode == 'aggressive':
            # Nur Database Changes
            if rules.get('require_for_database', True):
                if 'database' in str(ai_result.get('fix_strategy', {})).lower():
                    return True
            return False

        # BALANCED (Default)
        severity = vuln.get('severity', '')
        required_severities = rules.get('require_for_severity', ['CRITICAL'])

        if severity in required_severities:
            return True

        if rules.get('require_for_breaking_change', True):
            if ai_result.get('o1_analysis', {}).get('breaking_change_risk', '') == 'high':
                return True

        if rules.get('require_for_database', True):
            if 'database' in str(ai_result.get('fix_strategy', {})).lower():
                return True

        return False

    async def _check_circuit_breaker(self):
        """Prüft und aktiviert Circuit Breaker wenn nötig"""
        if not self.circuit_breaker_enabled:
            return

        if self.circuit_breaker_count >= self.circuit_breaker_threshold:
            self.circuit_breaker_active = True
            self.circuit_breaker_reset_time = datetime.now() + timedelta(
                minutes=self.circuit_breaker_reset_minutes
            )

            self.logger.critical(
                f"🚨 CIRCUIT BREAKER ACTIVATED! "
                f"{self.circuit_breaker_count} failures detected. "
                f"Auto-Remediation STOPPED for {self.circuit_breaker_reset_minutes} minutes."
            )

            # TODO: Discord Notification

    async def _handle_circuit_breaker_active(self, vuln_id: str, channel) -> Dict:
        """Behandelt Request während Circuit Breaker aktiv ist"""
        self.logger.warning(f"Circuit Breaker active - rejecting {vuln_id}")

        # Check if should reset
        if datetime.now() >= self.circuit_breaker_reset_time:
            self.logger.info("Circuit Breaker timeout reached - resetting")
            self.circuit_breaker_active = False
            self.circuit_breaker_count = 0
            # Retry request
            return {'status': 'retry_after_reset'}

        embed = discord.Embed(
            title="🚨 Circuit Breaker Active",
            description=f"Auto-Remediation ist temporär gestoppt wegen zu vielen Fehlern.\n\n"
                        f"Reset in: {(self.circuit_breaker_reset_time - datetime.now()).seconds // 60} Minuten",
            color=discord.Color.red()
        )
        await channel.send(embed=embed)

        return {
            'status': 'circuit_breaker_active',
            'reset_time': self.circuit_breaker_reset_time.isoformat()
        }

    async def _escalate_to_human(
        self,
        vuln: Dict,
        failures: List[Dict],
        channel
    ):
        """Eskaliert zu Human nach Max Retries"""
        embed = discord.Embed(
            title="⚠️ HUMAN ESCALATION REQUIRED",
            description=f"**{vuln.get('cve_id', 'Unknown')}** konnte nicht automatisch gefixt werden.\n\n"
                        f"Nach {len(failures)} Versuchen immer noch Fehler.",
            color=discord.Color.orange()
        )

        for i, failure in enumerate(failures, 1):
            embed.add_field(
                name=f"Versuch {i}",
                value=f"```{failure['error'][:100]}```",
                inline=False
            )

        embed.add_field(
            name="Nächste Schritte",
            value="➡️ Manuelle Investigation erforderlich\n"
                  "➡️ Checke Logs für Details\n"
                  "➡️ Eventuell anders angehen",
            inline=False
        )

        await channel.send(embed=embed)

    # Discord Update Methods

    async def _send_attempt_update(self, channel, vuln_id, attempt, max_attempts):
        embed = discord.Embed(
            title=f"🔄 Versuch {attempt}/{max_attempts}",
            description=f"Versuche {vuln_id} zu fixen...",
            color=discord.Color.blue()
        )
        await channel.send(embed=embed)

    async def _send_failure_update(self, channel, vuln_id, attempt, max_attempts, error):
        embed = discord.Embed(
            title=f"⚠️ Versuch {attempt} fehlgeschlagen",
            description=f"**Fehler:** ```{error[:200]}```",
            color=discord.Color.orange()
        )

        if attempt < max_attempts:
            embed.add_field(
                name="Nächster Schritt",
                value=f"🔄 AI analysiert Fehler und versucht anderen Ansatz...\n"
                      f"Versuch {attempt + 1}/{max_attempts} startet gleich.",
                inline=False
            )

        await channel.send(embed=embed)

    async def _send_retry_analysis(self, channel, vuln_id, error):
        embed = discord.Embed(
            title="🤖 AI analysiert Fehler",
            description=f"AI untersucht warum der Fix fehlschlug und entwickelt alternativen Ansatz...",
            color=discord.Color.blue()
        )
        await channel.send(embed=embed)

    async def _send_success_update(self, channel, vuln_id, attempts, branch, commit):
        embed = discord.Embed(
            title="✅ Self-Healing erfolgreich!",
            description=f"**{vuln_id}** wurde nach {attempts} Versuch(en) erfolgreich gefixt!",
            color=discord.Color.green()
        )
        embed.add_field(name="Git Branch", value=f"`{branch}`", inline=True)
        embed.add_field(name="Commit", value=f"`{commit[:8]}`", inline=True)
        await channel.send(embed=embed)

    async def _request_and_wait_approval(self, vuln, ai_result, channel) -> bool:
        """Sendet Approval Request und wartet auf Antwort"""
        # Placeholder - würde echtes Approval System nutzen
        # TODO: Implement with Discord Buttons
        return True


from datetime import timedelta
