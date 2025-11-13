import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AIDecision } from '@/database/entities/ai-decision.entity';
import * as crypto from 'crypto';

/**
 * AI Cache Service - Reduces API costs by caching AI decisions
 * Same CVE + same package version = cached response
 */
@Injectable()
export class AICacheService {
  private readonly logger = new Logger(AICacheService.name);
  private readonly CACHE_TTL_DAYS = 7; // Cache expires after 7 days

  constructor(
    @InjectRepository(AIDecision)
    private readonly aiDecisionRepository: Repository<AIDecision>,
  ) {}

  /**
   * Generate cache key from vulnerability data
   */
  private generateCacheKey(data: {
    cveIds?: string[];
    packageName?: string;
    currentVersion?: string;
    severity?: string;
  }): string {
    const key = [
      data.cveIds?.sort().join(',') || '',
      data.packageName || '',
      data.currentVersion || '',
      data.severity || '',
    ].join('|');

    return crypto.createHash('sha256').update(key).digest('hex');
  }

  /**
   * Check if we have a cached decision for this vulnerability
   */
  async getCachedDecision(
    vulnerabilityId: string,
    aiService: 'gpt4' | 'claude',
    cacheKey: string,
  ): Promise<AIDecision | null> {
    const cacheExpiry = new Date();
    cacheExpiry.setDate(cacheExpiry.getDate() - this.CACHE_TTL_DAYS);

    try {
      // Find recent decision for same vulnerability pattern
      const cached = await this.aiDecisionRepository.findOne({
        where: {
          aiService,
          vulnerabilityId: cacheKey, // Using cacheKey as pattern match
        },
        order: { analyzedAt: 'DESC' },
      });

      if (!cached) {
        return null;
      }

      // Check if cache is still valid
      if (cached.analyzedAt < cacheExpiry) {
        this.logger.debug(`Cache expired for ${cacheKey}`);
        return null;
      }

      this.logger.log(
        `Cache HIT for ${aiService} on ${vulnerabilityId} (saved API call!)`,
      );

      return cached;
    } catch (error) {
      this.logger.error(`Cache lookup failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Save AI decision to cache
   */
  async cacheDecision(
    vulnerabilityId: string,
    aiService: 'gpt4' | 'claude',
    analysis: any,
    duration: number,
  ): Promise<void> {
    try {
      const decision = this.aiDecisionRepository.create({
        vulnerabilityId,
        aiService,
        analyzedAt: new Date(),
        confidenceScore: analysis.confidenceScore,
        analysis: analysis,
        reasoning: analysis.reasoning,
        rootCause: analysis.rootCause,
        fixStrategy: analysis.fixStrategy,
        testStrategy: analysis.testStrategy,
        breakingChangeRisk: analysis.breakingChangeRisk,
        estimatedImpact: analysis.estimatedImpact,
        analysisDurationMs: duration,
        usedInRemediation: true,
      });

      await this.aiDecisionRepository.save(decision);
      this.logger.debug(`Cached ${aiService} decision for ${vulnerabilityId}`);
    } catch (error) {
      this.logger.error(`Failed to cache decision: ${error.message}`);
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStatistics(): Promise<{
    totalCached: number;
    cacheHitRate: number;
    bySeverity: Record<string, number>;
    averageConfidence: number;
    costSavingsEstimate: number;
  }> {
    const allDecisions = await this.aiDecisionRepository.find();

    const cacheExpiry = new Date();
    cacheExpiry.setDate(cacheExpiry.getDate() - this.CACHE_TTL_DAYS);

    const validCache = allDecisions.filter((d) => d.analyzedAt >= cacheExpiry);

    // Estimate cost savings
    // Assumption: Each AI call costs ~$0.01 (GPT-4) or ~$0.015 (Claude)
    const costPerCall = 0.0125; // Average
    const cacheHits = validCache.filter((d) => d.usedInRemediation).length;
    const costSavings = cacheHits * costPerCall;

    return {
      totalCached: validCache.length,
      cacheHitRate: cacheHits / (allDecisions.length || 1),
      bySeverity: {}, // TODO: Implement
      averageConfidence:
        validCache.reduce((sum, d) => sum + d.confidenceScore, 0) /
        (validCache.length || 1),
      costSavingsEstimate: costSavings,
    };
  }

  /**
   * Clear old cache entries
   */
  async cleanupOldCache(): Promise<number> {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() - this.CACHE_TTL_DAYS);

    const oldDecisions = await this.aiDecisionRepository
      .createQueryBuilder('decision')
      .where('decision.analyzedAt < :expiry', { expiry })
      .getMany();

    if (oldDecisions.length > 0) {
      await this.aiDecisionRepository.remove(oldDecisions);
      this.logger.log(`Cleaned up ${oldDecisions.length} old cache entries`);
    }

    return oldDecisions.length;
  }
}
