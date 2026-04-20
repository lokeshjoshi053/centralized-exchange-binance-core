import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { AuthModule } from '../auth/auth.module';
import { BinanceModule } from '../binance/binance.module';
import { WithdrawalRequest } from '../entities/withdrawal-request.entity';
import { LedgerModule } from '../ledger/ledger.module';
import { UsersModule } from '../users/users.module';
import { WalletModule } from '../wallet/wallet.module';
import { WithdrawalsController } from './withdrawals.controller';
import { WITHDRAWALS_QUEUE, WithdrawalsProcessor } from './withdrawals.processor';
import { WithdrawalsService } from './withdrawals.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([WithdrawalRequest]),
    AuthModule,
    BinanceModule,
    LedgerModule,
    UsersModule,
    WalletModule,
  ],
  controllers: [WithdrawalsController],
  providers: [
    WithdrawalsService,
    WithdrawalsProcessor,
    {
      provide: WITHDRAWALS_QUEUE,
      useFactory: () =>
        new Queue('withdrawals', {
          connection: {
            host: process.env.REDIS_HOST ?? '127.0.0.1',
            port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
          },
        }),
    },
  ],
})
export class WithdrawalsModule {}
