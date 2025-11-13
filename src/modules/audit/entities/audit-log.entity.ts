import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { RemediationState } from '@/modules/remediation/state-machine/remediation-state';

@Entity('audit_logs')
@Index(['remediationId'])
@Index(['action'])
@Index(['timestamp'])
@Index(['actor'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'remediation_id', nullable: true })
  remediationId: string;

  @Column({ name: 'vulnerability_id', nullable: true })
  vulnerabilityId: string;

  @CreateDateColumn({ name: 'timestamp' })
  timestamp: Date;

  @Column()
  action: string; // 'state_transition', 'ai_analysis', 'deployment', etc.

  @Column({ name: 'previous_state', nullable: true })
  previousState: RemediationState;

  @Column({ name: 'new_state', nullable: true })
  newState: RemediationState;

  @Column()
  actor: string; // 'system', 'ai:gpt4', 'ai:claude', 'human:user_id', 'k8s:deployer'

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: any; // Additional context data

  @Column({ type: 'text', nullable: true })
  reasoning: string; // Why was this action taken?

  @Column({ name: 'requires_approval', default: false })
  requiresApproval: boolean;

  @Column({ name: 'approved_by', nullable: true })
  approvedBy: string;

  @Column({ name: 'approved_at', type: 'timestamp', nullable: true })
  approvedAt: Date;

  @Column({ default: 'success' })
  status: string; // 'success', 'failed', 'pending_approval'

  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage: string;

  @Column({ type: 'int', default: 0 })
  duration: number; // milliseconds

  @Column({ name: 'ip_address', nullable: true })
  ipAddress: string;

  @Column({ name: 'user_agent', nullable: true })
  userAgent: string;
}
