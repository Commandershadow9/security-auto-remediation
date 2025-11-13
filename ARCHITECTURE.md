# Security Auto-Remediation - Technical Architecture

## Table of Contents
1. [System Overview](#system-overview)
2. [Core Components](#core-components)
3. [Vulnerability Types & Remediation Strategies](#vulnerability-types--remediation-strategies)
4. [AI Integration Architecture](#ai-integration-architecture)
5. [Safety & Validation Layers](#safety--validation-layers)
6. [Kubernetes Deployment Pipeline](#kubernetes-deployment-pipeline)
7. [Discord Integration](#discord-integration)
8. [Data Models](#data-models)
9. [API Specifications](#api-specifications)
10. [Security Considerations](#security-considerations)

---

## System Overview

### Design Principles
1. **Zero-Trust Automation**: Jeder Fix wird durch Dual-AI validiert
2. **Fail-Safe First**: Rollback ist immer möglich
3. **Progressive Enhancement**: Staging → Testing → Production
4. **Observable**: Jeder Schritt wird geloggt und überwacht
5. **Modular**: Jeder Scanner/Remediator ist austauschbar

### High-Level Flow

```
┌──────────────────────────────────────────────────────────────┐
│                   CONTINUOUS MONITORING                       │
│  (Cron: alle 6h | Webhook: On-Demand | API: Manual Trigger) │
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                    PHASE 1: SCANNING                          │
├──────────────────────────────────────────────────────────────┤
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐│
│  │ Trivy  │  │  apt   │  │  npm   │  │ Config │  │CrowdSec││
│  │(Docker)│  │  (OS)  │  │ (Deps) │  │ Check  │  │(Threat)││
│  └────────┘  └────────┘  └────────┘  └────────┘  └────────┘│
│       ↓           ↓           ↓           ↓           ↓      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │            Scanner Aggregator Service                   ││
│  │  - Normalisiert zu gemeinsamen Vulnerability Format    ││
│  │  - Dedupliziert identische Findings                    ││
│  │  - Priorisiert nach CVSS Score                         ││
│  │  - Gruppiert nach Fix-Strategie                        ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                  PHASE 2: AI ANALYSIS                         │
├──────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────┐  ┌──────────────────────────┐ │
│  │  GPT-4 Analysis          │  │  Claude Analysis         │ │
│  │  (via poe-api)           │  │  (via poe-api)           │ │
│  ├──────────────────────────┤  ├──────────────────────────┤ │
│  │ • CVE Analysis           │  │ • Independent Analysis   │ │
│  │ • Root Cause Identify    │  │ • Alternative Fixes      │ │
│  │ • Fix Strategy Gen.      │  │ • Risk Assessment        │ │
│  │ • Test Strategy Gen.     │  │ • Confidence Score       │ │
│  │ • Breaking Change Check  │  │ • Impact Prediction      │ │
│  │ • Confidence Score       │  │                          │ │
│  └──────────────────────────┘  └──────────────────────────┘ │
│                ↓                           ↓                  │
│  ┌─────────────────────────────────────────────────────────┐│
│  │            Consensus Validator                          ││
│  │  ✅ Both AI >80% Confidence?                           ││
│  │  ✅ Same Fix Strategy?                                 ││
│  │  ✅ No Breaking Changes?                               ││
│  │  ✅ Tests Cover All Cases?                             ││
│  │                                                         ││
│  │  ❌ If NO → Escalate to Manual Review                 ││
│  │  ✅ If YES → Proceed to Fix Generation                ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                  PHASE 3: FIX GENERATION                      │
├──────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐│
│  │  Fix Generator Orchestrator                             ││
│  │  - Routes to appropriate generator                      ││
│  │  - Applies AI-recommended changes                       ││
│  │  - Generates accompanying tests                         ││
│  │  - Creates rollback snapshot                            ││
│  └─────────────────────────────────────────────────────────┘│
│                            ↓                                  │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────┐│
│  │ Dockerfile │  │  Package   │  │   Config   │  │  Test  ││
│  │  Updater   │  │  Updater   │  │  Updater   │  │  Gen.  ││
│  └────────────┘  └────────────┘  └────────────┘  └────────┘│
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                  PHASE 4: GIT AUTOMATION                      │
├──────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐│
│  │  1. Create Branch: auto-fix/YYYYMMDD-HHMMSS            ││
│  │  2. Commit Changes with AI Analysis                    ││
│  │  3. Push to Remote                                     ││
│  │  4. Trigger CI/CD Pipeline                             ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│               PHASE 5: KUBERNETES DEPLOYMENT                  │
├──────────────────────────────────────────────────────────────┤
│  STAGING DEPLOYMENT                                           │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 1. Build Docker Image                                   ││
│  │ 2. Deploy to auto-remediation-staging namespace        ││
│  │ 3. Wait for Readiness Probe (30s)                      ││
│  │ 4. Run Integration Tests                               ││
│  │ 5. Security Re-Scan (Trivy)                            ││
│  │ 6. Verify: No NEW vulnerabilities introduced           ││
│  └─────────────────────────────────────────────────────────┘│
│                            ↓                                  │
│                  ✅ All Tests Pass?                           │
│                            ↓                                  │
│  PRODUCTION DEPLOYMENT                                        │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 1. Deploy to auto-remediation-prod namespace           ││
│  │ 2. Rolling Update (Zero Downtime)                      ││
│  │    • 25% Replicas first                                ││
│  │    • Wait 2 min, check metrics                         ││
│  │    • 50% Replicas                                      ││
│  │    • Wait 2 min, check metrics                         ││
│  │    • 100% Replicas                                     ││
│  │ 3. Monitor for 5 minutes                               ││
│  │    • Error Rate < 1%?                                  ││
│  │    • Response Time < 200ms?                            ││
│  │    • Resource Usage < 80%?                             ││
│  │ 4. If ANY metric fails → ROLLBACK                     ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────┘
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                  PHASE 6: MONITORING                          │
├──────────────────────────────────────────────────────────────┤
│  • Prometheus Metrics Collection                              │
│  • Security Re-Scan After 1 Hour                             │
│  • Discord Success Report                                    │
│  • Update Database: Remediation Success                      │
└──────────────────────────────────────────────────────────────┘
```

---

## Core Components

### 1. Scanner Module

**Responsibility**: Continuous vulnerability detection aus allen Quellen

#### TrivyService (Docker Scanning)

```typescript
// src/modules/scanner/services/trivy.service.ts

interface TrivyScanResult {
  image: string;
  vulnerabilities: TrivyVulnerability[];
  scanDate: Date;
}

interface TrivyVulnerability {
  cveId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  packageName: string;
  installedVersion: string;
  fixedVersion?: string;
  description: string;
}

@Injectable()
export class TrivyService {
  async scanImage(imageName: string): Promise<TrivyScanResult> {
    // Execute: trivy image --format json --severity CRITICAL,HIGH imageName
    const { stdout } = await exec(`trivy image --format json --severity CRITICAL,HIGH ${imageName}`);
    return this.parseResults(JSON.parse(stdout));
  }

  async scanAllImages(): Promise<TrivyScanResult[]> {
    // Get all running containers
    const containers = await this.getRunningContainers();
    return Promise.all(containers.map(c => this.scanImage(c.image)));
  }

  private async getRunningContainers(): Promise<Container[]> {
    const { stdout } = await exec('docker ps --format "{{.Image}}"');
    return stdout.trim().split('\n').map(image => ({ image }));
  }
}
```

#### AptScannerService (OS Package Scanning)

```typescript
// src/modules/scanner/services/apt-scanner.service.ts

interface AptVulnerability {
  packageName: string;
  installedVersion: string;
  candidateVersion: string;
  cveIds: string[];
  severity: string;
}

@Injectable()
export class AptScannerService {
  async scanPackages(): Promise<AptVulnerability[]> {
    // Method 1: apt-check
    await exec('sudo apt-get update');
    const { stdout } = await exec('apt list --upgradable');

    const vulnerabilities: AptVulnerability[] = [];
    const lines = stdout.split('\n').slice(1); // Skip header

    for (const line of lines) {
      if (!line.trim()) continue;

      const match = line.match(/^(.+?)\/.*? (.+?) .*? \[upgradable from: (.+?)\]/);
      if (match) {
        const [, packageName, candidateVersion, installedVersion] = match;

        // Check if security update
        const cveIds = await this.getCVEsForPackage(packageName, installedVersion);

        if (cveIds.length > 0) {
          vulnerabilities.push({
            packageName,
            installedVersion,
            candidateVersion,
            cveIds,
            severity: await this.getSeverity(cveIds),
          });
        }
      }
    }

    return vulnerabilities;
  }

  private async getCVEsForPackage(packageName: string, version: string): Promise<string[]> {
    // Query Ubuntu Security CVE Database
    // https://ubuntu.com/security/cves
    // Or use: ubuntu-security-status --list
    try {
      const { stdout } = await exec(`ubuntu-security-status ${packageName}`);
      const cveMatches = stdout.match(/CVE-\d{4}-\d+/g);
      return cveMatches || [];
    } catch {
      return [];
    }
  }
}
```

#### NpmAuditService (npm Dependency Scanning)

```typescript
// src/modules/scanner/services/npm-audit.service.ts

interface NpmVulnerability {
  packageName: string;
  installedVersion: string;
  vulnerableVersions: string;
  fixedVersion?: string;
  severity: 'critical' | 'high' | 'moderate' | 'low';
  cveIds: string[];
  recommendation: string;
}

@Injectable()
export class NpmAuditService {
  async scanProject(projectPath: string): Promise<NpmVulnerability[]> {
    try {
      // npm audit --json returns non-zero on vulnerabilities
      const { stdout } = await exec('npm audit --json', { cwd: projectPath });
      return this.parseNpmAudit(JSON.parse(stdout));
    } catch (error) {
      // npm audit exits with 1 if vulnerabilities found
      if (error.stdout) {
        return this.parseNpmAudit(JSON.parse(error.stdout));
      }
      throw error;
    }
  }

  private parseNpmAudit(auditResult: any): NpmVulnerability[] {
    const vulnerabilities: NpmVulnerability[] = [];

    for (const [advisoryId, advisory] of Object.entries(auditResult.advisories || {})) {
      const adv = advisory as any;

      vulnerabilities.push({
        packageName: adv.module_name,
        installedVersion: adv.findings[0]?.version || 'unknown',
        vulnerableVersions: adv.vulnerable_versions,
        fixedVersion: adv.patched_versions !== '<0.0.0' ? adv.patched_versions : undefined,
        severity: adv.severity,
        cveIds: adv.cves || [],
        recommendation: adv.recommendation,
      });
    }

    return vulnerabilities;
  }

  async autoFix(projectPath: string): Promise<{ success: boolean; fixed: number }> {
    // npm audit fix --force for breaking changes
    const { stdout } = await exec('npm audit fix --json', { cwd: projectPath });
    const result = JSON.parse(stdout);
    return {
      success: result.error === undefined,
      fixed: result.actions?.length || 0,
    };
  }
}
```

#### ConfigAuditorService (Configuration Scanning)

```typescript
// src/modules/scanner/services/config-auditor.service.ts

interface ConfigVulnerability {
  type: 'ssh' | 'nginx' | 'postgres' | 'firewall';
  file: string;
  issue: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  currentValue: string;
  recommendedValue: string;
  reference: string;
}

@Injectable()
export class ConfigAuditorService {
  async auditAll(): Promise<ConfigVulnerability[]> {
    const vulnerabilities: ConfigVulnerability[] = [];

    vulnerabilities.push(...await this.auditSSH());
    vulnerabilities.push(...await this.auditNginx());
    vulnerabilities.push(...await this.auditPostgres());
    vulnerabilities.push(...await this.auditFirewall());

    return vulnerabilities;
  }

  private async auditSSH(): Promise<ConfigVulnerability[]> {
    const vulnerabilities: ConfigVulnerability[] = [];
    const sshConfig = await this.readFile('/etc/ssh/sshd_config');

    // Check: PermitRootLogin
    if (sshConfig.includes('PermitRootLogin yes')) {
      vulnerabilities.push({
        type: 'ssh',
        file: '/etc/ssh/sshd_config',
        issue: 'Root login via SSH enabled',
        severity: 'CRITICAL',
        currentValue: 'PermitRootLogin yes',
        recommendedValue: 'PermitRootLogin no',
        reference: 'CIS Benchmark 5.2.10',
      });
    }

    // Check: PasswordAuthentication
    if (!sshConfig.includes('PasswordAuthentication no')) {
      vulnerabilities.push({
        type: 'ssh',
        file: '/etc/ssh/sshd_config',
        issue: 'Password authentication enabled (use key-based)',
        severity: 'HIGH',
        currentValue: 'PasswordAuthentication yes',
        recommendedValue: 'PasswordAuthentication no',
        reference: 'CIS Benchmark 5.2.11',
      });
    }

    // Check: Protocol
    if (sshConfig.includes('Protocol 1')) {
      vulnerabilities.push({
        type: 'ssh',
        file: '/etc/ssh/sshd_config',
        issue: 'Insecure SSH Protocol 1 enabled',
        severity: 'CRITICAL',
        currentValue: 'Protocol 1',
        recommendedValue: 'Protocol 2',
        reference: 'CVE-2001-0572',
      });
    }

    return vulnerabilities;
  }

  private async auditNginx(): Promise<ConfigVulnerability[]> {
    const vulnerabilities: ConfigVulnerability[] = [];
    const nginxConfig = await this.readFile('/etc/nginx/nginx.conf');

    // Check: server_tokens
    if (!nginxConfig.includes('server_tokens off')) {
      vulnerabilities.push({
        type: 'nginx',
        file: '/etc/nginx/nginx.conf',
        issue: 'Server version exposed in headers',
        severity: 'MEDIUM',
        currentValue: 'server_tokens on (default)',
        recommendedValue: 'server_tokens off',
        reference: 'OWASP',
      });
    }

    // Check: SSL/TLS Configuration
    if (nginxConfig.includes('ssl_protocols') && !nginxConfig.includes('TLSv1.3')) {
      vulnerabilities.push({
        type: 'nginx',
        file: '/etc/nginx/nginx.conf',
        issue: 'Outdated TLS protocol',
        severity: 'HIGH',
        currentValue: 'ssl_protocols TLSv1.2',
        recommendedValue: 'ssl_protocols TLSv1.2 TLSv1.3',
        reference: 'NIST 800-52 Rev. 2',
      });
    }

    return vulnerabilities;
  }

  private async readFile(path: string): Promise<string> {
    try {
      const { stdout } = await exec(`sudo cat ${path}`);
      return stdout;
    } catch {
      return '';
    }
  }
}
```

#### CrowdSecService (Threat Intelligence)

```typescript
// src/modules/scanner/services/crowdsec.service.ts

interface CrowdSecDecision {
  ip: string;
  scenario: string;
  duration: string;
  origin: 'cscli' | 'crowdsec' | 'CAPI';
  type: 'ban' | 'captcha';
  value: string;
}

@Injectable()
export class CrowdSecService {
  constructor(
    @Inject('CROWDSEC_API_URL') private apiUrl: string,
    @Inject('CROWDSEC_API_KEY') private apiKey: string,
  ) {}

  async getActiveDecisions(): Promise<CrowdSecDecision[]> {
    // Method 1: CLI (local)
    const { stdout } = await exec('sudo cscli decisions list -o json');
    return JSON.parse(stdout);
  }

  async getAlerts(): Promise<any[]> {
    const { stdout } = await exec('sudo cscli alerts list -o json --limit 100');
    return JSON.parse(stdout);
  }

  async banIP(ip: string, duration: string, reason: string): Promise<void> {
    await exec(`sudo cscli decisions add --ip ${ip} --duration ${duration} --reason "${reason}"`);
  }

  async unbanIP(ip: string): Promise<void> {
    await exec(`sudo cscli decisions delete --ip ${ip}`);
  }

  // Parse alerts for actionable threats
  async getRemediationNeeded(): Promise<RemediationAction[]> {
    const alerts = await this.getAlerts();
    const actions: RemediationAction[] = [];

    for (const alert of alerts) {
      // High-severity scenarios require immediate action
      if (alert.scenario.includes('bruteforce') ||
          alert.scenario.includes('http-exploit') ||
          alert.scenario.includes('dos')) {

        actions.push({
          type: 'ban_ip',
          ip: alert.source.ip,
          reason: alert.scenario,
          severity: 'CRITICAL',
          autoFixStrategy: 'permanent_ban',
        });
      }
    }

    return actions;
  }
}
```

#### AideService (File Integrity Monitoring)

```typescript
// src/modules/scanner/services/aide.service.ts

interface AideChange {
  filePath: string;
  changeType: 'modified' | 'added' | 'removed';
  details: string;
  timestamp: Date;
}

@Injectable()
export class AideService {
  async runCheck(): Promise<AideChange[]> {
    try {
      // AIDE check returns non-zero if changes detected
      await exec('sudo aide --check');
      return []; // No changes
    } catch (error) {
      // Parse AIDE output
      return this.parseAideOutput(error.stdout);
    }
  }

  private parseAideOutput(output: string): AideChange[] {
    const changes: AideChange[] = [];
    const lines = output.split('\n');

    let currentSection: 'added' | 'removed' | 'modified' | null = null;

    for (const line of lines) {
      if (line.includes('added:')) currentSection = 'added';
      else if (line.includes('removed:')) currentSection = 'removed';
      else if (line.includes('changed:')) currentSection = 'modified';
      else if (currentSection && line.trim().startsWith('/')) {
        const filePath = line.trim().split(/\s+/)[0];
        changes.push({
          filePath,
          changeType: currentSection,
          details: line.trim(),
          timestamp: new Date(),
        });
      }
    }

    return changes;
  }

  async updateDatabase(): Promise<void> {
    // After authorized changes, update AIDE database
    await exec('sudo aide --update');
    await exec('sudo mv /var/lib/aide/aide.db.new /var/lib/aide/aide.db');
  }

  // Auto-remediation strategy
  async autoRemediate(change: AideChange): Promise<RemediationResult> {
    // Strategy depends on file type

    // Critical system files: Restore from backup
    if (this.isCriticalSystemFile(change.filePath)) {
      if (change.changeType === 'modified') {
        return {
          action: 'restore_from_backup',
          success: await this.restoreFromBackup(change.filePath),
        };
      }
    }

    // Application files: Check git for authorization
    if (change.filePath.startsWith('/home/cmdshadow/project')) {
      const gitStatus = await this.checkGitStatus(change.filePath);
      if (gitStatus.isTracked && !gitStatus.isStaged) {
        return {
          action: 'git_restore',
          success: await this.gitRestore(change.filePath),
        };
      }
    }

    // Unknown: Escalate to manual review
    return {
      action: 'manual_review_required',
      success: false,
    };
  }

  private isCriticalSystemFile(path: string): boolean {
    const criticalPaths = [
      '/etc/ssh/',
      '/etc/nginx/',
      '/etc/postgresql/',
      '/etc/systemd/',
      '/etc/fail2ban/',
    ];
    return criticalPaths.some(p => path.startsWith(p));
  }
}
```

#### AggregatorService (Normalization)

```typescript
// src/modules/scanner/services/aggregator.service.ts

interface NormalizedVulnerability {
  id: string; // SHA256 hash of CVE+Package+Version
  source: 'trivy' | 'apt' | 'npm' | 'pip' | 'config' | 'crowdsec' | 'aide';
  type: 'cve' | 'config' | 'threat' | 'integrity';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

  // Common fields
  title: string;
  description: string;
  affectedComponent: string;
  currentValue: string;
  recommendedValue?: string;

  // CVE-specific
  cveIds?: string[];
  cvssScore?: number;

  // Remediation
  autoFixable: boolean;
  fixStrategy: string;
  breakingChangeProbability: number; // 0-1

  // Metadata
  detectedAt: Date;
  scanSource: string;
}

@Injectable()
export class AggregatorService {
  constructor(
    private trivyService: TrivyService,
    private aptService: AptScannerService,
    private npmService: NpmAuditService,
    private configService: ConfigAuditorService,
    private crowdsecService: CrowdSecService,
    private aideService: AideService,
  ) {}

  async aggregateAll(): Promise<NormalizedVulnerability[]> {
    const [
      dockerVulns,
      osVulns,
      npmVulns,
      configVulns,
      threats,
      integrityIssues,
    ] = await Promise.all([
      this.trivyService.scanAllImages(),
      this.aptService.scanPackages(),
      this.scanAllNpmProjects(),
      this.configService.auditAll(),
      this.crowdsecService.getRemediationNeeded(),
      this.aideService.runCheck(),
    ]);

    const normalized: NormalizedVulnerability[] = [];

    // Normalize Docker vulnerabilities
    for (const scan of dockerVulns) {
      for (const vuln of scan.vulnerabilities) {
        normalized.push({
          id: this.generateId('trivy', vuln.cveId, vuln.packageName),
          source: 'trivy',
          type: 'cve',
          severity: vuln.severity,
          title: `${vuln.packageName}: ${vuln.cveId}`,
          description: vuln.description,
          affectedComponent: `Docker Image: ${scan.image}`,
          currentValue: vuln.installedVersion,
          recommendedValue: vuln.fixedVersion,
          cveIds: [vuln.cveId],
          autoFixable: !!vuln.fixedVersion,
          fixStrategy: this.determineDockerFixStrategy(vuln),
          breakingChangeProbability: this.assessBreakingChange(vuln),
          detectedAt: scan.scanDate,
          scanSource: 'Trivy Container Scan',
        });
      }
    }

    // Normalize OS package vulnerabilities
    for (const vuln of osVulns) {
      normalized.push({
        id: this.generateId('apt', vuln.cveIds.join(','), vuln.packageName),
        source: 'apt',
        type: 'cve',
        severity: this.mapSeverity(vuln.severity),
        title: `${vuln.packageName}: Security Update Available`,
        description: `CVEs: ${vuln.cveIds.join(', ')}`,
        affectedComponent: `OS Package: ${vuln.packageName}`,
        currentValue: vuln.installedVersion,
        recommendedValue: vuln.candidateVersion,
        cveIds: vuln.cveIds,
        autoFixable: true,
        fixStrategy: 'apt_upgrade',
        breakingChangeProbability: 0.1, // OS packages rarely break
        detectedAt: new Date(),
        scanSource: 'apt Package Scanner',
      });
    }

    // Normalize npm vulnerabilities
    for (const vuln of npmVulns) {
      normalized.push({
        id: this.generateId('npm', vuln.cveIds?.join(',') || 'GHSA', vuln.packageName),
        source: 'npm',
        type: 'cve',
        severity: this.mapNpmSeverity(vuln.severity),
        title: `${vuln.packageName}: ${vuln.cveIds?.[0] || 'Vulnerability'}`,
        description: vuln.recommendation,
        affectedComponent: `npm Package: ${vuln.packageName}`,
        currentValue: vuln.installedVersion,
        recommendedValue: vuln.fixedVersion,
        cveIds: vuln.cveIds,
        autoFixable: !!vuln.fixedVersion,
        fixStrategy: 'npm_update',
        breakingChangeProbability: this.assessNpmBreaking(vuln),
        detectedAt: new Date(),
        scanSource: 'npm audit',
      });
    }

    // Normalize config vulnerabilities
    for (const vuln of configVulns) {
      normalized.push({
        id: this.generateId('config', vuln.type, vuln.file),
        source: 'config',
        type: 'config',
        severity: vuln.severity,
        title: `${vuln.type.toUpperCase()}: ${vuln.issue}`,
        description: `Reference: ${vuln.reference}`,
        affectedComponent: vuln.file,
        currentValue: vuln.currentValue,
        recommendedValue: vuln.recommendedValue,
        autoFixable: true,
        fixStrategy: 'config_replace',
        breakingChangeProbability: 0.3, // Config changes can be sensitive
        detectedAt: new Date(),
        scanSource: 'Configuration Auditor',
      });
    }

    // Deduplicate
    return this.deduplicate(normalized);
  }

  private deduplicate(vulnerabilities: NormalizedVulnerability[]): NormalizedVulnerability[] {
    const seen = new Set<string>();
    return vulnerabilities.filter(v => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }

  private generateId(...parts: string[]): string {
    return crypto.createHash('sha256').update(parts.join('|')).digest('hex');
  }

  private determineDockerFixStrategy(vuln: TrivyVulnerability): string {
    if (vuln.packageName.startsWith('node')) return 'base_image_update';
    if (vuln.fixedVersion) return 'layer_package_update';
    return 'base_image_switch';
  }

  private assessBreakingChange(vuln: TrivyVulnerability): number {
    // Semantic versioning: major version bump = likely breaking
    const currentMajor = this.getMajorVersion(vuln.installedVersion);
    const fixedMajor = this.getMajorVersion(vuln.fixedVersion || '');

    if (fixedMajor > currentMajor) return 0.7;
    return 0.2;
  }
}
```

---

## AI Integration Architecture

### poe-api Integration (Cost-Free AI Access)

```typescript
// src/modules/ai/services/poe-client.service.ts

import Poe from 'poe-api';

interface PoeConfig {
  cookie: string; // From browser after login
}

@Injectable()
export class PoeClientService implements OnModuleInit {
  private client: Poe.Client;

  async onModuleInit() {
    this.client = new Poe.Client({
      cookie: process.env.POE_COOKIE,
    });
  }

  async sendMessage(bot: 'GPT-4' | 'Claude-3-Opus' | 'Claude-3-Sonnet', message: string): Promise<string> {
    let response = '';

    // poe-api uses async generator
    for await (const chunk of this.client.sendMessage({
      bot,
      message,
    })) {
      response += chunk.text;
    }

    return response;
  }

  // Batch analysis for efficiency
  async sendBatch(bot: string, messages: string[]): Promise<string[]> {
    return Promise.all(messages.map(m => this.sendMessage(bot as any, m)));
  }
}
```

### GPT-4 Analysis Service

```typescript
// src/modules/ai/services/gpt4.service.ts

interface AIAnalysis {
  vulnerabilityId: string;
  confidenceScore: number; // 0-100
  rootCause: string;
  fixStrategy: FixStrategy;
  testStrategy: TestStrategy;
  breakingChangeRisk: 'low' | 'medium' | 'high';
  estimatedImpact: string;
  reasoning: string;
}

interface FixStrategy {
  type: 'version_update' | 'code_change' | 'config_change' | 'architecture_change';
  steps: string[];
  filesAffected: string[];
  rollbackPlan: string[];
}

interface TestStrategy {
  unitTests: string[];
  integrationTests: string[];
  securityTests: string[];
  performanceTests: string[];
}

@Injectable()
export class GPT4Service {
  constructor(private poeClient: PoeClientService) {}

  async analyzeVulnerability(vulnerability: NormalizedVulnerability): Promise<AIAnalysis> {
    const prompt = this.buildAnalysisPrompt(vulnerability);
    const response = await this.poeClient.sendMessage('GPT-4', prompt);

    return this.parseResponse(response);
  }

  private buildAnalysisPrompt(v: NormalizedVulnerability): string {
    return `You are a security expert. Analyze this vulnerability and provide a detailed remediation plan.

**Vulnerability Details:**
- ID: ${v.id}
- Type: ${v.type}
- Severity: ${v.severity}
- Affected Component: ${v.affectedComponent}
- Current Value: ${v.currentValue}
- Recommended Value: ${v.recommendedValue || 'Unknown'}
- CVE IDs: ${v.cveIds?.join(', ') || 'N/A'}
- Description: ${v.description}

**Required Response Format (JSON):**
\`\`\`json
{
  "confidenceScore": 85,
  "rootCause": "...",
  "fixStrategy": {
    "type": "version_update",
    "steps": ["Step 1", "Step 2"],
    "filesAffected": ["Dockerfile", "package.json"],
    "rollbackPlan": ["Rollback step 1", "Rollback step 2"]
  },
  "testStrategy": {
    "unitTests": ["Test 1", "Test 2"],
    "integrationTests": ["Integration test 1"],
    "securityTests": ["Re-scan with Trivy"],
    "performanceTests": ["Load test API"]
  },
  "breakingChangeRisk": "low",
  "estimatedImpact": "...",
  "reasoning": "..."
}
\`\`\`

**Important:**
- Only recommend fixes you are >80% confident about
- Consider breaking changes carefully
- Provide rollback plan for every fix
- Suggest comprehensive tests
`;
  }

  private parseResponse(response: string): AIAnalysis {
    // Extract JSON from markdown code blocks
    const jsonMatch = response.match(/```json\n([\s\S]+?)\n```/);
    if (!jsonMatch) {
      throw new Error('GPT-4 response not in expected format');
    }

    const analysis = JSON.parse(jsonMatch[1]);

    // Validate confidence score
    if (analysis.confidenceScore < 0 || analysis.confidenceScore > 100) {
      throw new Error('Invalid confidence score');
    }

    return analysis as AIAnalysis;
  }

  // Batch analyze for efficiency
  async analyzeMultiple(vulnerabilities: NormalizedVulnerability[]): Promise<AIAnalysis[]> {
    // Process in batches of 10 to avoid rate limits
    const batchSize = 10;
    const results: AIAnalysis[] = [];

    for (let i = 0; i < vulnerabilities.length; i += batchSize) {
      const batch = vulnerabilities.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(v => this.analyzeVulnerability(v))
      );
      results.push(...batchResults);

      // Rate limiting: wait 2s between batches
      if (i + batchSize < vulnerabilities.length) {
        await this.sleep(2000);
      }
    }

    return results;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### Claude Analysis Service

```typescript
// src/modules/ai/services/claude.service.ts

@Injectable()
export class ClaudeService {
  constructor(private poeClient: PoeClientService) {}

  async analyzeVulnerability(vulnerability: NormalizedVulnerability): Promise<AIAnalysis> {
    const prompt = this.buildAnalysisPrompt(vulnerability);
    const response = await this.poeClient.sendMessage('Claude-3-Opus', prompt);

    return this.parseResponse(response);
  }

  // Same prompt structure as GPT-4 for consistency
  private buildAnalysisPrompt(v: NormalizedVulnerability): string {
    return `You are an expert security engineer. Independently analyze this vulnerability and provide remediation recommendations.

**Vulnerability Details:**
- ID: ${v.id}
- Type: ${v.type}
- Severity: ${v.severity}
- Affected Component: ${v.affectedComponent}
- Current Value: ${v.currentValue}
- Recommended Value: ${v.recommendedValue || 'Unknown'}
- CVE IDs: ${v.cveIds?.join(', ') || 'N/A'}
- Description: ${v.description}

**Required Response Format (JSON):**
\`\`\`json
{
  "confidenceScore": 85,
  "rootCause": "...",
  "fixStrategy": {
    "type": "version_update",
    "steps": ["Step 1", "Step 2"],
    "filesAffected": ["Dockerfile", "package.json"],
    "rollbackPlan": ["Rollback step 1", "Rollback step 2"]
  },
  "testStrategy": {
    "unitTests": ["Test 1", "Test 2"],
    "integrationTests": ["Integration test 1"],
    "securityTests": ["Re-scan with Trivy"],
    "performanceTests": ["Load test API"]
  },
  "breakingChangeRisk": "low",
  "estimatedImpact": "...",
  "reasoning": "..."
}
\`\`\`

**Critical Requirements:**
- Analyze independently (don't assume other analysis)
- Only recommend if confidence >80%
- Always include rollback strategy
- Consider production impact
- Provide comprehensive test coverage
`;
  }

  private parseResponse(response: string): AIAnalysis {
    // Same parsing as GPT-4
    const jsonMatch = response.match(/```json\n([\s\S]+?)\n```/);
    if (!jsonMatch) {
      throw new Error('Claude response not in expected format');
    }

    return JSON.parse(jsonMatch[1]) as AIAnalysis;
  }
}
```

### Consensus Validator

```typescript
// src/modules/ai/services/consensus.service.ts

interface ConsensusResult {
  hasConsensus: boolean;
  combinedConfidence: number;
  agreedStrategy: FixStrategy | null;
  disagreements: string[];
  recommendation: 'proceed' | 'manual_review' | 'abort';
}

@Injectable()
export class ConsensusService {
  validate(gpt4Analysis: AIAnalysis, claudeAnalysis: AIAnalysis): ConsensusResult {
    const disagreements: string[] = [];

    // 1. Check minimum confidence threshold
    if (gpt4Analysis.confidenceScore < 80 || claudeAnalysis.confidenceScore < 80) {
      disagreements.push('At least one AI has confidence <80%');
      return {
        hasConsensus: false,
        combinedConfidence: Math.min(gpt4Analysis.confidenceScore, claudeAnalysis.confidenceScore),
        agreedStrategy: null,
        disagreements,
        recommendation: 'manual_review',
      };
    }

    // 2. Check strategy type agreement
    if (gpt4Analysis.fixStrategy.type !== claudeAnalysis.fixStrategy.type) {
      disagreements.push(`Strategy type mismatch: GPT-4=${gpt4Analysis.fixStrategy.type}, Claude=${claudeAnalysis.fixStrategy.type}`);
    }

    // 3. Check files affected agreement
    const gpt4Files = new Set(gpt4Analysis.fixStrategy.filesAffected);
    const claudeFiles = new Set(claudeAnalysis.fixStrategy.filesAffected);
    const filesMatch = this.setsEqual(gpt4Files, claudeFiles);

    if (!filesMatch) {
      disagreements.push('Different files identified for modification');
    }

    // 4. Check breaking change risk agreement
    if (gpt4Analysis.breakingChangeRisk !== claudeAnalysis.breakingChangeRisk) {
      // Allow minor deviation (low vs medium)
      const riskLevels = { low: 1, medium: 2, high: 3 };
      const riskDiff = Math.abs(
        riskLevels[gpt4Analysis.breakingChangeRisk] -
        riskLevels[claudeAnalysis.breakingChangeRisk]
      );

      if (riskDiff > 1) {
        disagreements.push(`Breaking change risk disagreement: GPT-4=${gpt4Analysis.breakingChangeRisk}, Claude=${claudeAnalysis.breakingChangeRisk}`);
      }
    }

    // 5. Check if either AI flagged high risk
    if (gpt4Analysis.breakingChangeRisk === 'high' || claudeAnalysis.breakingChangeRisk === 'high') {
      disagreements.push('High breaking change risk detected');
      return {
        hasConsensus: false,
        combinedConfidence: (gpt4Analysis.confidenceScore + claudeAnalysis.confidenceScore) / 2,
        agreedStrategy: null,
        disagreements,
        recommendation: 'manual_review',
      };
    }

    // Decision
    const hasConsensus = disagreements.length === 0;
    const combinedConfidence = (gpt4Analysis.confidenceScore + claudeAnalysis.confidenceScore) / 2;

    if (hasConsensus && combinedConfidence >= 85) {
      return {
        hasConsensus: true,
        combinedConfidence,
        agreedStrategy: gpt4Analysis.fixStrategy,
        disagreements: [],
        recommendation: 'proceed',
      };
    }

    if (disagreements.length <= 1 && combinedConfidence >= 80) {
      return {
        hasConsensus: false,
        combinedConfidence,
        agreedStrategy: gpt4Analysis.fixStrategy,
        disagreements,
        recommendation: 'proceed', // Minor disagreement, but high confidence
      };
    }

    return {
      hasConsensus: false,
      combinedConfidence,
      agreedStrategy: null,
      disagreements,
      recommendation: 'manual_review',
    };
  }

  private setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
    if (a.size !== b.size) return false;
    for (const item of a) {
      if (!b.has(item)) return false;
    }
    return true;
  }
}
```

---

## Kubernetes Deployment Pipeline

### Deployer Service

```typescript
// src/modules/kubernetes/services/deployer.service.ts

import * as k8s from '@kubernetes/client-node';

interface DeploymentResult {
  success: boolean;
  namespace: string;
  deploymentName: string;
  error?: string;
  rollbackAvailable: boolean;
  previousRevision?: number;
}

@Injectable()
export class DeployerService {
  private kc: k8s.KubeConfig;
  private k8sApi: k8s.AppsV1Api;
  private coreApi: k8s.CoreV1Api;

  constructor() {
    this.kc = new k8s.KubeConfig();
    this.kc.loadFromDefault();
    this.k8sApi = this.kc.makeApiClient(k8s.AppsV1Api);
    this.coreApi = this.kc.makeApiClient(k8s.CoreV1Api);
  }

  async deployToStaging(imageName: string, imageTag: string): Promise<DeploymentResult> {
    const namespace = 'auto-remediation-staging';
    const deploymentName = 'app';

    try {
      // 1. Update deployment with new image
      await this.updateDeploymentImage(namespace, deploymentName, imageName, imageTag);

      // 2. Wait for rollout to complete
      await this.waitForRollout(namespace, deploymentName, 120); // 2 min timeout

      // 3. Check readiness probes
      const isHealthy = await this.checkHealth(namespace, deploymentName);

      if (!isHealthy) {
        throw new Error('Health check failed after deployment');
      }

      return {
        success: true,
        namespace,
        deploymentName,
        rollbackAvailable: true,
        previousRevision: await this.getRevisionNumber(namespace, deploymentName) - 1,
      };
    } catch (error) {
      return {
        success: false,
        namespace,
        deploymentName,
        error: error.message,
        rollbackAvailable: true,
      };
    }
  }

  async deployToProduction(imageName: string, imageTag: string): Promise<DeploymentResult> {
    const namespace = 'auto-remediation-prod';
    const deploymentName = 'app';

    try {
      // Progressive rollout
      await this.progressiveRollout(namespace, deploymentName, imageName, imageTag);

      return {
        success: true,
        namespace,
        deploymentName,
        rollbackAvailable: true,
        previousRevision: await this.getRevisionNumber(namespace, deploymentName) - 1,
      };
    } catch (error) {
      // Auto-rollback on error
      await this.rollback(namespace, deploymentName);

      return {
        success: false,
        namespace,
        deploymentName,
        error: error.message,
        rollbackAvailable: false, // Already rolled back
      };
    }
  }

  private async progressiveRollout(
    namespace: string,
    deploymentName: string,
    imageName: string,
    imageTag: string,
  ): Promise<void> {
    // Get current replicas
    const deployment = await this.getDeployment(namespace, deploymentName);
    const targetReplicas = deployment.spec.replicas;

    // Phase 1: 25% rollout
    await this.partialRollout(namespace, deploymentName, imageName, imageTag, Math.ceil(targetReplicas * 0.25));
    await this.sleep(120000); // Wait 2 min
    await this.checkMetrics(namespace, deploymentName); // Throws on error

    // Phase 2: 50% rollout
    await this.partialRollout(namespace, deploymentName, imageName, imageTag, Math.ceil(targetReplicas * 0.5));
    await this.sleep(120000);
    await this.checkMetrics(namespace, deploymentName);

    // Phase 3: 100% rollout
    await this.partialRollout(namespace, deploymentName, imageName, imageTag, targetReplicas);
    await this.sleep(300000); // Wait 5 min
    await this.checkMetrics(namespace, deploymentName);
  }

  private async partialRollout(
    namespace: string,
    deploymentName: string,
    imageName: string,
    imageTag: string,
    replicas: number,
  ): Promise<void> {
    const deployment = await this.getDeployment(namespace, deploymentName);

    // Update image and replicas
    deployment.spec.template.spec.containers[0].image = `${imageName}:${imageTag}`;
    deployment.spec.replicas = replicas;

    await this.k8sApi.patchNamespacedDeployment(
      deploymentName,
      namespace,
      deployment,
      undefined,
      undefined,
      undefined,
      undefined,
      { headers: { 'Content-Type': 'application/strategic-merge-patch+json' } }
    );

    await this.waitForRollout(namespace, deploymentName, 180);
  }

  private async checkMetrics(namespace: string, deploymentName: string): Promise<void> {
    // Query Prometheus for error rate, response time, resource usage
    const metrics = await this.metricsService.getMetrics(namespace, deploymentName);

    if (metrics.errorRate > 0.01) { // >1% error rate
      throw new Error(`High error rate detected: ${metrics.errorRate * 100}%`);
    }

    if (metrics.p99ResponseTime > 200) { // >200ms p99
      throw new Error(`High response time detected: ${metrics.p99ResponseTime}ms`);
    }

    if (metrics.cpuUsage > 0.8 || metrics.memoryUsage > 0.8) { // >80% usage
      throw new Error('High resource usage detected');
    }
  }

  async rollback(namespace: string, deploymentName: string): Promise<void> {
    await exec(`kubectl rollout undo deployment/${deploymentName} -n ${namespace}`);
    await this.waitForRollout(namespace, deploymentName, 120);
  }

  private async waitForRollout(namespace: string, deploymentName: string, timeoutSeconds: number): Promise<void> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutSeconds * 1000) {
      const deployment = await this.getDeployment(namespace, deploymentName);

      const desiredReplicas = deployment.spec.replicas;
      const readyReplicas = deployment.status.readyReplicas || 0;
      const updatedReplicas = deployment.status.updatedReplicas || 0;

      if (readyReplicas === desiredReplicas && updatedReplicas === desiredReplicas) {
        return; // Success
      }

      await this.sleep(5000); // Check every 5s
    }

    throw new Error(`Rollout timeout after ${timeoutSeconds}s`);
  }

  private async checkHealth(namespace: string, deploymentName: string): Promise<boolean> {
    try {
      const pods = await this.getDeploymentPods(namespace, deploymentName);

      for (const pod of pods) {
        // Check all containers are ready
        const allReady = pod.status.containerStatuses?.every(c => c.ready) || false;
        if (!allReady) return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  private async getDeployment(namespace: string, name: string) {
    const response = await this.k8sApi.readNamespacedDeployment(name, namespace);
    return response.body;
  }

  private async getDeploymentPods(namespace: string, deploymentName: string) {
    const response = await this.coreApi.listNamespacedPod(
      namespace,
      undefined,
      undefined,
      undefined,
      undefined,
      `app=${deploymentName}`,
    );
    return response.body.items;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

---

## Discord Integration

### ShadowOps RPC Service

```typescript
// src/modules/discord/services/shadowops-rpc.service.ts

interface RemediationUpdate {
  jobId: string;
  stage: 'scanning' | 'analyzing' | 'fixing' | 'testing' | 'deploying' | 'done' | 'error';
  progress: number; // 0-100
  message: string;
  details?: any;
}

@Injectable()
export class ShadowOpsRPCService {
  constructor(
    @Inject('SHADOWOPS_RPC_URL') private rpcUrl: string,
    private httpService: HttpService,
  ) {}

  async sendUpdate(update: RemediationUpdate): Promise<void> {
    try {
      await this.httpService.post(this.rpcUrl, {
        channel: 'auto-remediation',
        ...update,
      }).toPromise();
    } catch (error) {
      console.error('Failed to send Discord update:', error);
      // Don't throw - Discord updates are non-critical
    }
  }

  async sendStageUpdate(jobId: string, stage: string, progress: number, message: string): Promise<void> {
    await this.sendUpdate({
      jobId,
      stage: stage as any,
      progress,
      message,
    });
  }

  async sendError(jobId: string, error: Error): Promise<void> {
    await this.sendUpdate({
      jobId,
      stage: 'error',
      progress: 100,
      message: `❌ Error: ${error.message}`,
      details: {
        stack: error.stack,
      },
    });
  }

  async sendSuccess(jobId: string, fixedCount: number, details: string): Promise<void> {
    await this.sendUpdate({
      jobId,
      stage: 'done',
      progress: 100,
      message: `✅ Successfully fixed ${fixedCount} vulnerabilities!`,
      details,
    });
  }

  // Generate detailed progress messages for each stage
  generateDetailedMessage(stage: string, context: any): string {
    switch (stage) {
      case 'scanning':
        return `🔍 Scanning ${context.scanners.length} sources: ${context.scanners.join(', ')}`;

      case 'analyzing':
        return `🧠 AI Analysis:\n├─ GPT-4: ${context.gpt4Progress}%\n└─ Claude: ${context.claudeProgress}%`;

      case 'fixing':
        return `🔧 Generating fixes:\n├─ Files: ${context.filesAffected.join(', ')}\n└─ Strategy: ${context.strategy}`;

      case 'testing':
        return `✅ Running tests:\n├─ Unit: ${context.unitTestsPassed}/${context.unitTestsTotal}\n├─ Integration: ${context.integrationTestsPassed}/${context.integrationTestsTotal}\n└─ Security: Re-scan in progress`;

      case 'deploying':
        return `☸️ Kubernetes Deployment:\n├─ Staging: ${context.stagingStatus}\n├─ Health Check: ${context.healthStatus}\n└─ Production: ${context.prodProgress}%`;

      default:
        return '';
    }
  }
}
```

---

## Data Models

### Database Entities

```typescript
// src/database/entities/scan.entity.ts

@Entity('scans')
export class Scan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  source: string; // 'trivy' | 'apt' | 'npm' | 'config' | 'crowdsec' | 'aide'

  @Column({ type: 'timestamp' })
  scanDate: Date;

  @Column({ type: 'int' })
  vulnerabilitiesFound: number;

  @Column({ type: 'jsonb' })
  rawResults: any;

  @OneToMany(() => Vulnerability, vuln => vuln.scan)
  vulnerabilities: Vulnerability[];
}

// src/database/entities/vulnerability.entity.ts

@Entity('vulnerabilities')
export class Vulnerability {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  normalizedId: string; // SHA256 hash

  @ManyToOne(() => Scan, scan => scan.vulnerabilities)
  scan: Scan;

  @Column()
  source: string;

  @Column()
  type: string;

  @Column()
  severity: string;

  @Column()
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column()
  affectedComponent: string;

  @Column()
  currentValue: string;

  @Column({ nullable: true })
  recommendedValue: string;

  @Column({ type: 'jsonb', nullable: true })
  cveIds: string[];

  @Column({ type: 'float', nullable: true })
  cvssScore: number;

  @Column()
  autoFixable: boolean;

  @Column()
  fixStrategy: string;

  @Column({ type: 'float' })
  breakingChangeProbability: number;

  @Column({ type: 'timestamp' })
  detectedAt: Date;

  @Column({ default: 'open' })
  status: 'open' | 'in_progress' | 'fixed' | 'wont_fix';

  @OneToMany(() => Remediation, remediation => remediation.vulnerability)
  remediations: Remediation[];
}

// src/database/entities/remediation.entity.ts

@Entity('remediations')
export class Remediation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Vulnerability, vuln => vuln.remediations)
  vulnerability: Vulnerability;

  @Column({ type: 'timestamp' })
  startedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date;

  @Column()
  status: 'pending' | 'analyzing' | 'fixing' | 'testing' | 'deploying' | 'success' | 'failed' | 'rolled_back';

  @Column({ type: 'jsonb' })
  aiAnalysis: {
    gpt4: any;
    claude: any;
    consensus: any;
  };

  @Column({ type: 'jsonb' })
  appliedFix: {
    filesModified: string[];
    changesApplied: any;
  };

  @Column({ type: 'jsonb', nullable: true })
  testResults: any;

  @Column({ type: 'jsonb', nullable: true })
  deploymentResults: any;

  @Column({ nullable: true })
  gitBranch: string;

  @Column({ nullable: true })
  gitCommitHash: string;

  @Column({ nullable: true })
  kubernetesRevision: number;

  @Column({ nullable: true })
  errorMessage: string;
}

// src/database/entities/ai-decision.entity.ts

@Entity('ai_decisions')
export class AIDecision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  vulnerabilityId: string;

  @Column()
  aiService: 'gpt4' | 'claude';

  @Column({ type: 'timestamp' })
  analyzedAt: Date;

  @Column({ type: 'int' })
  confidenceScore: number;

  @Column({ type: 'jsonb' })
  analysis: any;

  @Column({ type: 'text' })
  reasoning: string;
}
```

---

## Security Considerations

### 1. Credentials Management

```typescript
// Use Kubernetes Secrets for sensitive data
// k8s/secrets/sealed-secrets.yaml

apiVersion: bitnami.com/v1alpha1
kind: SealedSecret
metadata:
  name: auto-remediation-secrets
  namespace: auto-remediation-prod
spec:
  encryptedData:
    POE_COOKIE: AgA...encrypted...==
    DATABASE_URL: AgA...encrypted...==
    CROWDSEC_API_KEY: AgA...encrypted...==
```

### 2. RBAC (Role-Based Access Control)

```yaml
# k8s/rbac/service-account.yaml

apiVersion: v1
kind: ServiceAccount
metadata:
  name: auto-remediation
  namespace: auto-remediation-prod
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: auto-remediation-deployer
  namespace: auto-remediation-prod
rules:
- apiGroups: ["apps"]
  resources: ["deployments"]
  verbs: ["get", "list", "update", "patch"]
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: auto-remediation-deployer-binding
  namespace: auto-remediation-prod
subjects:
- kind: ServiceAccount
  name: auto-remediation
roleRef:
  kind: Role
  name: auto-remediation-deployer
  apiGroup: rbac.authorization.k8s.io
```

### 3. Network Policies

```yaml
# k8s/network-policies/allow-internal.yaml

apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-internal-only
  namespace: auto-remediation-prod
spec:
  podSelector:
    matchLabels:
      app: auto-remediation
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: auto-remediation-prod
  egress:
  - to:
    - namespaceSelector: {}
  - to:
    - podSelector:
        matchLabels:
          app: postgres
    ports:
    - protocol: TCP
      port: 5432
```

### 4. Audit Logging

```typescript
// src/common/interceptors/audit.interceptor.ts

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body } = request;

    const auditLog = {
      timestamp: new Date(),
      method,
      url,
      body: this.sanitize(body),
      user: request.user?.id || 'system',
    };

    this.auditService.log(auditLog);

    return next.handle();
  }

  private sanitize(body: any): any {
    const sanitized = { ...body };
    delete sanitized.password;
    delete sanitized.apiKey;
    delete sanitized.cookie;
    return sanitized;
  }
}
```

---

## Development Timeline

**Estimated: 10 weeks for complete implementation**

### Week 1-2: Foundation
- [ ] NestJS Project Setup
- [ ] Database Schema & Migrations
- [ ] Scanner Module scaffolding
- [ ] poe-api Integration & Testing

### Week 3-4: Scanner Implementation
- [ ] TrivyService
- [ ] AptScannerService
- [ ] NpmAuditService / PipAuditService
- [ ] ConfigAuditorService
- [ ] CrowdSecService
- [ ] AideService
- [ ] AggregatorService with normalization

### Week 5-6: AI Integration
- [ ] PoeClientService
- [ ] GPT4Service
- [ ] ClaudeService
- [ ] ConsensusService
- [ ] Batch processing
- [ ] Rate limiting

### Week 7: Fix Generation
- [ ] DockerfileUpdaterService
- [ ] PackageUpdaterService
- [ ] ConfigUpdaterService
- [ ] TestGeneratorService
- [ ] Git Automation

### Week 8: Kubernetes Integration
- [ ] DeployerService
- [ ] HealthCheckerService
- [ ] RollbackService
- [ ] MetricsService (Prometheus)
- [ ] Progressive rollout logic

### Week 9: Testing & Safety
- [ ] Unit tests (>80% coverage)
- [ ] Integration tests
- [ ] E2E tests
- [ ] Security tests
- [ ] Performance tests
- [ ] Chaos engineering tests

### Week 10: Discord & Production
- [ ] ShadowOpsRPCService
- [ ] Live update UI in Discord
- [ ] Production deployment
- [ ] Monitoring dashboards
- [ ] Documentation
- [ ] Runbook für Operations

---

## Next Steps

1. **Setup Development Environment**: Node.js 20, PostgreSQL, Redis, Kubernetes cluster
2. **Configure poe-api**: Extract POE_COOKIE from browser
3. **Initialize NestJS Project**: `npm i -g @nestjs/cli && nest new security-auto-remediation`
4. **Implement Scanner Module**: Start with TrivyService as proof-of-concept
5. **Test AI Integration**: Verify poe-api works with both GPT-4 and Claude
6. **Build Incrementally**: One module at a time with full tests

**Ready for external KI development!**
