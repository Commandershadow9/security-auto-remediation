import { Injectable, Logger } from '@nestjs/common';
import { AIAnalysis } from '../interfaces/ai-analysis.interface';
import { NormalizedVulnerability } from '@/modules/scanner/interfaces/vulnerability.interface';
import { PoeClientService } from './poe-client.service';

@Injectable()
export class ClaudeService {
  private readonly logger = new Logger(ClaudeService.name);

  constructor(private readonly poeClient: PoeClientService) {}

  async analyzeVulnerability(vulnerability: NormalizedVulnerability): Promise<AIAnalysis> {
    const prompt = this.buildAnalysisPrompt(vulnerability);

    this.logger.log(`Analyzing vulnerability ${vulnerability.id} with Claude-3.5-Sonnet`);

    const startTime = Date.now();
    const response = await this.poeClient.sendMessage('Claude-3.5-Sonnet', prompt);
    const duration = Date.now() - startTime;

    this.logger.log(`Claude-3.5-Sonnet analysis completed in ${duration}ms`);

    return this.parseResponse(response, vulnerability.id);
  }

  private buildAnalysisPrompt(v: NormalizedVulnerability): string {
    return `You are an expert security engineer. Independently analyze this vulnerability and provide remediation recommendations.

**Vulnerability Details:**
- ID: ${v.id}
- Type: ${v.type}
- Severity: ${v.severity}
- Affected Component: ${v.affectedComponent}
- Current Value: ${v.currentValue}
- Recommended Value: ${v.recommendedValue || 'Unknown'}
- CVE IDs: ${v.cveIds?.join(', ') || 'N/A'}
- Description: ${v.description}

**Required Response Format (JSON):**
\`\`\`json
{
  "confidenceScore": 85,
  "rootCause": "...",
  "fixStrategy": {
    "type": "version_update",
    "steps": ["Step 1", "Step 2"],
    "filesAffected": ["Dockerfile", "package.json"],
    "rollbackPlan": ["Rollback step 1", "Rollback step 2"]
  },
  "testStrategy": {
    "unitTests": ["Test 1", "Test 2"],
    "integrationTests": ["Integration test 1"],
    "securityTests": ["Re-scan with Trivy"],
    "performanceTests": ["Load test API"]
  },
  "breakingChangeRisk": "low",
  "estimatedImpact": "...",
  "reasoning": "..."
}
\`\`\`

**Critical Requirements:**
- Analyze independently (don't assume other analysis)
- Only recommend if confidence >80%
- Always include rollback strategy
- Consider production impact
- Provide comprehensive test coverage`;
  }

  private parseResponse(response: string, vulnerabilityId: string): AIAnalysis {
    try {
      const jsonMatch = response.match(/```json\n([\s\S]+?)\n```/);
      if (!jsonMatch) {
        throw new Error('Claude response not in expected format');
      }

      const analysis = JSON.parse(jsonMatch[1]);

      return {
        vulnerabilityId,
        ...analysis,
      } as AIAnalysis;
    } catch (error) {
      this.logger.error(`Failed to parse Claude response: ${error.message}`);
      throw error;
    }
  }
}
