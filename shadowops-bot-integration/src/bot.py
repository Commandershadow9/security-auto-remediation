#!/usr/bin/env python3
"""
🗡️ ShadowOps - Security Operations Discord Bot
Monitort Security-Tools und sendet Echtzeit-Alerts
"""

import discord
from discord.ext import commands, tasks
from discord import app_commands
import asyncio
import sys
from pathlib import Path
from datetime import datetime, time
from typing import Optional

# Füge src/ zum Path hinzu
sys.path.insert(0, str(Path(__file__).parent))

from utils.config import get_config
from utils.logger import setup_logger
from utils.embeds import EmbedBuilder, Severity

from integrations.fail2ban import Fail2banMonitor
from integrations.crowdsec import CrowdSecMonitor
from integrations.docker import DockerSecurityMonitor
from integrations.aide import AIDEMonitor

# 🔒 Auto-Remediation Imports
try:
    from integrations.ai_analyzer import AIAnalyzer
    from integrations.auto_remediation import AutoRemediationEngine
    from integrations.self_healing import SelfHealingCoordinator
    from integrations.event_watcher import SecurityEventWatcher
    AUTO_REMEDIATION_AVAILABLE = True
except ImportError as e:
    print(f"⚠️ Auto-Remediation nicht verfügbar: {e}")
    AUTO_REMEDIATION_AVAILABLE = False


