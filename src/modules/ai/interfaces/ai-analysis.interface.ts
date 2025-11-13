export interface AIAnalysis {
  vulnerabilityId: string;
  confidenceScore: number; // 0-100
  rootCause: string;
  fixStrategy: FixStrategy;
  testStrategy: TestStrategy;
  breakingChangeRisk: 'low' | 'medium' | 'high';
  estimatedImpact: string;
  reasoning: string;
}

export interface FixStrategy {
  type: 'version_update' | 'code_change' | 'config_change' | 'architecture_change';
  steps: string[];
  filesAffected: string[];
  rollbackPlan: string[];
}

export interface TestStrategy {
  unitTests: string[];
  integrationTests: string[];
  securityTests: string[];
  performanceTests: string[];
}

export interface ConsensusResult {
  hasConsensus: boolean;
  combinedConfidence: number;
  agreedStrategy: FixStrategy | null;
  disagreements: string[];
  recommendation: 'proceed' | 'manual_review' | 'abort';
}
