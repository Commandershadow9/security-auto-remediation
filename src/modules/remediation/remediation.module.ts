import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Remediation } from '@/database/entities/remediation.entity';
import { Vulnerability } from '@/database/entities/vulnerability.entity';
import { ScannerModule } from '../scanner/scanner.module';
import { AIModule } from '../ai/ai.module';
import { FixGeneratorModule } from '../fix-generator/fix-generator.module';
import { GitModule } from '../git/git.module';
import { KubernetesModule } from '../kubernetes/kubernetes.module';
import { DiscordModule } from '../discord/discord.module';
import { RemediationPipelineService } from './services/pipeline.service';
import { RemediationProcessor } from './jobs/remediation.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([Remediation, Vulnerability]),
    BullModule.registerQueue({
      name: 'remediation',
    }),
    ScannerModule,
    AIModule,
    FixGeneratorModule,
    GitModule,
    KubernetesModule,
    DiscordModule,
  ],
  providers: [RemediationPipelineService, RemediationProcessor],
  exports: [RemediationPipelineService],
})
export class RemediationModule {}
