import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { BinanceModule } from './binance/binance.module';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { databaseConfig } from './config/database.config';
import { validateEnv } from './config/env.validation';
import { DepositsModule } from './deposits/deposits.module';
import { InfraModule } from './infra/infra.module';
import { JobsModule } from './jobs/jobs.module';
import { LedgerModule } from './ledger/ledger.module';
import { TradingModule } from './trading/trading.module';
import { UsersModule } from './users/users.module';
import { WalletModule } from './wallet/wallet.module';
import { WithdrawalsModule } from './withdrawals/withdrawals.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    InfraModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot(databaseConfig),
    AuthModule,
    UsersModule,
    WalletModule,
    LedgerModule,
    BinanceModule,
    DepositsModule,
    TradingModule,
    WithdrawalsModule,
    JobsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule {}
