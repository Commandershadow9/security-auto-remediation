import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { ApprovalRequest } from '../entities/approval-request.entity';
import { AuditService } from '@/modules/audit/services/audit.service';
import { ShadowOpsRPCService } from '@/modules/discord/services/shadowops-rpc.service';

@Injectable()
export class ApprovalService {
  private readonly logger = new Logger(ApprovalService.name);

  constructor(
    @InjectRepository(ApprovalRequest)
    private readonly approvalRepository: Repository<ApprovalRequest>,
    private readonly auditService: AuditService,
    private readonly discordService: ShadowOpsRPCService,
  ) {}

  /**
   * Create approval request for critical vulnerability
   */
  async createApprovalRequest(data: {
    remediationId: string;
    vulnerabilityId: string;
    severity: string;
    title: string;
    description: string;
    aiConsensus: any;
    proposedChanges: any;
    rollbackPlan: any;
    reason: string;
  }): Promise<ApprovalRequest> {
    // Calculate expiration (24 hours from now)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const request = this.approvalRepository.create({
      remediationId: data.remediationId,
      vulnerabilityId: data.vulnerabilityId,
      severity: data.severity,
      title: data.title,
      description: data.description,
      aiConsensus: data.aiConsensus,
      proposedChanges: data.proposedChanges,
      rollbackPlan: data.rollbackPlan,
      requiresApprovalReason: data.reason,
      expiresAt,
      status: 'pending',
    });

    const saved = await this.approvalRepository.save(request);

    // Log to audit
    await this.auditService.log({
      remediationId: data.remediationId,
      vulnerabilityId: data.vulnerabilityId,
      action: 'approval_request_created',
      actor: 'system',
      description: `Approval request created: ${data.title}`,
      metadata: { approvalRequestId: saved.id },
      requiresApproval: true,
    });

    // Send notifications
    await this.sendNotifications(saved);

    this.logger.log(
      `Approval request created: ${saved.id} for remediation ${data.remediationId}`,
    );

    return saved;
  }

  /**
   * Send notifications to all channels
   */
  private async sendNotifications(request: ApprovalRequest): Promise<void> {
    const message = this.formatApprovalMessage(request);

    // Send to Discord
    try {
      await this.discordService.sendUpdate({
        jobId: request.remediationId,
        stage: 'analyzing',
        progress: 50,
        message: `⚠️ **HUMAN APPROVAL REQUIRED**\n\n${message}`,
        details: {
          approvalRequestId: request.id,
          expiresAt: request.expiresAt,
        },
      });

      request.notifiedChannels = ['discord'];
      request.notificationSentAt = new Date();
      await this.approvalRepository.save(request);
    } catch (error) {
      this.logger.error(`Failed to send Discord notification: ${error.message}`);
    }

    // TODO: Send email notification
    // TODO: Send Slack notification
  }

  /**
   * Format approval message
   */
  private formatApprovalMessage(request: ApprovalRequest): string {
    return `
**Vulnerability**: ${request.title}
**Severity**: ${request.severity}
**Reason**: ${request.requiresApprovalReason}

**AI Analysis**:
- GPT-4 Confidence: ${request.aiConsensus.gpt4Confidence}%
- Claude Confidence: ${request.aiConsensus.claudeConfidence}%
- Combined Confidence: ${request.aiConsensus.combinedConfidence}%

**Proposed Changes**:
- Files: ${request.proposedChanges.filesAffected.join(', ')}
- Breaking Change Risk: ${request.proposedChanges.breakingChangeRisk}
- Impact: ${request.proposedChanges.estimatedImpact}

**Rollback Plan**:
- Tested: ${request.rollbackPlan.tested ? 'Yes' : 'No'}
- Confidence: ${request.rollbackPlan.confidence}%

**Expires**: ${request.expiresAt.toISOString()}

**To approve**: POST /api/approval/${request.id}/approve
**To reject**: POST /api/approval/${request.id}/reject
    `.trim();
  }

  /**
   * Approve remediation
   */
  async approve(
    requestId: string,
    userId: string,
    comment?: string,
  ): Promise<ApprovalRequest> {
    const request = await this.approvalRepository.findOne({
      where: { id: requestId },
    });

    if (!request) {
      throw new Error('Approval request not found');
    }

    if (request.status !== 'pending') {
      throw new Error(`Request already ${request.status}`);
    }

    if (new Date() > request.expiresAt) {
      request.status = 'expired';
      await this.approvalRepository.save(request);
      throw new Error('Approval request expired');
    }

    request.status = 'approved';
    request.approvedBy = userId;
    request.approvedAt = new Date();
    request.approvalComment = comment || '';

    const saved = await this.approvalRepository.save(request);

    // Log to audit
    await this.auditService.logHumanDecision(
      request.remediationId,
      userId,
      'approved',
      comment || 'Approved',
    );

    // Notify Discord
    await this.discordService.sendUpdate({
      jobId: request.remediationId,
      stage: 'analyzing',
      progress: 60,
      message: `✅ **Approval granted by ${userId}**\n\nProceeding with remediation...`,
    });

    this.logger.log(`Approval ${requestId} approved by ${userId}`);

    return saved;
  }

  /**
   * Reject remediation
   */
  async reject(
    requestId: string,
    userId: string,
    reason: string,
  ): Promise<ApprovalRequest> {
    const request = await this.approvalRepository.findOne({
      where: { id: requestId },
    });

    if (!request) {
      throw new Error('Approval request not found');
    }

    if (request.status !== 'pending') {
      throw new Error(`Request already ${request.status}`);
    }

    request.status = 'rejected';
    request.rejectedBy = userId;
    request.rejectedAt = new Date();
    request.rejectionReason = reason;

    const saved = await this.approvalRepository.save(request);

    // Log to audit
    await this.auditService.logHumanDecision(
      request.remediationId,
      userId,
      'rejected',
      reason,
    );

    // Notify Discord
    await this.discordService.sendUpdate({
      jobId: request.remediationId,
      stage: 'error',
      progress: 100,
      message: `❌ **Remediation rejected by ${userId}**\n\nReason: ${reason}`,
    });

    this.logger.log(`Approval ${requestId} rejected by ${userId}: ${reason}`);

    return saved;
  }

  /**
   * Get pending approvals
   */
  async getPendingApprovals(): Promise<ApprovalRequest[]> {
    return this.approvalRepository.find({
      where: { status: 'pending' },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Auto-expire old requests
   */
  async expireOldRequests(): Promise<number> {
    const expired = await this.approvalRepository.find({
      where: {
        status: 'pending',
        expiresAt: LessThan(new Date()),
      },
    });

    for (const request of expired) {
      request.status = 'expired';
      await this.approvalRepository.save(request);

      await this.auditService.log({
        remediationId: request.remediationId,
        action: 'approval_expired',
        actor: 'system',
        description: `Approval request expired: ${request.title}`,
        metadata: { approvalRequestId: request.id },
      });

      this.logger.warn(`Approval request ${request.id} expired`);
    }

    return expired.length;
  }

  /**
   * Check if approval is required for vulnerability
   */
  shouldRequireApproval(data: {
    severity: string;
    breakingChangeRisk: string;
    confidence: number;
    affectedComponent: string;
  }): { required: boolean; reason?: string } {
    // Rule 1: CRITICAL severity always requires approval
    if (data.severity === 'CRITICAL') {
      return {
        required: true,
        reason: 'CRITICAL severity vulnerability requires human review',
      };
    }

    // Rule 2: High breaking change risk
    if (data.breakingChangeRisk === 'high') {
      return {
        required: true,
        reason: 'High risk of breaking changes detected',
      };
    }

    // Rule 3: Low AI confidence
    if (data.confidence < 85) {
      return {
        required: true,
        reason: `Low AI confidence (${data.confidence}%), human review needed`,
      };
    }

    // Rule 4: Production database changes
    if (
      data.affectedComponent.toLowerCase().includes('database') ||
      data.affectedComponent.toLowerCase().includes('postgres')
    ) {
      return {
        required: true,
        reason: 'Database changes require human approval',
      };
    }

    // Rule 5: Core system files
    const criticalComponents = ['auth', 'payment', 'user-management', 'security'];
    if (
      criticalComponents.some((comp) =>
        data.affectedComponent.toLowerCase().includes(comp),
      )
    ) {
      return {
        required: true,
        reason: 'Critical component affected, human review required',
      };
    }

    return { required: false };
  }

  /**
   * Get approval statistics
   */
  async getStatistics(): Promise<any> {
    const all = await this.approvalRepository.find();

    const byStatus = all.reduce((acc, req) => {
      acc[req.status] = (acc[req.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const bySeverity = all.reduce((acc, req) => {
      acc[req.severity] = (acc[req.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const approvalRate =
      (byStatus.approved || 0) / ((byStatus.approved || 0) + (byStatus.rejected || 0)) || 0;

    const averageResponseTime =
      all
        .filter((r) => r.approvedAt || r.rejectedAt)
        .reduce((sum, r) => {
          const responseTime = r.approvedAt || r.rejectedAt;
          return sum + (responseTime.getTime() - r.createdAt.getTime());
        }, 0) /
      (all.filter((r) => r.approvedAt || r.rejectedAt).length || 1);

    return {
      total: all.length,
      byStatus,
      bySeverity,
      approvalRate,
      averageResponseTimeMs: averageResponseTime,
      pending: byStatus.pending || 0,
      expired: byStatus.expired || 0,
    };
  }
}
