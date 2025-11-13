import { Injectable, Logger } from '@nestjs/common';
import { AIAnalysis } from '../interfaces/ai-analysis.interface';
import { NormalizedVulnerability } from '@/modules/scanner/interfaces/vulnerability.interface';
import { PoeClientService } from './poe-client.service';

@Injectable()
export class GPT4Service {
  private readonly logger = new Logger(GPT4Service.name);

  constructor(private readonly poeClient: PoeClientService) {}

  async analyzeVulnerability(vulnerability: NormalizedVulnerability): Promise<AIAnalysis> {
    const prompt = this.buildAnalysisPrompt(vulnerability);

    this.logger.log(`Analyzing vulnerability ${vulnerability.id} with GPT-4`);

    const startTime = Date.now();
    const response = await this.poeClient.sendMessage('GPT-4-Turbo', prompt);
    const duration = Date.now() - startTime;

    this.logger.log(`GPT-4 analysis completed in ${duration}ms`);

    return this.parseResponse(response, vulnerability.id);
  }

  private buildAnalysisPrompt(v: NormalizedVulnerability): string {
    return `You are a security expert. Analyze this vulnerability and provide a detailed remediation plan.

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

**Important:**
- Only recommend fixes you are >80% confident about
- Consider breaking changes carefully
- Provide rollback plan for every fix
- Suggest comprehensive tests`;
  }

  private parseResponse(response: string, vulnerabilityId: string): AIAnalysis {
    try {
      // Extract JSON from markdown code blocks
      const jsonMatch = response.match(/```json\n([\s\S]+?)\n```/);
      if (!jsonMatch) {
        throw new Error('GPT-4 response not in expected format');
      }

      const analysis = JSON.parse(jsonMatch[1]);

      // Validate confidence score
      if (analysis.confidenceScore < 0 || analysis.confidenceScore > 100) {
        throw new Error('Invalid confidence score');
      }

      return {
        vulnerabilityId,
        ...analysis,
      } as AIAnalysis;
    } catch (error) {
      this.logger.error(`Failed to parse GPT-4 response: ${error.message}`);
      throw error;
    }
  }
}
