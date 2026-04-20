import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { MockAuthGuard } from '../auth/mock-auth.guard';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { WithdrawalsService } from './withdrawals.service';

@Controller('withdrawals')
@UseGuards(MockAuthGuard)
export class WithdrawalsController {
  constructor(private readonly withdrawalsService: WithdrawalsService) {}

  @Post()
  create(@CurrentUserId() userId: number, @Body() dto: CreateWithdrawalDto) {
    return this.withdrawalsService.requestWithdrawal({
      userId,
      asset: dto.asset as any,
      amount: dto.amount,
      address: dto.address,
      tag: dto.tag,
      otpCode: dto.otpCode,
      clientRequestId: dto.clientRequestId,
    });
  }

  @Get()
  list(@CurrentUserId() userId: number) {
    return this.withdrawalsService.listForUser(userId);
  }
}
