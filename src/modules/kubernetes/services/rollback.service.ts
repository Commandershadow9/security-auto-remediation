import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class RollbackService {
  private readonly logger = new Logger(RollbackService.name);

  async rollback(namespace: string, deploymentName: string): Promise<void> {
    this.logger.log(`Rolling back ${deploymentName} in ${namespace}`);
    // TODO: Implement rollback
  }
}
