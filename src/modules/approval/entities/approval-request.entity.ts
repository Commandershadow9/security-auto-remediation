import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('approval_requests')
@Index(['status'])
@Index(['severity'])
@Index(['remediationId'])
export class ApprovalRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'remediation_id' })
  remediationId: string;

  @Column({ name: 'vulnerability_id' })
  vulnerabilityId: string;

  @Column()
  severity: string; // 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'

  @Column()
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', name: 'ai_consensus' })
  aiConsensus: {
    gpt4Confidence: number;
    claudeConfidence: number;
    combinedConfidence: number;
    agreedStrategy: any;
    disagreements: string[];
  };

  @Column({ type: 'jsonb', name: 'proposed_changes' })
  proposedChanges: {
    filesAffected: string[];
    changes: any;
    breakingChangeRisk: string;
    estimatedImpact: string;
  };

  @Column({ type: 'jsonb', name: 'rollback_plan' })
  rollbackPlan: {
    steps: string[];
    tested: boolean;
    confidence: number;
  };

  @Column({ name: 'requires_approval_reason' })
  requiresApprovalReason: string; // Why does this need human approval?

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ default: 'pending' })
  status: string; // 'pending', 'approved', 'rejected', 'expired'

  @Column({ name: 'approved_by', nullable: true })
  approvedBy: string;

  @Column({ name: 'approved_at', type: 'timestamp', nullable: true })
  approvedAt: Date;

  @Column({ type: 'text', nullable: true, name: 'approval_comment' })
  approvalComment: string;

  @Column({ name: 'rejected_by', nullable: true })
  rejectedBy: string;

  @Column({ name: 'rejected_at', type: 'timestamp', nullable: true })
  rejectedAt: Date;

  @Column({ type: 'text', nullable: true, name: 'rejection_reason' })
  rejectionReason: string;

  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt: Date; // Auto-reject after 24 hours

  @Column({ name: 'notified_channels', type: 'jsonb', default: '[]' })
  notifiedChannels: string[]; // ['discord', 'email', 'slack']

  @Column({ name: 'notification_sent_at', type: 'timestamp', nullable: true })
  notificationSentAt: Date;
}
