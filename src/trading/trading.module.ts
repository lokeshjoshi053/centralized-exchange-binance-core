import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { BinanceModule } from '../binance/binance.module';
import { TradeRequest } from '../entities/trade-request.entity';
import { LedgerModule } from '../ledger/ledger.module';
import { TradingController } from './trading.controller';
import { TRADES_QUEUE, TradingProcessor } from './trading.processor';
import { TradingService } from './trading.service';

@Module({
  imports: [TypeOrmModule.forFeature([TradeRequest]), BinanceModule, LedgerModule],
  controllers: [TradingController],
  providers: [
    TradingService,
    TradingProcessor,
    {
      provide: TRADES_QUEUE,
      useFactory: () =>
        new Queue('trades', {
          connection: {
            host: process.env.REDIS_HOST ?? '127.0.0.1',
            port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
          },
        }),
    },
  ],
  exports: [TradingService],
})
export class TradingModule {}
