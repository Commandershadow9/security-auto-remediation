import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Vulnerability } from './vulnerability.entity';

@Entity('remediations')
@Index(['status'])
export class Remediation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Vulnerability, (vuln) => vuln.remediations)
  vulnerability: Vulnerability;

  @CreateDateColumn({ name: 'started_at' })
  startedAt: Date;

  @Column({ type: 'timestamp', nullable: true, name: 'completed_at' })
  completedAt: Date;

  @Column()
  status: string;
  // 'pending' | 'analyzing' | 'fixing' | 'testing' | 'deploying' | 'success' | 'failed' | 'rolled_back'

  @Column({ type: 'jsonb', name: 'ai_analysis' })
  aiAnalysis: {
    gpt4: any;
    claude: any;
    consensus: any;
  };

  @Column({ type: 'jsonb', name: 'applied_fix', nullable: true })
  appliedFix: {
    filesModified: string[];
    changesApplied: any;
  };

  @Column({ type: 'jsonb', nullable: true, name: 'test_results' })
  testResults: any;

  @Column({ type: 'jsonb', nullable: true, name: 'deployment_results' })
  deploymentResults: any;

  @Column({ nullable: true, name: 'git_branch' })
  gitBranch: string;

  @Column({ nullable: true, name: 'git_commit_hash' })
  gitCommitHash: string;

  @Column({ nullable: true, name: 'kubernetes_revision' })
  kubernetesRevision: number;

  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage: string;

  @Column({ type: 'text', nullable: true, name: 'error_stack' })
  errorStack: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ type: 'boolean', default: false, name: 'is_rolled_back' })
  isRolledBack: boolean;

  @Column({ type: 'timestamp', nullable: true, name: 'rolled_back_at' })
  rolledBackAt: Date;

  @Column({ type: 'int', default: 0 })
  retries: number;

  @Column({ type: 'jsonb', nullable: true, name: 'retry_history' })
  retryHistory: any[];
}
