import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('ai_decisions')
@Index(['vulnerabilityId'])
@Index(['aiService'])
export class AIDecision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'vulnerability_id' })
  vulnerabilityId: string;

  @Column({ name: 'ai_service' })
  aiService: string; // 'gpt4' | 'claude'

  @CreateDateColumn({ name: 'analyzed_at' })
  analyzedAt: Date;

  @Column({ type: 'int', name: 'confidence_score' })
  confidenceScore: number; // 0-100

  @Column({ type: 'jsonb' })
  analysis: any; // Full AI response

  @Column({ type: 'text' })
  reasoning: string;

  @Column({ type: 'text', name: 'root_cause' })
  rootCause: string;

  @Column({ type: 'jsonb', name: 'fix_strategy' })
  fixStrategy: {
    type: string;
    steps: string[];
    filesAffected: string[];
    rollbackPlan: string[];
  };

  @Column({ type: 'jsonb', name: 'test_strategy' })
  testStrategy: {
    unitTests: string[];
    integrationTests: string[];
    securityTests: string[];
    performanceTests: string[];
  };

  @Column({ name: 'breaking_change_risk' })
  breakingChangeRisk: string; // 'low' | 'medium' | 'high'

  @Column({ type: 'text', name: 'estimated_impact' })
  estimatedImpact: string;

  @Column({ type: 'int', name: 'analysis_duration_ms' })
  analysisDurationMs: number;

  @Column({ type: 'boolean', default: false, name: 'used_in_remediation' })
  usedInRemediation: boolean;
}
