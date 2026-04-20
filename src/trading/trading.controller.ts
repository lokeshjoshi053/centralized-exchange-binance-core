import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { MockAuthGuard } from '../auth/mock-auth.guard';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { BuyOrderDto } from './dto/buy-order.dto';
import { ConvertDto } from './dto/convert.dto';
import { SellOrderDto } from './dto/sell-order.dto';
import { TradingService } from './trading.service';

@Controller('trading')
@UseGuards(MockAuthGuard)
export class TradingController {
  constructor(private readonly tradingService: TradingService) {}

  @Post('buy')
  buy(@CurrentUserId() userId: number, @Body() dto: BuyOrderDto) {
    return this.tradingService.buy(
      userId,
      dto.baseAsset as any,
      dto.quoteAsset as any,
      dto.quoteAmount,
      dto.clientRequestId,
    );
  }

  @Post('sell')
  sell(@CurrentUserId() userId: number, @Body() dto: SellOrderDto) {
    return this.tradingService.sell(
      userId,
      dto.baseAsset as any,
      dto.quoteAsset as any,
      dto.baseAmount,
      dto.clientRequestId,
    );
  }

  @Post('convert')
  convert(@CurrentUserId() userId: number, @Body() dto: ConvertDto) {
    return this.tradingService.convert(
      userId,
      dto.fromAsset as any,
      dto.toAsset as any,
      dto.fromAmount,
      dto.clientRequestId,
    );
  }
}
