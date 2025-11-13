#!/usr/bin/env ts-node

import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { RemediationPipelineService } from '../src/modules/remediation/services/pipeline.service';

async function main() {
  console.log('🤖 Security Auto-Remediation - Full Scan & Remediate');
  console.log('=====================================================\n');

  // Check for dry-run flag
  const isDryRun = process.argv.includes('--dry-run');

  if (isDryRun) {
    console.log('ℹ️  Running in DRY-RUN mode (analysis only, no fixes applied)\n');
  }

  try {
    // Bootstrap NestJS application
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error', 'warn', 'log'],
    });

    // Get remediation service
    const remediationService = app.get(RemediationPipelineService);

    // Trigger full remediation
    console.log('Starting full remediation pipeline...\n');

    const jobId = await remediationService.triggerFullRemediation();

    console.log(`✅ Remediation job triggered: ${jobId}`);
    console.log('\nMonitor progress:');
    console.log(`  - Check logs: docker-compose logs -f app`);
    console.log(`  - Check status: curl http://localhost:3002/api/remediation/status/${jobId}`);
    console.log(`  - Discord: Check #auto-remediation channel`);
    console.log('');

    // Poll job status
    console.log('Polling job status...\n');

    let isComplete = false;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes (5s intervals)

    while (!isComplete && attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5s

      const status = await remediationService.getJobStatus(jobId);

      console.log(`[${new Date().toISOString()}] Status: ${status.status} | Progress: ${status.progress || 0}%`);

      if (status.status === 'completed' || status.status === 'failed') {
        isComplete = true;

        if (status.status === 'completed') {
          console.log('\n✅ Remediation completed successfully!');
        } else {
          console.log('\n❌ Remediation failed');
        }
      }

      attempts++;
    }

    if (!isComplete) {
      console.log('\n⏱️  Job still running. Check logs for progress.');
    }

    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

main();
