import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIAnalysis, ConsensusResult } from '../interfaces/ai-analysis.interface';

@Injectable()
export class ConsensusService {
  private readonly logger = new Logger(ConsensusService.name);
  private readonly minConfidence: number;

  constructor(private readonly configService: ConfigService) {
    this.minConfidence = this.configService.get<number>('ai.minConfidence', 80);
  }

  validate(gpt4Analysis: AIAnalysis, claudeAnalysis: AIAnalysis): ConsensusResult {
    const disagreements: string[] = [];

    // 1. Check minimum confidence threshold
    if (
      gpt4Analysis.confidenceScore < this.minConfidence ||
      claudeAnalysis.confidenceScore < this.minConfidence
    ) {
      disagreements.push(
        `At least one AI has confidence <${this.minConfidence}% (GPT-4: ${gpt4Analysis.confidenceScore}%, Claude: ${claudeAnalysis.confidenceScore}%)`,
      );
      return {
        hasConsensus: false,
        combinedConfidence: Math.min(gpt4Analysis.confidenceScore, claudeAnalysis.confidenceScore),
        agreedStrategy: null,
        disagreements,
        recommendation: 'manual_review',
      };
    }

    // 2. Check strategy type agreement
    if (gpt4Analysis.fixStrategy.type !== claudeAnalysis.fixStrategy.type) {
      disagreements.push(
        `Strategy type mismatch: GPT-4=${gpt4Analysis.fixStrategy.type}, Claude=${claudeAnalysis.fixStrategy.type}`,
      );
    }

    // 3. Check files affected agreement
    const gpt4Files = new Set(gpt4Analysis.fixStrategy.filesAffected);
    const claudeFiles = new Set(claudeAnalysis.fixStrategy.filesAffected);
    const filesMatch = this.setsEqual(gpt4Files, claudeFiles);

    if (!filesMatch) {
      disagreements.push('Different files identified for modification');
    }

    // 4. Check breaking change risk agreement
    if (gpt4Analysis.breakingChangeRisk !== claudeAnalysis.breakingChangeRisk) {
      // Allow minor deviation (low vs medium)
      const riskLevels = { low: 1, medium: 2, high: 3 };
      const riskDiff = Math.abs(
        riskLevels[gpt4Analysis.breakingChangeRisk] -
          riskLevels[claudeAnalysis.breakingChangeRisk],
      );

      if (riskDiff > 1) {
        disagreements.push(
          `Breaking change risk disagreement: GPT-4=${gpt4Analysis.breakingChangeRisk}, Claude=${claudeAnalysis.breakingChangeRisk}`,
        );
      }
    }

    // 5. Check if either AI flagged high risk
    if (
      gpt4Analysis.breakingChangeRisk === 'high' ||
      claudeAnalysis.breakingChangeRisk === 'high'
    ) {
      disagreements.push('High breaking change risk detected');
      return {
        hasConsensus: false,
        combinedConfidence:
          (gpt4Analysis.confidenceScore + claudeAnalysis.confidenceScore) / 2,
        agreedStrategy: null,
        disagreements,
        recommendation: 'manual_review',
      };
    }

    // Decision
    const hasConsensus = disagreements.length === 0;
    const combinedConfidence =
      (gpt4Analysis.confidenceScore + claudeAnalysis.confidenceScore) / 2;

    if (hasConsensus && combinedConfidence >= 85) {
      this.logger.log(`Consensus reached with ${combinedConfidence}% confidence`);
      return {
        hasConsensus: true,
        combinedConfidence,
        agreedStrategy: gpt4Analysis.fixStrategy,
        disagreements: [],
        recommendation: 'proceed',
      };
    }

    if (disagreements.length <= 1 && combinedConfidence >= 80) {
      this.logger.warn(`Minor disagreement but high confidence (${combinedConfidence}%)`);
      return {
        hasConsensus: false,
        combinedConfidence,
        agreedStrategy: gpt4Analysis.fixStrategy,
        disagreements,
        recommendation: 'proceed', // Minor disagreement, but high confidence
      };
    }

    this.logger.warn(`No consensus: ${disagreements.length} disagreements`);
    return {
      hasConsensus: false,
      combinedConfidence,
      agreedStrategy: null,
      disagreements,
      recommendation: 'manual_review',
    };
  }

  private setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
    if (a.size !== b.size) return false;
    for (const item of a) {
      if (!b.has(item)) return false;
    }
    return true;
  }
}
