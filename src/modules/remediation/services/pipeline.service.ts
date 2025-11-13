import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AggregatorService } from '@/modules/scanner/services/aggregator.service';

@Injectable()
export class RemediationPipelineService {
  private readonly logger = new Logger(RemediationPipelineService.name);

  constructor(
    @InjectQueue('remediation') private remediationQueue: Queue,
    private readonly aggregatorService: AggregatorService,
  ) {}

  async triggerFullRemediation(): Promise<string> {
    this.logger.log('Triggering full remediation pipeline...');

    // Aggregate all vulnerabilities
    const vulnerabilities = await this.aggregatorService.aggregateAll();

    // Add to queue
    const job = await this.remediationQueue.add('process', {
      vulnerabilities,
      timestamp: new Date(),
    });

    this.logger.log(`Remediation job ${job.id} queued with ${vulnerabilities.length} vulnerabilities`);

    return job.id.toString();
  }

  async getJobStatus(jobId: string): Promise<any> {
    const job = await this.remediationQueue.getJob(jobId);
    if (!job) {
      return { status: 'not_found' };
    }

    return {
      id: job.id,
      status: await job.getState(),
      progress: job.progress(),
      data: job.data,
    };
  }
}
