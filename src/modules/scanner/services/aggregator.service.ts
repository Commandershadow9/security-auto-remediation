import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Vulnerability } from '@/database/entities/vulnerability.entity';
import {
  NormalizedVulnerability,
  TrivyVulnerability,
  AptVulnerability,
  NpmVulnerability,
  ConfigVulnerability,
} from '../interfaces/vulnerability.interface';
import { TrivyService } from './trivy.service';
import { AptScannerService } from './apt-scanner.service';
import { NpmAuditService } from './npm-audit.service';
import { ConfigAuditorService } from './config-auditor.service';
import { CrowdSecService } from './crowdsec.service';
import { AideService } from './aide.service';

@Injectable()
export class AggregatorService {
  private readonly logger = new Logger(AggregatorService.name);

  constructor(
    @InjectRepository(Vulnerability)
    private readonly vulnerabilityRepository: Repository<Vulnerability>,
    private readonly trivyService: TrivyService,
    private readonly aptService: AptScannerService,
    private readonly npmService: NpmAuditService,
    private readonly configService: ConfigAuditorService,
    private readonly crowdsecService: CrowdSecService,
    private readonly aideService: AideService,
  ) {}

  /**
   * Aggregate all vulnerability scans from all sources
   */
  async aggregateAll(): Promise<NormalizedVulnerability[]> {
    this.logger.log('Starting vulnerability aggregation from all sources...');

    const startTime = Date.now();

    const [dockerVulns, osVulns, npmVulns, configVulns, threats, integrityIssues] =
      await Promise.allSettled([
        this.trivyService.scanAllImages(),
        this.aptService.scanPackages(),
        this.npmService.scanAllProjects(),
        this.configService.auditAll(),
        this.crowdsecService.getRemediationNeeded(),
        this.aideService.runCheck(),
      ]);

    const normalized: NormalizedVulnerability[] = [];

    // Normalize Docker vulnerabilities
    if (dockerVulns.status === 'fulfilled') {
      for (const scan of dockerVulns.value) {
        for (const vuln of scan.vulnerabilities) {
          normalized.push(this.normalizeDockerVuln(scan.image, vuln));
        }
      }
      this.logger.log(`Normalized ${dockerVulns.value.length} Docker scan results`);
    } else {
      this.logger.error(`Docker scan failed: ${dockerVulns.reason}`);
    }

    // Normalize OS package vulnerabilities
    if (osVulns.status === 'fulfilled') {
      for (const vuln of osVulns.value) {
        normalized.push(this.normalizeAptVuln(vuln));
      }
      this.logger.log(`Normalized ${osVulns.value.length} OS package vulnerabilities`);
    } else {
      this.logger.error(`OS package scan failed: ${osVulns.reason}`);
    }

    // Normalize npm vulnerabilities
    if (npmVulns.status === 'fulfilled') {
      for (const vuln of npmVulns.value) {
        normalized.push(this.normalizeNpmVuln(vuln));
      }
      this.logger.log(`Normalized ${npmVulns.value.length} npm vulnerabilities`);
    } else {
      this.logger.error(`npm scan failed: ${npmVulns.reason}`);
    }

    // Normalize config vulnerabilities
    if (configVulns.status === 'fulfilled') {
      for (const vuln of configVulns.value) {
        normalized.push(this.normalizeConfigVuln(vuln));
      }
      this.logger.log(`Normalized ${configVulns.value.length} config vulnerabilities`);
    } else {
      this.logger.error(`Config audit failed: ${configVulns.reason}`);
    }

    // Deduplicate
    const deduplicated = this.deduplicate(normalized);

    // Sort by severity and CVSS score
    const sorted = this.sortBySeverity(deduplicated);

    // Save to database
    await this.saveToDatabase(sorted);

    const duration = Math.round((Date.now() - startTime) / 1000);

    this.logger.log(
      `Aggregation completed: ${sorted.length} unique vulnerabilities found in ${duration}s`,
    );

    return sorted;
  }

  /**
   * Normalize Docker vulnerability from Trivy
   */
  private normalizeDockerVuln(
    image: string,
    vuln: TrivyVulnerability,
  ): NormalizedVulnerability {
    return {
      id: this.generateId('trivy', vuln.cveId, vuln.packageName, vuln.installedVersion),
      source: 'trivy',
      type: 'cve',
      severity: vuln.severity,
      title: `${vuln.packageName}: ${vuln.cveId}`,
      description: vuln.description,
      affectedComponent: `Docker Image: ${image}`,
      currentValue: vuln.installedVersion,
      recommendedValue: vuln.fixedVersion,
      cveIds: [vuln.cveId],
      autoFixable: !!vuln.fixedVersion,
      fixStrategy: this.determineDockerFixStrategy(vuln),
      breakingChangeProbability: this.assessBreakingChange(
        vuln.installedVersion,
        vuln.fixedVersion || '',
      ),
      detectedAt: new Date(),
      scanSource: 'Trivy Container Scan',
    };
  }

  /**
   * Normalize APT vulnerability
   */
  private normalizeAptVuln(vuln: AptVulnerability): NormalizedVulnerability {
    return {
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
    };
  }

