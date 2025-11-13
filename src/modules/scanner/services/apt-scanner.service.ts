import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import { AptVulnerability } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

@Injectable()
export class AptScannerService {
  private readonly logger = new Logger(AptScannerService.name);
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('scanners.apt.enabled', false);
  }

  async scanPackages(): Promise<AptVulnerability[]> {
    if (!this.enabled) {
      this.logger.warn('APT scanner is disabled');
      return [];
    }

    this.logger.log('Scanning OS packages...');

    try {
      // Update package lists
      await execAsync('sudo apt-get update -qq');

      // Get upgradable packages
      const { stdout } = await execAsync('apt list --upgradable 2>/dev/null');

      const vulnerabilities: AptVulnerability[] = [];
      const lines = stdout.split('\n').slice(1); // Skip header

      for (const line of lines) {
        if (!line.trim()) continue;

        const match = line.match(/^(.+?)\/.*? (.+?) .*? \[upgradable from: (.+?)\]/);
        if (match) {
          const [, packageName, candidateVersion, installedVersion] = match;

          // TODO: Query CVE database for actual CVE IDs
          const cveIds = [`CVE-2024-XXXXX`]; // Placeholder

          vulnerabilities.push({
            packageName,
            installedVersion,
            candidateVersion,
            cveIds,
            severity: 'HIGH',
          });
        }
      }

      this.logger.log(`Found ${vulnerabilities.length} package updates`);
      return vulnerabilities;
    } catch (error) {
      this.logger.error(`Failed to scan packages: ${error.message}`);
      return [];
    }
  }
}
