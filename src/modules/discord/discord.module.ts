import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ShadowOpsRPCService } from './services/shadowops-rpc.service';

@Module({
  imports: [HttpModule],
  providers: [ShadowOpsRPCService],
  exports: [ShadowOpsRPCService],
})
export class DiscordModule {}