  /**
   * Normalize npm vulnerability
   */
  private normalizeNpmVuln(vuln: NpmVulnerability): NormalizedVulnerability {
    return {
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
    };
  }

  /**
   * Normalize config vulnerability
   */
  private normalizeConfigVuln(vuln: ConfigVulnerability): NormalizedVulnerability {
    return {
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
    };
  }

  /**
   * Deduplicate vulnerabilities by ID
   */
  private deduplicate(vulnerabilities: NormalizedVulnerability[]): NormalizedVulnerability[] {
    const seen = new Set<string>();
    return vulnerabilities.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }

  /**
   * Sort vulnerabilities by severity and CVSS score
   */
  private sortBySeverity(vulnerabilities: NormalizedVulnerability[]): NormalizedVulnerability[] {
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

    return vulnerabilities.sort((a, b) => {
      const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (severityDiff !== 0) return severityDiff;

      // If same severity, sort by CVSS score (higher first)
      return (b.cvssScore || 0) - (a.cvssScore || 0);
    });
  }

  /**
   * Generate unique ID for vulnerability
   */
  private generateId(...parts: string[]): string {
    return crypto.createHash('sha256').update(parts.join('|')).digest('hex');
  }

  /**
   * Determine Docker fix strategy
   */
  private determineDockerFixStrategy(vuln: TrivyVulnerability): string {
    if (vuln.packageName.startsWith('node')) return 'base_image_update';
    if (vuln.fixedVersion) return 'layer_package_update';
    return 'base_image_switch';
  }

  /**
   * Assess breaking change probability
   */
  private assessBreakingChange(currentVersion: string, fixedVersion: string): number {
    if (!fixedVersion) return 0.5;

    const currentMajor = this.getMajorVersion(currentVersion);
    const fixedMajor = this.getMajorVersion(fixedVersion);

    if (fixedMajor > currentMajor) return 0.7;
    return 0.2;
  }

  /**
   * Get major version from semver string
   */
  private getMajorVersion(version: string): number {
    const match = version.match(/^(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Map severity string to standard format
   */
  private mapSeverity(severity: string): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
    const upper = severity.toUpperCase();
    if (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(upper)) {
      return upper as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }
    return 'MEDIUM';
  }

  /**
   * Map npm severity to standard format
   */
  private mapNpmSeverity(
    severity: 'critical' | 'high' | 'moderate' | 'low',
  ): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
    const map = {
      critical: 'CRITICAL',
      high: 'HIGH',
      moderate: 'MEDIUM',
      low: 'LOW',
    };
    return map[severity] as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  }

  /**
   * Assess npm breaking change probability
   */
  private assessNpmBreaking(vuln: NpmVulnerability): number {
    // If vulnerable versions include wildcards, higher risk
    if (vuln.vulnerableVersions.includes('*') || vuln.vulnerableVersions.includes('^')) {
      return 0.4;
    }
    return 0.2;
  }

  /**
   * Save normalized vulnerabilities to database
   */
  private async saveToDatabase(vulnerabilities: NormalizedVulnerability[]): Promise<void> {
    try {
      for (const vuln of vulnerabilities) {
        // Check if vulnerability already exists
        const existing = await this.vulnerabilityRepository.findOne({
          where: { normalizedId: vuln.id },
        });

        if (existing) {
          // Update existing
          existing.status = 'open';
          existing.detectedAt = vuln.detectedAt;
          await this.vulnerabilityRepository.save(existing);
        } else {
          // Create new
          const entity = this.vulnerabilityRepository.create({
            normalizedId: vuln.id,
            source: vuln.source,
            type: vuln.type,
            severity: vuln.severity,
            title: vuln.title,
            description: vuln.description,
            affectedComponent: vuln.affectedComponent,
            currentValue: vuln.currentValue,
            recommendedValue: vuln.recommendedValue,
            cveIds: vuln.cveIds,
            cvssScore: vuln.cvssScore,
            autoFixable: vuln.autoFixable,
            fixStrategy: vuln.fixStrategy,
            breakingChangeProbability: vuln.breakingChangeProbability,
            detectedAt: vuln.detectedAt,
            scanSource: vuln.scanSource,
            status: 'open',
          });

          await this.vulnerabilityRepository.save(entity);
        }
      }

      this.logger.log(`Saved ${vulnerabilities.length} vulnerabilities to database`);
    } catch (error) {
      this.logger.error(`Failed to save vulnerabilities to database: ${error.message}`);
    }
  }

  /**
   * Get summary statistics
   */
  async getSummary(): Promise<{
    total: number;
    bySeverity: Record<string, number>;
    bySource: Record<string, number>;
    autoFixable: number;
  }> {
    const vulnerabilities = await this.vulnerabilityRepository.find({
      where: { status: 'open' },
    });

    const bySeverity: Record<string, number> = {};
    const bySource: Record<string, number> = {};
    let autoFixable = 0;

    for (const vuln of vulnerabilities) {
      bySeverity[vuln.severity] = (bySeverity[vuln.severity] || 0) + 1;
      bySource[vuln.source] = (bySource[vuln.source] || 0) + 1;
      if (vuln.autoFixable) autoFixable++;
    }

    return {
      total: vulnerabilities.length,
      bySeverity,
      bySource,
      autoFixable,
    };
  }
}
