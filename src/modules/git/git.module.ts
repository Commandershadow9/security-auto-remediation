import { Module } from '@nestjs/common';
import { GitAutomationService } from './services/git-automation.service';

@Module({
  providers: [GitAutomationService],
  exports: [GitAutomationService],
})
export class GitModule {}
