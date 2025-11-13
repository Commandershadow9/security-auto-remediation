import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * PoeClientService - Wrapper for poe-api integration
 * Provides cost-free access to ChatGPT Plus and Claude Pro via poe.com
 */
@Injectable()
export class PoeClientService implements OnModuleInit {
  private readonly logger = new Logger(PoeClientService.name);
  private readonly poeCookie: string;
  private client: any; // poe-api client

  constructor(private readonly configService: ConfigService) {
    this.poeCookie = this.configService.get<string>('ai.poe.cookie', '');
  }

  async onModuleInit() {
    if (!this.poeCookie) {
      this.logger.warn(
        'POE_COOKIE not configured. AI services will not work. See AI_INTEGRATION.md',
      );
      return;
    }

    try {
      // Dynamically import poe-api
      const Poe = await import('poe-api');
      this.client = new Poe.Client({
        cookie: this.poeCookie,
      });

      this.logger.log('poe-api client initialized successfully');
    } catch (error) {
      this.logger.error(`Failed to initialize poe-api client: ${error.message}`);
      this.logger.error('Install poe-api: npm install poe-api');
    }
  }

  /**
   * Send message to specified AI bot
   */
  async sendMessage(
    bot: 'GPT-4-Turbo' | 'Claude-3-Opus' | 'Claude-3-Sonnet',
    message: string,
  ): Promise<string> {
    if (!this.client) {
      throw new Error('poe-api client not initialized. Check POE_COOKIE configuration.');
    }

    try {
      let response = '';

      // poe-api uses async generator
      for await (const chunk of this.client.sendMessage({
        bot,
        message,
      })) {
        response += chunk.text || '';
      }

      return response;
    } catch (error) {
      this.logger.error(`Failed to send message to ${bot}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Send batch messages (sequentially to avoid rate limits)
   */
  async sendBatch(bot: string, messages: string[]): Promise<string[]> {
    const results: string[] = [];

    for (const message of messages) {
      const response = await this.sendMessage(bot as any, message);
      results.push(response);

      // Rate limiting: wait 2s between messages
      if (messages.indexOf(message) < messages.length - 1) {
        await this.sleep(2000);
      }
    }

    return results;
  }

  /**
   * Check if poe-api is configured and working
   */
  async healthCheck(): Promise<{
    configured: boolean;
    working: boolean;
    error?: string;
  }> {
    if (!this.poeCookie) {
      return {
        configured: false,
        working: false,
        error: 'POE_COOKIE not configured',
      };
    }

    if (!this.client) {
      return {
        configured: true,
        working: false,
        error: 'poe-api client not initialized',
      };
    }

    try {
      // Test with simple ping
      const response = await this.sendMessage('GPT-4-Turbo', 'ping');

      return {
        configured: true,
        working: true,
      };
    } catch (error) {
      return {
        configured: true,
        working: false,
        error: error.message,
      };
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