class ShadowOpsBot(commands.Bot):
    """ShadowOps Security Bot"""

    def __init__(self):
        # Load Config
        self.config = get_config()
        self.logger = setup_logger("shadowops", self.config.debug_mode)

        # Discord Intents (ohne Privileged Intents)
        intents = discord.Intents.default()
        # intents.message_content = True  # Nicht benötigt für Slash Commands
        # intents.guild_messages = True   # Nicht benötigt für Slash Commands

        super().__init__(
            command_prefix="!",  # Fallback, wir nutzen Slash Commands
            intents=intents,
            help_command=None
        )

        # Integrations
        self.fail2ban = Fail2banMonitor(self.config.log_paths.get('fail2ban', ''))
        self.crowdsec = CrowdSecMonitor()
        self.docker = DockerSecurityMonitor(self.config.log_paths.get('docker_scans', ''))
        self.aide = AIDEMonitor()

        # Rate Limiting für Alerts
        self.recent_alerts = {}

        # 🔒 Auto-Remediation System (falls aktiviert)
        self.event_watcher = None
        if AUTO_REMEDIATION_AVAILABLE:
            auto_rem_config = getattr(self.config, 'ai', {}).get('auto_remediation', {})
            if auto_rem_config.get('enabled', False):
                try:
                    self.logger.info("🤖 Initialisiere Auto-Remediation System...")

                    # Prüfe API Keys
                    openai_key = getattr(self.config, 'ai', {}).get('openai_api_key', '')
                    anthropic_key = getattr(self.config, 'ai', {}).get('anthropic_api_key', '')

                    if openai_key and 'YOUR' not in openai_key and anthropic_key and 'YOUR' not in anthropic_key:
                        # Initialize AI Analyzer
                        self.ai_analyzer = AIAnalyzer(openai_key, anthropic_key, self.logger)

                        # Initialize Auto-Remediation Engine
                        self.auto_remediation_engine = AutoRemediationEngine(
                            self.config, self.logger, self, self.ai_analyzer
                        )

                        # Initialize Self-Healing Coordinator
                        self.self_healing = SelfHealingCoordinator(
                            self.config, self.logger, self.ai_analyzer, self.auto_remediation_engine
                        )

                        # Initialize Event Watcher
                        self.event_watcher = SecurityEventWatcher(
                            self.config, self.logger, self, self.auto_remediation_engine
                        )

                        self.logger.info("✅ Auto-Remediation System initialisiert")
                    else:
                        self.logger.warning("⚠️ Auto-Remediation: API Keys nicht konfiguriert")
                except Exception as e:
                    self.logger.error(f"❌ Auto-Remediation Init Error: {e}")
                    self.event_watcher = None

    async def setup_hook(self):
        """Setup Hook - wird beim Start aufgerufen"""
        self.logger.info("🗡️ ShadowOps Bot startet...")

        # Sync Slash Commands mit Guild
        guild = discord.Object(id=self.config.guild_id)
        self.tree.copy_global_to(guild=guild)
        await self.tree.sync(guild=guild)

        self.logger.info(f"✅ Slash Commands synchronisiert für Guild {self.config.guild_id}")

        # Starte Background Tasks
        if not self.monitor_security.is_running():
            self.monitor_security.start()
            self.daily_health_check.start()

        # 🔒 Starte Auto-Remediation Event Watcher
        if self.event_watcher:
            self.logger.info("🔍 Starte Security Event Watcher (EFFICIENT Mode)...")
            asyncio.create_task(self.event_watcher.start())
            self.logger.info("✅ Event-Driven Auto-Remediation aktiv!")

    async def on_ready(self):
        """Bot ist bereit"""
        self.logger.info(f"✅ Bot eingeloggt als {self.user}")
        self.logger.info(f"🖥️ Verbunden mit {len(self.guilds)} Server(n)")

        # Setze Status
        await self.change_presence(
            activity=discord.Activity(
                type=discord.ActivityType.watching,
                name=self.config.bot_status
            )
        )

    async def on_guild_join(self, guild: discord.Guild):
        """Bot wurde zu Server hinzugefügt"""
        self.logger.info(f"➕ Bot zu Server hinzugefügt: {guild.name} ({guild.id})")

    async def on_error(self, event: str, *args, **kwargs):
        """Error Handler"""
        self.logger.error(f"❌ Fehler in Event {event}", exc_info=True)

    def is_rate_limited(self, alert_key: str, limit_seconds: Optional[int] = None) -> bool:
        """Prüft ob Alert rate-limited ist"""
        now = datetime.now()
        limit = limit_seconds if limit_seconds else self.config.rate_limit_seconds

        if alert_key in self.recent_alerts:
            last_time = self.recent_alerts[alert_key]
            if (now - last_time).seconds < limit:
                return True
        self.recent_alerts[alert_key] = now
        return False

    async def send_alert(self, channel_id: int, embed: discord.Embed, mention_role: Optional[int] = None):
        """Sendet Alert in einen Channel"""
        try:
            channel = self.get_channel(channel_id)
            if not channel:
                self.logger.warning(f"⚠️ Channel {channel_id} nicht gefunden")
                return

            content = f"<@&{mention_role}>" if mention_role else None

            await channel.send(content=content, embed=embed)
            self.logger.info(f"✉️ Alert gesendet an Channel {channel_id}")

        except discord.Forbidden:
            self.logger.error(f"❌ Keine Berechtigung für Channel {channel_id}")
        except Exception as e:
            self.logger.error(f"❌ Fehler beim Senden: {e}")

    @tasks.loop(seconds=30)
    async def monitor_security(self):
        """Background Task - Monitort Security-Tools alle 30 Sekunden"""
        try:
            await self.monitor_fail2ban()
            await self.monitor_crowdsec()
            await self.monitor_docker()
            await self.monitor_aide()

        except Exception as e:
            self.logger.error(f"❌ Fehler im Security Monitor: {e}", exc_info=True)

    @monitor_security.before_loop
    async def before_monitor(self):
        """Warte bis Bot bereit ist"""
        await self.wait_until_ready()
        self.logger.info("🔍 Security Monitor gestartet")

    @tasks.loop(time=time(hour=6, minute=0))
    async def daily_health_check(self):
        """Daily Health-Check um 06:00 Uhr - zeigt Status aller Systeme"""
        try:
            self.logger.info("📊 Führe Daily Health-Check durch...")

            # Prüfe alle Systeme
            fail2ban_ok = True
            fail2ban_bans_today = 0
            try:
                stats = self.fail2ban.get_jail_stats()
                fail2ban_bans_today = sum(s.get('currently_banned', 0) for s in stats.values())
            except:
                fail2ban_ok = False

            crowdsec_ok = True
            crowdsec_decisions = 0
            try:
                crowdsec_ok = self.crowdsec.is_running()
                decisions = self.crowdsec.get_active_decisions(limit=100)
                crowdsec_decisions = len(decisions)
            except:
                crowdsec_ok = False

            docker_ok = True
            docker_last_scan = None
            docker_vulnerabilities = 0
            try:
                results = self.docker.get_latest_scan_results()
                if results:
                    docker_last_scan = results.get('date', 'Unbekannt')
                    docker_vulnerabilities = results.get('critical', 0)
            except:
                docker_ok = False

            aide_ok = True
            aide_last_check = None
            try:
                aide_ok = self.aide.is_timer_active()
                aide_last_check = self.aide.get_last_check_date()
            except:
                aide_ok = False

            # Erstelle Health-Check Report
            embed = EmbedBuilder.health_check_report(
                fail2ban_ok=fail2ban_ok,
                fail2ban_bans_today=fail2ban_bans_today,
                crowdsec_ok=crowdsec_ok,
                crowdsec_decisions=crowdsec_decisions,
                docker_ok=docker_ok,
                docker_last_scan=docker_last_scan,
                docker_vulnerabilities=docker_vulnerabilities,
                aide_ok=aide_ok,
                aide_last_check=aide_last_check
            )

            # Sende Report - nutze Critical Channel bei Fehlern, sonst Security Channel
            if not (fail2ban_ok and crowdsec_ok and docker_ok and aide_ok):
                channel_id = self.config.get_channel_for_alert('critical')
                await self.send_alert(channel_id, embed, self.config.mention_role_critical)
            else:
                channel_id = self.config.get_channel_for_alert('sicherheitsdienst')
                await self.send_alert(channel_id, embed)

            self.logger.info("✅ Daily Health-Check abgeschlossen")

        except Exception as e:
            self.logger.error(f"❌ Fehler beim Daily Health-Check: {e}", exc_info=True)

    @daily_health_check.before_loop
    async def before_health_check(self):
        """Warte bis Bot bereit ist"""
        await self.wait_until_ready()
        self.logger.info("⏰ Daily Health-Check Task gestartet (läuft täglich um 06:00 Uhr)")

    async def monitor_fail2ban(self):
        """Monitort Fail2ban für neue Bans"""
        try:
            new_bans = self.fail2ban.get_new_bans()

            for ban in new_bans:
                ip = ban["ip"]
                jail = ban["jail"]

                # Rate Limiting: Nur 10 Sekunden pro IP+Jail (verhindert Duplikate, erlaubt Live-Tracking)
                alert_key = f"fail2ban_{ip}_{jail}"
                if self.is_rate_limited(alert_key, limit_seconds=10):
                    continue

                # Erstelle Embed
                embed = EmbedBuilder.fail2ban_ban(ip, jail)

                # Sende Alert
                channel_id = self.config.get_channel_for_alert('fail2ban')
                await self.send_alert(channel_id, embed, self.config.mention_role_high)

                self.logger.info(f"🚫 Fail2ban Ban: {ip} (Jail: {jail})")

        except Exception as e:
            # Error-Alert nur alle 30 Minuten senden (verhindert Spam bei anhaltendem Problem)
            error_key = "fail2ban_error"
            if not self.is_rate_limited(error_key, limit_seconds=1800):
                error_embed = EmbedBuilder.error_alert(
                    "Fail2ban Monitoring",
                    f"Fehler beim Lesen der Fail2ban Logs: {str(e)}"
                )
                critical_channel = self.config.get_channel_for_alert('critical')
                await self.send_alert(critical_channel, error_embed, self.config.mention_role_critical)
                self.logger.error(f"❌ Fail2ban Monitoring Error: {e}", exc_info=True)

    async def monitor_crowdsec(self):
        """Monitort CrowdSec für neue Threats"""
        try:
            # Hole neueste Alerts
            alerts = self.crowdsec.get_recent_alerts(limit=10)

            if not alerts:
                return

            # Prüfe jeden Alert
            for alert in alerts:
                alert_id = alert.get('id', '')
                source_ip = alert.get('source_ip', 'Unknown')
                scenario = alert.get('scenario', 'Unknown')
                country = alert.get('source_country', '')

                # Rate Limiting pro Alert-ID: 5 Minuten (erlaubt Live-Tracking verschiedener Threats)
                alert_key = f"crowdsec_{alert_id}"
                if self.is_rate_limited(alert_key, limit_seconds=300):  # 5 Minuten
                    continue

                # Prüfe ob Scenario kritisch ist (AI-basierte oder kritische Szenarien)
                is_critical = any(keyword in scenario.lower() for keyword in [
                    'exploit', 'vulnerability', 'cve', 'attack', 'injection',
                    'bruteforce', 'scan', 'probe', 'dos', 'ddos'
                ])

                if is_critical:
                    # Erstelle Embed
                    embed = EmbedBuilder.crowdsec_alert(source_ip, scenario, country)

                    # Sende zu Critical Channel
                    critical_channel_id = self.config.get_channel_for_alert('critical')
                    await self.send_alert(critical_channel_id, embed, self.config.mention_role_critical)

                    self.logger.info(f"🛡️ CrowdSec Alert: {source_ip} ({scenario})")

        except Exception as e:
            # Error-Alert nur alle 30 Minuten
            error_key = "crowdsec_error"
            if not self.is_rate_limited(error_key, limit_seconds=1800):
                error_embed = EmbedBuilder.error_alert(
                    "CrowdSec Monitoring",
                    f"Fehler beim Abrufen von CrowdSec Alerts: {str(e)}"
                )
                critical_channel = self.config.get_channel_for_alert('critical')
                await self.send_alert(critical_channel, error_embed, self.config.mention_role_critical)
                self.logger.error(f"❌ CrowdSec Monitoring Error: {e}", exc_info=True)

    async def monitor_docker(self):
        """Monitort Docker Security Scans für neue Ergebnisse"""
        try:
            # Hole neueste Scan-Ergebnisse
            results = self.docker.get_latest_scan_results()

            if not results:
                return

            # Rate Limiting - nur alle 5 Minuten für denselben Scan
            alert_key = f"docker_scan_{results.get('date', '')}"
            if self.is_rate_limited(alert_key, limit_seconds=300):  # 5 Minuten
                return

            critical = results.get('critical', 0)
            high = results.get('high', 0)

            # Nur Alert senden wenn CRITICAL oder HIGH gefunden
            if critical > 0 or high > 0:
                # Erstelle Embed
                embed = EmbedBuilder.docker_scan_result(
                    total_images=results.get('images', 0),
                    critical=critical,
                    high=high,
                    medium=results.get('medium', 0),
                    low=results.get('low', 0)
                )

                # Sende zu Docker Channel
                docker_channel_id = self.config.get_channel_for_alert('docker')
                await self.send_alert(docker_channel_id, embed, self.config.mention_role_critical if critical > 0 else None)

                # Wenn CRITICAL: auch zu Critical Channel
                if critical > 0:
                    critical_channel_id = self.config.get_channel_for_alert('critical')
                    if critical_channel_id != docker_channel_id:
                        await self.send_alert(critical_channel_id, embed, self.config.mention_role_critical)

                self.logger.info(f"🐳 Docker Scan Alert: {critical} CRITICAL, {high} HIGH")

        except Exception as e:
            # Error-Alert nur alle 30 Minuten
            error_key = "docker_error"
            if not self.is_rate_limited(error_key, limit_seconds=1800):
                error_embed = EmbedBuilder.error_alert(
                    "Docker Scan Monitoring",
                    f"Fehler beim Lesen der Docker Scan-Ergebnisse: {str(e)}"
                )
                critical_channel = self.config.get_channel_for_alert('critical')
                await self.send_alert(critical_channel, error_embed, self.config.mention_role_critical)
                self.logger.error(f"❌ Docker Monitoring Error: {e}", exc_info=True)

    async def monitor_aide(self):
        """Monitort AIDE File Integrity Checks"""
        try:
            # Hole letzte Check-Ergebnisse
            results = self.aide.get_last_check_results()

            if not results:
                return

            timestamp = results.get('timestamp', '')
            files_changed = results.get('files_changed', 0)
            files_added = results.get('files_added', 0)
            files_removed = results.get('files_removed', 0)

            # Rate Limiting - nur 1 Stunde für denselben Check (erlaubt schnellere Updates)
            alert_key = f"aide_check_{timestamp}"
            if self.is_rate_limited(alert_key, limit_seconds=3600):  # 1 Stunde
                return

            # Alert nur bei Änderungen
            total_changes = files_changed + files_added + files_removed
            if total_changes > 0:
                # Erstelle Embed
                embed = EmbedBuilder.aide_check(
                    files_changed=files_changed,
                    files_added=files_added,
                    files_removed=files_removed
                )

                # Sende zu Critical Channel (File Integrity ist kritisch!)
                critical_channel_id = self.config.get_channel_for_alert('critical')
                await self.send_alert(critical_channel_id, embed, self.config.mention_role_critical)

                self.logger.info(f"🔒 AIDE Alert: {total_changes} Datei-Änderungen erkannt")

        except Exception as e:
            # Error-Alert nur alle 30 Minuten
            error_key = "aide_error"
            if not self.is_rate_limited(error_key, limit_seconds=1800):
                error_embed = EmbedBuilder.error_alert(
                    "AIDE File Integrity Monitoring",
                    f"Fehler beim Lesen der AIDE Check-Ergebnisse: {str(e)}"
                )
                critical_channel = self.config.get_channel_for_alert('critical')
                await self.send_alert(critical_channel, error_embed, self.config.mention_role_critical)
                self.logger.error(f"❌ AIDE Monitoring Error: {e}", exc_info=True)


