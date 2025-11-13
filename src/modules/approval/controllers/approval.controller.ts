import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApprovalService } from '../services/approval.service';

@Controller('api/approval')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get()
  async getPendingApprovals() {
    return this.approvalService.getPendingApprovals();
  }

  @Get('statistics')
  async getStatistics() {
    return this.approvalService.getStatistics();
  }

  @Post(':id/approve')
  async approve(
    @Param('id') id: string,
    @Body('userId') userId: string,
    @Body('comment') comment?: string,
  ) {
    return this.approvalService.approve(id, userId, comment);
  }

  @Post(':id/reject')
  async reject(
    @Param('id') id: string,
    @Body('userId') userId: string,
    @Body('reason') reason: string,
  ) {
    return this.approvalService.reject(id, userId, reason);
  }
}
