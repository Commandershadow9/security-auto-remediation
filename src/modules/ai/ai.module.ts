import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AIDecision } from '@/database/entities/ai-decision.entity';

// Services
import { PoeClientService } from './services/poe-client.service';
import { GPT4Service } from './services/gpt4.service';
import { ClaudeService } from './services/claude.service';
import { ConsensusService } from './services/consensus.service';

@Module({
  imports: [TypeOrmModule.forFeature([AIDecision])],
  providers: [PoeClientService, GPT4Service, ClaudeService, ConsensusService],
  exports: [PoeClientService, GPT4Service, ClaudeService, ConsensusService],
})
export class AIModule {}
