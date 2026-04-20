import { BadRequestException, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { InternalAdminGuard } from '../auth/internal-admin.guard';
import { MockAuthGuard } from '../auth/mock-auth.guard';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { isSupportedAsset } from '../common/constants/assets';
import { DepositsService } from './deposits.service';

@Controller('deposits')
export class DepositsController {
  constructor(private readonly depositsService: DepositsService) {}

  @Post('addresses/:asset')
  @UseGuards(MockAuthGuard)
  async createDepositAddress(@CurrentUserId() userId: number, @Param('asset') asset: string) {
    if (!isSupportedAsset(asset)) {
      throw new BadRequestException(`Unsupported asset ${asset}`);
    }

    return this.depositsService.getOrCreateAddress(userId, asset);
  }

  @Get('sync')
  @UseGuards(InternalAdminGuard)
  sync() {
    return this.depositsService.syncDeposits();
  }
}
