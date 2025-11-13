import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import { CrowdSecDecision, RemediationAction } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

@Injectable()
export class CrowdSecService {
  private readonly logger = new Logger(CrowdSecService.name);
  private readonly enabled: boolean;
  private readonly apiUrl: string;
  private readonly apiKey: string;

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('scanners.crowdsec.enabled', false);
    this.apiUrl = this.configService.get<string>('scanners.crowdsec.apiUrl', 'http://localhost:8080');
    this.apiKey = this.configService.get<string>('scanners.crowdsec.apiKey', '');
  }

  async getActiveDecisions(): Promise<CrowdSecDecision[]> {
    if (!this.enabled) {
      return [];
    }

    try {
      const { stdout } = await execAsync('sudo cscli decisions list -o json');
      return JSON.parse(stdout);
    } catch (error) {
      this.logger.error(`Failed to get CrowdSec decisions: ${error.message}`);
      return [];
    }
  }

  async getRemediationNeeded(): Promise<RemediationAction[]> {
    if (!this.enabled) {
      this.logger.warn('CrowdSec scanner is disabled');
      return [];
    }

    this.logger.log('Checking CrowdSec for threats...');

    try {
      const { stdout } = await execAsync('sudo cscli alerts list -o json --limit 100');
      const alerts = JSON.parse(stdout);

      const actions: RemediationAction[] = [];

      for (const alert of alerts) {
        if (
          alert.scenario?.includes('bruteforce') ||
          alert.scenario?.includes('http-exploit') ||
          alert.scenario?.includes('dos')
        ) {
          actions.push({
            type: 'ban_ip',
            ip: alert.source?.ip,
            reason: alert.scenario,
            severity: 'CRITICAL',
            autoFixStrategy: 'permanent_ban',
          });
        }
      }

      this.logger.log(`Found ${actions.length} CrowdSec threats requiring remediation`);
      return actions;
    } catch (error) {
      this.logger.error(`Failed to check CrowdSec: ${error.message}`);
      return [];
    }
  }

  async banIP(ip: string, duration: string, reason: string): Promise<void> {
    await execAsync(`sudo cscli decisions add --ip ${ip} --duration ${duration} --reason "${reason}"`);
  }
}
