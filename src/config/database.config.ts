import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Balance } from '../entities/balance.entity';
import { BalanceSnapshot } from '../entities/balance-snapshot.entity';
import { DepositAddress } from '../entities/deposit-address.entity';
import { Deposit } from '../entities/deposit.entity';
import { ReconciliationIssue } from '../entities/reconciliation-issue.entity';
import { ReconciliationRun } from '../entities/reconciliation-run.entity';
import { TradeRequest } from '../entities/trade-request.entity';
import { Transaction } from '../entities/transaction.entity';
import { User } from '../entities/user.entity';
import { WithdrawalRequest } from '../entities/withdrawal-request.entity';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'crypto_exchange',
  entities: [
    User,
    Balance,
    BalanceSnapshot,
    Transaction,
    DepositAddress,
    Deposit,
    WithdrawalRequest,
    TradeRequest,
    ReconciliationRun,
    ReconciliationIssue,
  ],
  synchronize: (process.env.DB_SYNCHRONIZE ?? 'true') === 'true',
  logging: (process.env.DB_LOGGING ?? 'false') === 'true',
};
