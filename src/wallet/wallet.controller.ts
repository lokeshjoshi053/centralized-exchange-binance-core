import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { MockAuthGuard } from '../auth/mock-auth.guard';
import { WalletService } from './wallet.service';

@Controller('wallet')
@UseGuards(MockAuthGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('balances')
  getBalances(@CurrentUserId() userId: number) {
    return this.walletService.getUserBalances(userId);
  }
}
