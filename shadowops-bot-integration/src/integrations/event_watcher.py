"""
🔍 Security Event Watcher
Überwacht automatisch alle Security-Logs und triggert Auto-Remediation
"""

import asyncio
import json
from pathlib import Path
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
import aiosqlite


class SecurityEventWatcher:
    """
    Event-Driven Security Monitoring
    Überwacht Logs automatisch und triggert Auto-Remediation bei neuen Threats
    """

    def __init__(self, config, logger, bot, auto_remediation_engine):
        self.config = config
        self.logger = logger
        self.bot = bot
        self.engine = auto_remediation_engine

        # Tracking: Welche Events wurden bereits verarbeitet?
        self.processed_events = set()
        self.last_scan_times = {}

        # EFFICIENT Mode Intervalle (in Sekunden)
        self.intervals = {
            'crowdsec': 30,           # Angriffe: Echtzeit
            'fail2ban': 30,           # Brute-Force: Echtzeit
            'aide': 15 * 60,          # File Integrity: 15 Min
            'trivy': 6 * 60 * 60,     # CVE Scans: 6 Stunden
            'npm_audit': 6 * 60 * 60, # Dependencies: 6 Stunden
            'pip_audit': 6 * 60 * 60, # Python Deps: 6 Stunden
            'bandit': 12 * 60 * 60,   # Security Linter: 12 Stunden
        }

        # Load from config if exists
        if hasattr(config, 'scan_intervals'):
            self.intervals.update(config.scan_intervals)

        # Running state
        self.running = False
        self.tasks = []

    async def start(self):
        """Startet alle Event Watcher"""
        if self.running:
            self.logger.warning("Event Watcher bereits gestartet")
            return

        self.running = True
        self.logger.info("🔍 Starting Security Event Watchers (EFFICIENT Mode)...")

        # Starte alle Watcher parallel
        self.tasks = [
            asyncio.create_task(self.watch_crowdsec()),
            asyncio.create_task(self.watch_fail2ban()),
            asyncio.create_task(self.watch_aide()),
            asyncio.create_task(self.watch_trivy()),
            asyncio.create_task(self.watch_npm_audit()),
            asyncio.create_task(self.watch_pip_audit()),
        ]

        self.logger.info(f"✅ {len(self.tasks)} Event Watchers gestartet")
        self.logger.info(f"📊 Intervalle: CrowdSec={self.intervals['crowdsec']}s, Trivy={self.intervals['trivy']/3600}h")

    async def stop(self):
        """Stoppt alle Event Watcher"""
        self.running = False

        for task in self.tasks:
            task.cancel()

        await asyncio.gather(*self.tasks, return_exceptions=True)
        self.logger.info("🛑 Alle Event Watchers gestoppt")

    # ========================
    # ECHTZEIT THREAT MONITORING
    # ========================

    async def watch_crowdsec(self):
        """
        Überwacht CrowdSec Alerts (alle 30 Sekunden)
        Erkennt: Brute-Force, Scans, DDoS, Exploits
        """
        self.logger.info("🛡️ CrowdSec Watcher gestartet (Interval: 30s)")

        while self.running:
            try:
                # Hole neue Alerts von CrowdSec
                alerts = await self._get_crowdsec_alerts()

                for alert in alerts:
                    alert_id = alert.get('id', '')

                    # Schon verarbeitet?
                    if alert_id in self.processed_events:
                        continue

                    # Als verarbeitet markieren
                    self.processed_events.add(alert_id)

                    # Checke ob kritischer Angriff
                    if self._is_critical_attack(alert):
                        self.logger.warning(f"🚨 KRITISCHER ANGRIFF erkannt: {alert.get('scenario', 'Unknown')}")

                        # Sofortige Defense Maßnahmen
                        await self._trigger_defense(alert)

                        # Discord Notification
                        await self._send_attack_alert(alert)

                await asyncio.sleep(self.intervals['crowdsec'])

            except Exception as e:
                self.logger.error(f"❌ CrowdSec Watcher Error: {e}")
                await asyncio.sleep(60)  # Bei Fehler: 1 Min warten

    async def watch_fail2ban(self):
        """
        Überwacht Fail2ban Bans (alle 30 Sekunden)
        Erkennt: SSH Brute-Force, HTTP Auth Attacks
        """
        self.logger.info("🚫 Fail2ban Watcher gestartet (Interval: 30s)")

        while self.running:
            try:
                # Hole neue Bans
                bans = await self._get_fail2ban_bans()

                for ban in bans:
                    ban_id = f"{ban['ip']}_{ban['jail']}_{ban['timestamp']}"

                    if ban_id in self.processed_events:
                        continue

                    self.processed_events.add(ban_id)

                    # Log & Alert (aber keine Auto-Remediation nötig)
                    self.logger.info(f"🚫 Fail2ban Ban: {ban['ip']} (Jail: {ban['jail']})")

                await asyncio.sleep(self.intervals['fail2ban'])

            except Exception as e:
                self.logger.error(f"❌ Fail2ban Watcher Error: {e}")
                await asyncio.sleep(60)

    async def watch_aide(self):
        """
        Überwacht AIDE File Integrity (alle 15 Minuten)
        Erkennt: Unauthorized File Changes, Rootkits
        """
        self.logger.info("🔒 AIDE Watcher gestartet (Interval: 15min)")

        while self.running:
            try:
                # Hole AIDE Results
                changes = await self._get_aide_changes()

                if changes and changes.get('total_changes', 0) > 0:
                    change_id = f"aide_{changes.get('timestamp', '')}"

                    if change_id not in self.processed_events:
                        self.processed_events.add(change_id)

                        self.logger.warning(f"⚠️ AIDE: {changes['total_changes']} File Changes erkannt!")

                        # Trigger Investigation
                        await self._investigate_file_changes(changes)

                await asyncio.sleep(self.intervals['aide'])

            except Exception as e:
                self.logger.error(f"❌ AIDE Watcher Error: {e}")
                await asyncio.sleep(15 * 60)

    # ========================
    # CVE VULNERABILITY SCANNING
    # ========================

    async def watch_trivy(self):
        """
        Überwacht Trivy Docker Scans (alle 6 Stunden)
        Erkennt: CVEs in Container Images
        """
        self.logger.info("🐳 Trivy Watcher gestartet (Interval: 6h)")

        while self.running:
            try:
                # Trivy Scan durchführen
                self.logger.info("🔍 Running Trivy scan...")
                results = await self._run_trivy_scan()

                # Neue CVEs gefunden?
                new_vulns = self._filter_new_vulnerabilities(results, 'trivy')

                if new_vulns:
                    self.logger.warning(f"🚨 Trivy: {len(new_vulns)} neue Schwachstellen gefunden!")

                    # Trigger Auto-Remediation für jede Vulnerability
                    for vuln in new_vulns:
                        await self._trigger_auto_remediation(vuln)
                else:
                    self.logger.info("✅ Trivy: Keine neuen Schwachstellen")

                # Update last scan time
                self.last_scan_times['trivy'] = datetime.now()

                await asyncio.sleep(self.intervals['trivy'])

            except Exception as e:
                self.logger.error(f"❌ Trivy Watcher Error: {e}")
                await asyncio.sleep(60 * 60)  # Bei Fehler: 1 Stunde warten

    async def watch_npm_audit(self):
        """
        Überwacht npm audit (alle 6 Stunden)
        Erkennt: CVEs in Node.js Dependencies
        """
        self.logger.info("📦 npm audit Watcher gestartet (Interval: 6h)")

        while self.running:
            try:
                results = await self._run_npm_audit()
                new_vulns = self._filter_new_vulnerabilities(results, 'npm')

                if new_vulns:
                    self.logger.warning(f"🚨 npm: {len(new_vulns)} neue Schwachstellen!")

                    for vuln in new_vulns:
                        await self._trigger_auto_remediation(vuln)

                self.last_scan_times['npm'] = datetime.now()
                await asyncio.sleep(self.intervals['npm_audit'])

            except Exception as e:
                self.logger.error(f"❌ npm audit Watcher Error: {e}")
                await asyncio.sleep(60 * 60)

    async def watch_pip_audit(self):
        """
        Überwacht pip-audit (alle 6 Stunden)
        Erkennt: CVEs in Python Dependencies
        """
        self.logger.info("🐍 pip-audit Watcher gestartet (Interval: 6h)")

        while self.running:
            try:
                results = await self._run_pip_audit()
                new_vulns = self._filter_new_vulnerabilities(results, 'pip')

                if new_vulns:
                    self.logger.warning(f"🚨 pip: {len(new_vulns)} neue Schwachstellen!")

                    for vuln in new_vulns:
                        await self._trigger_auto_remediation(vuln)

                self.last_scan_times['pip'] = datetime.now()
                await asyncio.sleep(self.intervals['pip_audit'])

            except Exception as e:
                self.logger.error(f"❌ pip-audit Watcher Error: {e}")
                await asyncio.sleep(60 * 60)

    # ========================
    # HELPER METHODS
    # ========================

    async def _trigger_auto_remediation(self, vuln: Dict[str, Any]):
        """
        Triggert automatische Behebung einer Schwachstelle
        """
        try:
            self.logger.info(f"🤖 Triggering Auto-Remediation for {vuln.get('cve_id', 'Unknown')}")

            # Discord Channel holen
            channel_id = self.config.get_channel_for_alert('security_alerts')
            channel = self.bot.get_channel(channel_id)

            if not channel:
                self.logger.error(f"Discord Channel {channel_id} not found")
                return

            # Starte Auto-Remediation
            await self.engine.auto_fix_vulnerability(
                vuln=vuln,
                project='server',  # TODO: Project Detection
                repo_path=Path('/path/to/repo'),  # TODO: Dynamic
                discord_channel=channel
            )

        except Exception as e:
            self.logger.error(f"❌ Failed to trigger auto-remediation: {e}")

    async def _trigger_defense(self, attack: Dict[str, Any]):
        """
        Sofortige Defense-Maßnahmen bei Angriff
        """
        ip = attack.get('source_ip', 'Unknown')
        scenario = attack.get('scenario', 'Unknown')

        self.logger.warning(f"🛡️ Triggering Defense: {scenario} from {ip}")

        # Hier könnten Defense-Maßnahmen implementiert werden:
        # - IP automatisch blocken
        # - Firewall Rules anpassen
        # - Rate Limiting erhöhen
        # etc.

    def _filter_new_vulnerabilities(self, results: List[Dict], source: str) -> List[Dict]:
        """
        Filtert nur NEUE Schwachstellen heraus (die noch nicht verarbeitet wurden)
        """
        new_vulns = []

        for vuln in results:
            vuln_id = f"{source}_{vuln.get('cve_id', '')}_{vuln.get('package', '')}"

            if vuln_id not in self.processed_events:
                self.processed_events.add(vuln_id)
                new_vulns.append(vuln)

        return new_vulns

    def _is_critical_attack(self, alert: Dict) -> bool:
        """Prüft ob ein Angriff kritisch ist"""
        scenario = alert.get('scenario', '').lower()

        critical_keywords = [
            'exploit', 'vulnerability', 'cve', 'rce',
            'sql injection', 'command injection', 'path traversal',
            'xxe', 'ssrf', 'deserialization'
        ]

        return any(keyword in scenario for keyword in critical_keywords)

    async def _send_attack_alert(self, alert: Dict):
        """Sendet Discord Alert bei Angriff"""
        try:
            channel_id = self.config.get_channel_for_alert('critical')
            channel = self.bot.get_channel(channel_id)

            if channel:
                import discord
                embed = discord.Embed(
                    title="🚨 KRITISCHER ANGRIFF ERKANNT",
                    description=f"**Scenario:** {alert.get('scenario', 'Unknown')}\n"
                                f"**Source IP:** `{alert.get('source_ip', 'Unknown')}`\n"
                                f"**Country:** {alert.get('source_country', 'Unknown')}",
                    color=discord.Color.red(),
                    timestamp=datetime.utcnow()
                )
                await channel.send(embed=embed)
        except Exception as e:
            self.logger.error(f"Failed to send attack alert: {e}")

    # ========================
    # PLACEHOLDER SCAN METHODS
    # (Diese nutzen die bestehenden Integrations)
    # ========================

    async def _get_crowdsec_alerts(self) -> List[Dict]:
        """Hole CrowdSec Alerts via CrowdSecMonitor"""
        try:
            from integrations.crowdsec import CrowdSecMonitor
            monitor = CrowdSecMonitor()
            return monitor.get_recent_alerts(limit=50) or []
        except Exception as e:
            self.logger.error(f"CrowdSec Error: {e}")
            return []

    async def _get_fail2ban_bans(self) -> List[Dict]:
        """Hole Fail2ban Bans"""
        try:
            from integrations.fail2ban import Fail2banMonitor
            monitor = Fail2banMonitor(self.config.log_paths.get('fail2ban', ''))
            return monitor.get_new_bans() or []
        except Exception as e:
            self.logger.error(f"Fail2ban Error: {e}")
            return []

    async def _get_aide_changes(self) -> Optional[Dict]:
        """Hole AIDE File Changes"""
        try:
            from integrations.aide import AIDEMonitor
            monitor = AIDEMonitor()
            return monitor.get_last_check_results()
        except Exception as e:
            self.logger.error(f"AIDE Error: {e}")
            return None

    async def _run_trivy_scan(self) -> List[Dict]:
        """Führe Trivy Scan durch"""
        try:
            from integrations.docker import DockerSecurityMonitor
            monitor = DockerSecurityMonitor(self.config.log_paths.get('docker_scans', ''))

            # Trigger neuen Scan
            monitor.trigger_scan()

            # Warte kurz
            await asyncio.sleep(30)

            # Hole Results
            results = monitor.get_latest_scan_results()
            return self._parse_trivy_to_vulns(results) if results else []
        except Exception as e:
            self.logger.error(f"Trivy Error: {e}")
            return []

    async def _run_npm_audit(self) -> List[Dict]:
        """npm audit durchführen"""
        # Placeholder - würde npm audit ausführen
        return []

    async def _run_pip_audit(self) -> List[Dict]:
        """pip-audit durchführen"""
        # Placeholder - würde pip-audit ausführen
        return []

    async def _investigate_file_changes(self, changes: Dict):
        """Untersucht File Changes (AIDE)"""
        # TODO: AI-basierte Investigation
        self.logger.info(f"🔍 Investigating {changes.get('total_changes', 0)} file changes...")

    def _parse_trivy_to_vulns(self, trivy_results: Dict) -> List[Dict]:
        """Parsed Trivy Results zu Vulnerability Format"""
        vulns = []

        # Extract vulnerabilities from Trivy format
        # TODO: Implement parsing

        return vulns
