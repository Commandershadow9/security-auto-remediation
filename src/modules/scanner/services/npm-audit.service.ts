import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import { NpmVulnerability } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

@Injectable()
export class NpmAuditService {
  private readonly logger = new Logger(NpmAuditService.name);
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('scanners.npm.enabled', false);
  }

  async scanProject(projectPath: string): Promise<NpmVulnerability[]> {
    if (!this.enabled) {
      return [];
    }

    this.logger.log(`Scanning npm project: ${projectPath}`);

    try {
      // Check if package.json exists
      const packageJsonPath = path.join(projectPath, 'package.json');
      await fs.access(packageJsonPath);

      // Run npm audit
      const { stdout } = await execAsync('npm audit --json', {
        cwd: projectPath,
      }).catch((error) => {
        // npm audit returns non-zero if vulnerabilities found
        return { stdout: error.stdout };
      });

      return this.parseNpmAudit(JSON.parse(stdout));
    } catch (error) {
      this.logger.error(`Failed to scan npm project ${projectPath}: ${error.message}`);
      return [];
    }
  }

  async scanAllProjects(): Promise<NpmVulnerability[]> {
    if (!this.enabled) {
      this.logger.warn('npm audit scanner is disabled');
      return [];
    }

    // TODO: Scan all Node.js projects in configured directories
    this.logger.log('Scanning all npm projects...');
    return [];
  }

  private parseNpmAudit(auditResult: any): NpmVulnerability[] {
    const vulnerabilities: NpmVulnerability[] = [];

    if (!auditResult.vulnerabilities) return vulnerabilities;

    for (const [packageName, data] of Object.entries(auditResult.vulnerabilities as any)) {
      const vuln = data as any;

      vulnerabilities.push({
        packageName,
        installedVersion: vuln.range || 'unknown',
        vulnerableVersions: vuln.range,
        fixedVersion: vuln.fixAvailable ? 'available' : undefined,
        severity: vuln.severity,
        cveIds: vuln.via
          ?.filter((v: any) => typeof v === 'object' && v.cve)
          .map((v: any) => v.cve) || [],
        recommendation: `Update to fix ${vuln.severity} severity issue`,
      });
    }

    return vulnerabilities;
  }
}
