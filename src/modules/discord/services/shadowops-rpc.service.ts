import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

interface RemediationUpdate {
  jobId: string;
  stage: 'scanning' | 'analyzing' | 'fixing' | 'testing' | 'deploying' | 'done' | 'error';
  progress: number; // 0-100
  message: string;
  details?: any;
}

@Injectable()
export class ShadowOpsRPCService {
  private readonly logger = new Logger(ShadowOpsRPCService.name);
  private readonly rpcUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.rpcUrl = this.configService.get<string>('discord.rpcUrl', '');
  }

  async sendUpdate(update: RemediationUpdate): Promise<void> {
    if (!this.rpcUrl) {
      this.logger.warn('Discord RPC URL not configured');
      return;
    }

    try {
      await firstValueFrom(
        this.httpService.post(this.rpcUrl, {
          channel: 'auto-remediation',
          ...update,
        }),
      );

      this.logger.debug(`Sent Discord update: ${update.stage} - ${update.progress}%`);
    } catch (error) {
      this.logger.error(`Failed to send Discord update: ${error.message}`);
      // Don't throw - Discord updates are non-critical
    }
  }

  async sendStageUpdate(
    jobId: string,
    stage: string,
    progress: number,
    message: string,
  ): Promise<void> {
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
}
