import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BinanceModule } from '../binance/binance.module';
import { Balance } from '../entities/balance.entity';
import { BalanceSnapshot } from '../entities/balance-snapshot.entity';
import { ReconciliationIssue } from '../entities/reconciliation-issue.entity';
import { ReconciliationRun } from '../entities/reconciliation-run.entity';
import { TradeRequest } from '../entities/trade-request.entity';
import { WithdrawalRequest } from '../entities/withdrawal-request.entity';
import { TradingModule } from '../trading/trading.module';
import { JobsService } from './jobs.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Balance,
      BalanceSnapshot,
      TradeRequest,
      WithdrawalRequest,
      ReconciliationRun,
      ReconciliationIssue,
    ]),
    BinanceModule,
    TradingModule,
  ],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
