import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import { ConfigVulnerability } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

@Injectable()
export class ConfigAuditorService {
  private readonly logger = new Logger(ConfigAuditorService.name);
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('scanners.config.enabled', false);
  }

  async auditAll(): Promise<ConfigVulnerability[]> {
    if (!this.enabled) {
      this.logger.warn('Config auditor is disabled');
      return [];
    }

    this.logger.log('Auditing configurations...');

    const vulnerabilities: ConfigVulnerability[] = [];

    vulnerabilities.push(...(await this.auditSSH()));
    vulnerabilities.push(...(await this.auditNginx()));
    vulnerabilities.push(...(await this.auditPostgres()));

    this.logger.log(`Found ${vulnerabilities.length} configuration issues`);
    return vulnerabilities;
  }

  private async auditSSH(): Promise<ConfigVulnerability[]> {
    const vulnerabilities: ConfigVulnerability[] = [];

    try {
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
    } catch (error) {
      this.logger.error(`Failed to audit SSH: ${error.message}`);
    }

    return vulnerabilities;
  }

  private async auditNginx(): Promise<ConfigVulnerability[]> {
    // TODO: Implement nginx audit
    return [];
  }

  private async auditPostgres(): Promise<ConfigVulnerability[]> {
    // TODO: Implement PostgreSQL audit
    return [];
  }

  private async readFile(filePath: string): Promise<string> {
    try {
      const { stdout } = await execAsync(`sudo cat ${filePath}`);
      return stdout;
    } catch {
      return '';
    }
  }
}
