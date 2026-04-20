"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const binance_module_1 = require("../binance/binance.module");
const balance_entity_1 = require("../entities/balance.entity");
const balance_snapshot_entity_1 = require("../entities/balance-snapshot.entity");
const reconciliation_issue_entity_1 = require("../entities/reconciliation-issue.entity");
const reconciliation_run_entity_1 = require("../entities/reconciliation-run.entity");
const trade_request_entity_1 = require("../entities/trade-request.entity");
const withdrawal_request_entity_1 = require("../entities/withdrawal-request.entity");
const trading_module_1 = require("../trading/trading.module");
const jobs_service_1 = require("./jobs.service");
let JobsModule = class JobsModule {
};
exports.JobsModule = JobsModule;
exports.JobsModule = JobsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                balance_entity_1.Balance,
                balance_snapshot_entity_1.BalanceSnapshot,
                trade_request_entity_1.TradeRequest,
                withdrawal_request_entity_1.WithdrawalRequest,
                reconciliation_run_entity_1.ReconciliationRun,
                reconciliation_issue_entity_1.ReconciliationIssue,
            ]),
            binance_module_1.BinanceModule,
            trading_module_1.TradingModule,
        ],
        providers: [jobs_service_1.JobsService],
        exports: [jobs_service_1.JobsService],
    })
], JobsModule);
//# sourceMappingURL=jobs.module.js.map