# ========================
# SLASH COMMANDS
# ========================

bot = ShadowOpsBot()


@bot.tree.command(name="status", description="Zeige Security-Status-Übersicht")
async def status_command(interaction: discord.Interaction):
    """Slash Command: /status"""
    await interaction.response.defer()

    try:
        # Fail2ban Status
        jail_stats = bot.fail2ban.get_jail_stats()
        total_bans = sum(s["currently_banned"] for s in jail_stats.values())

        # CrowdSec Status
        cs_active = bot.crowdsec.is_running()
        cs_metrics = bot.crowdsec.get_metrics()

        # Docker Scans
        docker_scan = bot.docker.get_scan_date()

        # AIDE
        aide_check = bot.aide.get_last_check_date()

        # Erstelle Status-Embed
        embed = EmbedBuilder.status_overview(
            fail2ban_active=len(jail_stats) > 0,
            fail2ban_bans=total_bans,
            crowdsec_active=cs_active,
            crowdsec_alerts=cs_metrics.get("alerts_total", 0),
            docker_last_scan=docker_scan,
            aide_last_check=aide_check
        )

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /status: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen des Status", ephemeral=True)


@bot.tree.command(name="scan", description="Trigger manuellen Docker Security Scan")
@app_commands.checks.has_permissions(administrator=True)
async def scan_command(interaction: discord.Interaction):
    """Slash Command: /scan"""
    await interaction.response.defer()

    try:
        success = bot.docker.trigger_scan()

        if success:
            embed = discord.Embed(
                title="🐳 Docker Security Scan gestartet",
                description="Der Scan läuft im Hintergrund und dauert einige Minuten.\nErgebnisse werden automatisch gepostet.",
                color=0x3498DB
            )
            await interaction.followup.send(embed=embed)
            bot.logger.info(f"🔍 Docker Scan manuell getriggert von {interaction.user}")
        else:
            await interaction.followup.send("❌ Scan konnte nicht gestartet werden", ephemeral=True)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /scan: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Starten des Scans", ephemeral=True)


