"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = void 0;
const balance_entity_1 = require("../entities/balance.entity");
const balance_snapshot_entity_1 = require("../entities/balance-snapshot.entity");
const deposit_address_entity_1 = require("../entities/deposit-address.entity");
const deposit_entity_1 = require("../entities/deposit.entity");
const reconciliation_issue_entity_1 = require("../entities/reconciliation-issue.entity");
const reconciliation_run_entity_1 = require("../entities/reconciliation-run.entity");
const trade_request_entity_1 = require("../entities/trade-request.entity");
const transaction_entity_1 = require("../entities/transaction.entity");
const user_entity_1 = require("../entities/user.entity");
const withdrawal_request_entity_1 = require("../entities/withdrawal-request.entity");
exports.databaseConfig = {
    type: 'postgres',
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'crypto_exchange',
    entities: [
        user_entity_1.User,
        balance_entity_1.Balance,
        balance_snapshot_entity_1.BalanceSnapshot,
        transaction_entity_1.Transaction,
        deposit_address_entity_1.DepositAddress,
        deposit_entity_1.Deposit,
        withdrawal_request_entity_1.WithdrawalRequest,
        trade_request_entity_1.TradeRequest,
        reconciliation_run_entity_1.ReconciliationRun,
        reconciliation_issue_entity_1.ReconciliationIssue,
    ],
    synchronize: (process.env.DB_SYNCHRONIZE ?? 'true') === 'true',
    logging: (process.env.DB_LOGGING ?? 'false') === 'true',
};
//# sourceMappingURL=database.config.js.map