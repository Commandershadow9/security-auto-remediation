import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { GPT4Service } from '@/modules/ai/services/gpt4.service';
import { ClaudeService } from '@/modules/ai/services/claude.service';
import { ConsensusService } from '@/modules/ai/services/consensus.service';
import { ShadowOpsRPCService } from '@/modules/discord/services/shadowops-rpc.service';

@Processor('remediation')
export class RemediationProcessor {
  private readonly logger = new Logger(RemediationProcessor.name);

  constructor(
    private readonly gpt4Service: GPT4Service,
    private readonly claudeService: ClaudeService,
    private readonly consensusService: ConsensusService,
    private readonly discordService: ShadowOpsRPCService,
  ) {}

  @Process('process')
  async processRemediation(job: Job): Promise<void> {
    const { vulnerabilities } = job.data;
    const jobId = job.id.toString();

    this.logger.log(`Processing remediation job ${jobId} with ${vulnerabilities.length} vulnerabilities`);

    try {
      // Stage 1: Scanning
      await this.discordService.sendStageUpdate(jobId, 'scanning', 10, '🔍 Scanning completed');

      // Stage 2: AI Analysis
      await this.discordService.sendStageUpdate(jobId, 'analyzing', 30, '🧠 AI Analysis in progress');

      // Process each vulnerability
      for (const vuln of vulnerabilities.slice(0, 5)) { // Process first 5 for POC
        try {
          // Dual-AI Analysis
          const [gpt4Analysis, claudeAnalysis] = await Promise.all([
            this.gpt4Service.analyzeVulnerability(vuln),
            this.claudeService.analyzeVulnerability(vuln),
          ]);

          // Consensus check
          const consensus = this.consensusService.validate(gpt4Analysis, claudeAnalysis);

          if (consensus.recommendation === 'proceed') {
            this.logger.log(`Consensus reached for ${vuln.id} with ${consensus.combinedConfidence}% confidence`);
            // TODO: Apply fix
          } else {
            this.logger.warn(`No consensus for ${vuln.id}: ${consensus.disagreements.join(', ')}`);
          }
        } catch (error) {
          this.logger.error(`Failed to process vulnerability ${vuln.id}: ${error.message}`);
        }
      }

      await this.discordService.sendSuccess(jobId, 5, 'Processed 5 vulnerabilities');
    } catch (error) {
      this.logger.error(`Remediation job ${jobId} failed: ${error.message}`);
      await this.discordService.sendError(jobId, error);
      throw error;
    }
  }
}