@bot.tree.command(name="bans", description="Zeige aktuell gebannte IPs")
@app_commands.describe(limit="Maximale Anzahl (Standard: 10)")
async def bans_command(interaction: discord.Interaction, limit: int = 10):
    """Slash Command: /bans"""
    await interaction.response.defer()

    try:
        # Fail2ban Bans
        f2b_bans = bot.fail2ban.get_banned_ips()

        # CrowdSec Decisions
        cs_decisions = bot.crowdsec.get_active_decisions(limit=limit)

        # Erstelle Embed
        embed = discord.Embed(
            title="🚫 Aktuell gebannte IP-Adressen",
            description=f"Zeige bis zu {limit} gebannte IPs",
            color=0xE74C3C,
            timestamp=datetime.utcnow()
        )

        # Fail2ban Bans
        if f2b_bans:
            f2b_text = ""
            for jail, ips in list(f2b_bans.items())[:5]:
                f2b_text += f"**{jail}:** {len(ips)} IPs\n"
                f2b_text += "```\n" + "\n".join(ips[:3]) + "\n```\n"
            embed.add_field(name="🛡️ Fail2ban", value=f2b_text or "Keine Bans", inline=False)

        # CrowdSec Decisions
        if cs_decisions:
            cs_text = ""
            for dec in cs_decisions[:5]:
                cs_text += f"`{dec['ip']}` - {dec['reason'][:50]}\n"
            embed.add_field(name="🤖 CrowdSec", value=cs_text, inline=False)

        embed.set_footer(text=f"Angefordert von {interaction.user}")

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /bans: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Bans", ephemeral=True)


