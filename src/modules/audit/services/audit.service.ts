import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';
import { RemediationState } from '@/modules/remediation/state-machine/remediation-state';

export interface AuditLogInput {
  remediationId?: string;
  vulnerabilityId?: string;
  action: string;
  previousState?: RemediationState;
  newState?: RemediationState;
  actor: string;
  description: string;
  metadata?: any;
  reasoning?: string;
  requiresApproval?: boolean;
  status?: string;
  errorMessage?: string;
  duration?: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  /**
   * Log an action with full audit trail
   */
  async log(input: AuditLogInput): Promise<AuditLog> {
    const auditLog = this.auditLogRepository.create({
      remediationId: input.remediationId,
      vulnerabilityId: input.vulnerabilityId,
      action: input.action,
      previousState: input.previousState,
      newState: input.newState,
      actor: input.actor,
      description: input.description,
      metadata: input.metadata,
      reasoning: input.reasoning,
      requiresApproval: input.requiresApproval || false,
      status: input.status || 'success',
      errorMessage: input.errorMessage,
      duration: input.duration || 0,
    });

    const saved = await this.auditLogRepository.save(auditLog);

    this.logger.log(
      `[AUDIT] ${input.action} by ${input.actor}: ${input.description}`,
    );

    return saved;
  }

  /**
   * Log state transition
   */
  async logStateTransition(
    remediationId: string,
    from: RemediationState,
    to: RemediationState,
    actor: string,
    reasoning: string,
    metadata?: any,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      action: 'state_transition',
      previousState: from,
      newState: to,
      actor,
      description: `State transition: ${from} → ${to}`,
      reasoning,
      metadata,
    });
  }

  /**
   * Log AI decision
   */
  async logAIDecision(
    remediationId: string,
    vulnerabilityId: string,
    aiService: 'gpt4' | 'claude',
    confidence: number,
    decision: any,
    duration: number,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      vulnerabilityId,
      action: 'ai_analysis',
      actor: `ai:${aiService}`,
      description: `${aiService.toUpperCase()} analyzed vulnerability (confidence: ${confidence}%)`,
      metadata: {
        confidence,
        decision,
        model: aiService === 'gpt4' ? 'GPT-4o' : 'Claude-3.5-Sonnet',
      },
      reasoning: decision.reasoning,
      duration,
    });
  }

  /**
   * Log human approval/rejection
   */
  async logHumanDecision(
    remediationId: string,
    userId: string,
    action: 'approved' | 'rejected',
    reason: string,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      action: 'human_decision',
      actor: `human:${userId}`,
      description: `Human ${action} remediation`,
      reasoning: reason,
      metadata: { decision: action },
      approvedBy: userId,
      approvedAt: new Date(),
    });
  }

  /**
   * Log deployment
   */
  async logDeployment(
    remediationId: string,
    environment: 'staging' | 'production',
    success: boolean,
    details: any,
    duration: number,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      action: 'deployment',
      actor: 'k8s:deployer',
      description: `Deployment to ${environment} ${success ? 'succeeded' : 'failed'}`,
      metadata: details,
      status: success ? 'success' : 'failed',
      errorMessage: success ? undefined : details.error,
      duration,
    });
  }

  /**
   * Log security scan
   */
  async logSecurityScan(
    remediationId: string,
    scanner: string,
    vulnerabilitiesFound: number,
    duration: number,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      action: 'security_scan',
      actor: `scanner:${scanner}`,
      description: `Security scan found ${vulnerabilitiesFound} vulnerabilities`,
      metadata: { vulnerabilitiesFound, scanner },
      duration,
    });
  }

  /**
   * Log rollback
   */
  async logRollback(
    remediationId: string,
    reason: string,
    success: boolean,
    details: any,
  ): Promise<AuditLog> {
    return this.log({
      remediationId,
      action: 'rollback',
      actor: 'system:rollback',
      description: `Rollback ${success ? 'succeeded' : 'failed'}`,
      reasoning: reason,
      metadata: details,
      status: success ? 'success' : 'failed',
    });
  }

  /**
   * Get complete audit trail for remediation
   */
  async getAuditTrail(remediationId: string): Promise<AuditLog[]> {
    return this.auditLogRepository.find({
      where: { remediationId },
      order: { timestamp: 'ASC' },
    });
  }

  /**
   * Get actions requiring approval
   */
  async getPendingApprovals(): Promise<AuditLog[]> {
    return this.auditLogRepository.find({
      where: {
        requiresApproval: true,
        status: 'pending_approval',
      },
      order: { timestamp: 'DESC' },
    });
  }

  /**
   * Generate audit report
   */
  async generateReport(remediationId: string): Promise<string> {
    const logs = await this.getAuditTrail(remediationId);

    let report = `# Audit Report: ${remediationId}\n\n`;
    report += `Generated: ${new Date().toISOString()}\n`;
    report += `Total Actions: ${logs.length}\n\n`;

    report += `## Timeline\n\n`;

    for (const log of logs) {
      report += `### ${log.timestamp.toISOString()}\n`;
      report += `- **Action**: ${log.action}\n`;
      report += `- **Actor**: ${log.actor}\n`;
      report += `- **Description**: ${log.description}\n`;

      if (log.previousState && log.newState) {
        report += `- **State Transition**: ${log.previousState} → ${log.newState}\n`;
      }

      if (log.reasoning) {
        report += `- **Reasoning**: ${log.reasoning}\n`;
      }

      if (log.duration > 0) {
        report += `- **Duration**: ${log.duration}ms\n`;
      }

      if (log.errorMessage) {
        report += `- **Error**: ${log.errorMessage}\n`;
      }

      report += `\n`;
    }

    return report;
  }

  /**
   * Check if action is allowed (compliance check)
   */
  async checkCompliance(action: string, actor: string): Promise<boolean> {
    // TODO: Implement compliance rules
    // e.g., only certain actors can approve critical fixes
    return true;
  }

  /**
   * Get statistics
   */
  async getStatistics(startDate: Date, endDate: Date): Promise<any> {
    const logs = await this.auditLogRepository
      .createQueryBuilder('log')
      .where('log.timestamp >= :startDate', { startDate })
      .andWhere('log.timestamp <= :endDate', { endDate })
      .getMany();

    const byAction = logs.reduce((acc, log) => {
      acc[log.action] = (acc[log.action] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const byActor = logs.reduce((acc, log) => {
      acc[log.actor] = (acc[log.actor] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const successRate =
      logs.filter((l) => l.status === 'success').length / logs.length;

    return {
      totalActions: logs.length,
      byAction,
      byActor,
      successRate,
      averageDuration:
        logs.reduce((sum, log) => sum + log.duration, 0) / logs.length,
    };
  }
}
