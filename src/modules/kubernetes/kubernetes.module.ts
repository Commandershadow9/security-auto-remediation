import { Module } from '@nestjs/common';
import { DeployerService } from './services/deployer.service';
import { HealthCheckerService } from './services/health-checker.service';
import { RollbackService } from './services/rollback.service';

@Module({
  providers: [DeployerService, HealthCheckerService, RollbackService],
  exports: [DeployerService, HealthCheckerService, RollbackService],
})
export class KubernetesModule {}