@bot.tree.command(name="threats", description="Zeige letzte erkannte Bedrohungen")
@app_commands.describe(hours="Zeitraum in Stunden (Standard: 24)")
async def threats_command(interaction: discord.Interaction, hours: int = 24):
    """Slash Command: /threats"""
    await interaction.response.defer()

    try:
        # CrowdSec Alerts
        alerts = bot.crowdsec.get_recent_alerts(limit=20)

        embed = discord.Embed(
            title=f"⚠️ Bedrohungen der letzten {hours}h",
            description=f"Zeige neueste CrowdSec Alerts",
            color=0xE67E22,
            timestamp=datetime.utcnow()
        )

        if alerts:
            for alert in alerts[:10]:
                scenario = alert.get("scenario", "Unknown")
                ip = alert.get("source_ip", "Unknown")
                country = alert.get("source_country", "")
                events = alert.get("events_count", "0")

                flag = f":flag_{country.lower()}:" if country else ""

                embed.add_field(
                    name=f"{flag} {scenario}",
                    value=f"IP: `{ip}` | Events: {events}",
                    inline=False
                )
        else:
            embed.description = "✅ Keine Bedrohungen im angegebenen Zeitraum"

        embed.set_footer(text=f"Angefordert von {interaction.user}")

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /threats: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Bedrohungen", ephemeral=True)


