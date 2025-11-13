import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import { AideChange, RemediationResult } from '../interfaces/vulnerability.interface';

const execAsync = promisify(exec);

@Injectable()
export class AideService {
  private readonly logger = new Logger(AideService.name);
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.enabled = this.configService.get<boolean>('scanners.aide.enabled', false);
  }

  async runCheck(): Promise<AideChange[]> {
    if (!this.enabled) {
      this.logger.warn('AIDE scanner is disabled');
      return [];
    }

    this.logger.log('Running AIDE file integrity check...');

    try {
      // AIDE check returns non-zero if changes detected
      await execAsync('sudo aide --check');
      this.logger.log('No file integrity changes detected');
      return [];
    } catch (error) {
      // Parse AIDE output
      const changes = this.parseAideOutput(error.stdout || '');
      this.logger.log(`Detected ${changes.length} file integrity changes`);
      return changes;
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
    await execAsync('sudo aide --update');
    await execAsync('sudo mv /var/lib/aide/aide.db.new /var/lib/aide/aide.db');
  }

  async autoRemediate(change: AideChange): Promise<RemediationResult> {
    // TODO: Implement auto-remediation logic
    return {
      action: 'manual_review_required',
      success: false,
    };
  }
}
