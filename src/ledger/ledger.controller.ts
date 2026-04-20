import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { MockAuthGuard } from '../auth/mock-auth.guard';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { isSupportedAsset } from '../common/constants/assets';
import { LedgerService } from './ledger.service';

@Controller('ledger')
@UseGuards(MockAuthGuard)
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get('transactions')
  getTransactions(@CurrentUserId() userId: number, @Query('asset') asset?: string) {
    return this.ledgerService.getTransactions(
      userId,
      asset && isSupportedAsset(asset) ? asset : undefined,
    );
  }
}