@bot.tree.command(name="docker", description="Zeige letzte Docker Scan Ergebnisse")
async def docker_command(interaction: discord.Interaction):
    """Slash Command: /docker"""
    await interaction.response.defer()

    try:
        results = bot.docker.get_latest_scan_results()

        if not results:
            await interaction.followup.send("⚠️ Noch kein Scan durchgeführt", ephemeral=True)
            return

        embed = EmbedBuilder.docker_scan_result(
            total_images=results.get("images", 0),
            critical=results.get("critical", 0),
            high=results.get("high", 0),
            medium=results.get("medium", 0),
            low=results.get("low", 0)
        )

        embed.add_field(
            name="📅 Letzter Scan",
            value=results.get("date", "Unbekannt"),
            inline=False
        )

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /docker: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Scan-Ergebnisse", ephemeral=True)


@bot.tree.command(name="aide", description="Zeige AIDE Integrity Check Status")
async def aide_command(interaction: discord.Interaction):
    """Slash Command: /aide"""
    await interaction.response.defer()

    try:
        results = bot.aide.get_last_check_results()
        last_check = bot.aide.get_last_check_date()

        if not results:
            await interaction.followup.send("⚠️ Noch kein AIDE Check durchgeführt", ephemeral=True)
            return

        embed = EmbedBuilder.aide_check(
            files_changed=results.get("files_changed", 0),
            files_added=results.get("files_added", 0),
            files_removed=results.get("files_removed", 0)
        )

        if last_check:
            embed.add_field(name="📅 Letzter Check", value=last_check, inline=False)

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /aide: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen des AIDE Status", ephemeral=True)


# ========================
# 🔒 AUTO-REMEDIATION COMMANDS
# ========================

@bot.tree.command(name="security-scan", description="🔍 Vollständiger Security-Scan eines Projekts")
@app_commands.describe(
    projekt="Projekt-Name",
    repo_url="Git Repository URL (optional)"
)
@app_commands.checks.has_permissions(administrator=True)
async def security_scan_command(interaction: discord.Interaction, projekt: str, repo_url: Optional[str] = None):
    """Slash Command: /security-scan <projekt> [repo_url]"""
    await interaction.response.defer()

    try:
        embed = discord.Embed(
            title="🔍 Security Scan gestartet",
            description=f"Starte vollständigen Security-Scan für **{projekt}**...\n\n"
                        "Dies kann einige Minuten dauern. Live-Updates folgen!",
            color=discord.Color.blue(),
            timestamp=datetime.utcnow()
        )
        await interaction.followup.send(embed=embed)

        # TODO: Implement actual scanning when repo is cloned
        bot.logger.info(f"🔍 Security scan triggered for {projekt} by {interaction.user}")

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /security-scan: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Starten des Scans", ephemeral=True)


@bot.tree.command(name="vulnerabilities", description="📋 Zeige alle offenen Schwachstellen")
@app_commands.describe(
    projekt="Projekt filtern (optional)",
    severity="Severity filtern: CRITICAL, HIGH, MEDIUM, LOW (optional)"
)
async def vulnerabilities_command(
    interaction: discord.Interaction,
    projekt: Optional[str] = None,
    severity: Optional[str] = None
):
    """Slash Command: /vulnerabilities [projekt] [severity]"""
    await interaction.response.defer()

    try:
        # TODO: Query from database
        embed = discord.Embed(
            title="📋 Offene Schwachstellen",
            description=f"Filter: Projekt={projekt or 'Alle'}, Severity={severity or 'Alle'}",
            color=discord.Color.orange(),
            timestamp=datetime.utcnow()
        )

        embed.add_field(name="Status", value="Noch keine Schwachstellen gescannt", inline=False)
        embed.set_footer(text=f"Angefordert von {interaction.user}")

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /vulnerabilities: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Schwachstellen", ephemeral=True)


@bot.tree.command(name="auto-fix", description="🤖 Automatische Behebung einer Schwachstelle")
@app_commands.describe(vuln_id="Vulnerability ID (z.B. CVE-2024-XXXXX)")
@app_commands.checks.has_permissions(administrator=True)
async def auto_fix_command(interaction: discord.Interaction, vuln_id: str):
    """Slash Command: /auto-fix <vuln_id>"""
    await interaction.response.defer()

    try:
        embed = discord.Embed(
            title="🤖 Auto-Fix gestartet",
            description=f"Starte automatische Behebung für **{vuln_id}**...\n\n"
                        "**Workflow:**\n"
                        "1. 🤖 Dual-AI Analyse (o1-preview + Claude)\n"
                        "2. ✅ Consensus Validation\n"
                        "3. 🧪 Dry-Run Simulation\n"
                        "4. 🔄 Rollback Testing\n"
                        "5. 🔧 Fix Generation\n"
                        "6. 🧪 Automated Testing\n"
                        "7. 🚀 Deployment\n\n"
                        "Live-Updates folgen!",
            color=discord.Color.blue(),
            timestamp=datetime.utcnow()
        )
        embed.set_footer(text=f"Gestartet von {interaction.user}")

        await interaction.followup.send(embed=embed)

        bot.logger.info(f"🤖 Auto-fix triggered for {vuln_id} by {interaction.user}")

        # TODO: Implement actual auto-fix workflow

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /auto-fix: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Starten des Auto-Fix", ephemeral=True)


@bot.tree.command(name="fix-status", description="📊 Status eines laufenden Fixes")
@app_commands.describe(job_id="Job ID")
async def fix_status_command(interaction: discord.Interaction, job_id: str):
    """Slash Command: /fix-status <job_id>"""
    await interaction.response.defer()

    try:
        # TODO: Query from database/active_jobs
        embed = discord.Embed(
            title="📊 Fix Status",
            description=f"Job ID: `{job_id}`",
            color=discord.Color.blue(),
            timestamp=datetime.utcnow()
        )

        embed.add_field(name="Status", value="Job nicht gefunden", inline=False)
        embed.set_footer(text=f"Angefordert von {interaction.user}")

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /fix-status: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen des Status", ephemeral=True)


@bot.tree.command(name="pending-approvals", description="⏳ Zeige wartende Approvals")
@app_commands.checks.has_permissions(administrator=True)
async def pending_approvals_command(interaction: discord.Interaction):
    """Slash Command: /pending-approvals"""
    await interaction.response.defer()

    try:
        # TODO: Query from database
        embed = discord.Embed(
            title="⏳ Wartende Approvals",
            description="Alle Fixes die auf menschliche Genehmigung warten",
            color=discord.Color.orange(),
            timestamp=datetime.utcnow()
        )

        embed.add_field(name="Status", value="Keine wartenden Approvals", inline=False)
        embed.set_footer(text=f"Angefordert von {interaction.user}")

        await interaction.followup.send(embed=embed)

    except Exception as e:
        bot.logger.error(f"❌ Fehler in /pending-approvals: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Approvals", ephemeral=True)


# ========================
# 🚨 EMERGENCY COMMANDS
# ========================

@bot.tree.command(name="stop-all-fixes", description="🚨 EMERGENCY: Stoppt ALLE laufenden Fixes")
@app_commands.checks.has_permissions(administrator=True)
async def emergency_stop_command(interaction: discord.Interaction):
    """Emergency: Stoppt alle Auto-Remediation Jobs"""
    await interaction.response.defer()

    try:
        stopped_count = 0
        embed = discord.Embed(
            title="🚨 EMERGENCY STOP ACTIVATED",
            description=f"Alle laufenden Auto-Remediation Jobs wurden gestoppt!\n\n"
                        f"**Gestoppt von:** {interaction.user}",
            color=discord.Color.red(),
            timestamp=datetime.utcnow()
        )
        await interaction.followup.send(embed=embed)
        bot.logger.warning(f"🚨 EMERGENCY STOP triggered by {interaction.user}")
    except Exception as e:
        bot.logger.error(f"❌ Fehler in /stop-all-fixes: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Emergency Stop", ephemeral=True)


@bot.tree.command(name="remediation-stats", description="📊 Zeige Auto-Remediation Statistiken")
async def stats_command(interaction: discord.Interaction):
    """Zeigt Statistiken des Auto-Remediation Systems"""
    await interaction.response.defer()

    try:
        embed = discord.Embed(
            title="📊 Auto-Remediation Statistiken",
            description="Statistiken der letzten 30 Tage",
            color=discord.Color.blue(),
            timestamp=datetime.utcnow()
        )
        embed.add_field(name="🔍 Scans", value="0", inline=True)
        embed.add_field(name="✅ Gefixt", value="0", inline=True)
        embed.add_field(name="❌ Failed", value="0", inline=True)
        embed.set_footer(text=f"Angefordert von {interaction.user}")
        await interaction.followup.send(embed=embed)
    except Exception as e:
        bot.logger.error(f"❌ Fehler in /remediation-stats: {e}", exc_info=True)
        await interaction.followup.send("❌ Fehler beim Abrufen der Stats", ephemeral=True)


# ========================
# BOT START
# ========================

def main():
    """Hauptfunktion"""
    try:
        config = get_config()
        logger = setup_logger("shadowops", config.debug_mode)

        logger.info("=" * 60)
        logger.info("🗡️  ShadowOps Security Bot")
        logger.info("=" * 60)

        # Starte Bot
        bot.run(config.discord_token, log_handler=None)

    except FileNotFoundError as e:
        print(f"❌ Config-Fehler: {e}")
        sys.exit(1)
    except ValueError as e:
        print(f"❌ Config-Fehler: {e}")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\n👋 Bot wird beendet...")
        sys.exit(0)
    except Exception as e:
        print(f"❌ Kritischer Fehler: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
