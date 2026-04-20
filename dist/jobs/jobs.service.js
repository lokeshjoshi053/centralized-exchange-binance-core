"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var JobsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobsService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const typeorm_1 = require("@nestjs/typeorm");
const crypto_1 = require("crypto");
const typeorm_2 = require("typeorm");
const binance_service_1 = require("../binance/binance.service");
const assets_1 = require("../common/constants/assets");
const decimal_util_1 = require("../common/utils/decimal.util");
const balance_entity_1 = require("../entities/balance.entity");
const balance_snapshot_entity_1 = require("../entities/balance-snapshot.entity");
const reconciliation_issue_entity_1 = require("../entities/reconciliation-issue.entity");
const reconciliation_run_entity_1 = require("../entities/reconciliation-run.entity");
const trade_request_entity_1 = require("../entities/trade-request.entity");
const withdrawal_request_entity_1 = require("../entities/withdrawal-request.entity");
const trading_service_1 = require("../trading/trading.service");
const metrics_service_1 = require("../infra/metrics.service");
let JobsService = JobsService_1 = class JobsService {
    constructor(binanceService, tradingService, metricsService, balancesRepository, balanceSnapshotRepository, tradeRequestRepository, withdrawalRequestRepository, reconciliationRunRepository, reconciliationIssueRepository) {
        this.binanceService = binanceService;
        this.tradingService = tradingService;
        this.metricsService = metricsService;
        this.balancesRepository = balancesRepository;
        this.balanceSnapshotRepository = balanceSnapshotRepository;
        this.tradeRequestRepository = tradeRequestRepository;
        this.withdrawalRequestRepository = withdrawalRequestRepository;
        this.reconciliationRunRepository = reconciliationRunRepository;
        this.reconciliationIssueRepository = reconciliationIssueRepository;
        this.logger = new common_1.Logger(JobsService_1.name);
    }
    async reconcileBalances() {
        const run = await this.reconciliationRunRepository.save(this.reconciliationRunRepository.create({
            id: (0, crypto_1.randomUUID)(),
            type: 'balances',
            status: reconciliation_run_entity_1.ReconciliationRunStatus.RUNNING,
            startedAt: new Date(),
        }));
        const exchangeBalances = await this.binanceService.getSpotBalances();
        const openOrders = await this.binanceService.getOpenOrders();
        const internalRaw = await this.balancesRepository.find();
        const pendingTrades = await this.tradeRequestRepository.find({
            where: [
                { status: trade_request_entity_1.TradeRequestStatus.RESERVED },
                { status: trade_request_entity_1.TradeRequestStatus.EXECUTING },
                { status: trade_request_entity_1.TradeRequestStatus.RECONCILING },
            ],
        });
        const pendingWithdrawals = await this.withdrawalRequestRepository.find({
            where: [
                { status: withdrawal_request_entity_1.WithdrawalStatus.PENDING },
                { status: withdrawal_request_entity_1.WithdrawalStatus.PROCESSING },
            ],
        });
        const internalBalances = internalRaw.reduce((accumulator, balance) => {
            accumulator[balance.asset] = (0, decimal_util_1.addDecimal)(accumulator[balance.asset] ?? '0', (0, decimal_util_1.addDecimal)(balance.available, balance.locked));
            return accumulator;
        }, {});
        const mismatches = assets_1.SUPPORTED_ASSETS.flatMap((asset) => {
            const exchange = exchangeBalances[asset] ?? '0';
            const internal = internalBalances[asset] ?? '0';
            if ((0, decimal_util_1.compareDecimal)(exchange, internal) !== 0) {
                return [{ asset, exchange, internal }];
            }
            return [];
        });
        if (mismatches.length > 0) {
            await Promise.all(mismatches.map((mismatch) => this.reconciliationIssueRepository.save(this.reconciliationIssueRepository.create({
                issueType: 'balance_mismatch',
                entityType: 'asset',
                entityId: mismatch.asset,
                severity: 'high',
                status: 'open',
                details: mismatch,
            }))));
            run.status = reconciliation_run_entity_1.ReconciliationRunStatus.FAILED;
            run.finishedAt = new Date();
            run.metadata = { mismatches, openOrders: openOrders.length };
            await this.reconciliationRunRepository.save(run);
            this.logger.error(`Reconciliation mismatch detected: ${JSON.stringify(mismatches)}`);
            this.metricsService.record('reconciliation_mismatches', mismatches.length);
            return {
                ok: false,
                mismatches,
                pendingTrades: pendingTrades.length,
                pendingWithdrawals: pendingWithdrawals.length,
                openOrders: openOrders.length,
            };
        }
        run.status = reconciliation_run_entity_1.ReconciliationRunStatus.SUCCESS;
        run.finishedAt = new Date();
        run.metadata = { openOrders: openOrders.length };
        await this.reconciliationRunRepository.save(run);
        this.logger.log('Reconciliation passed');
        return {
            ok: true,
            mismatches: [],
            pendingTrades: pendingTrades.length,
            pendingWithdrawals: pendingWithdrawals.length,
            openOrders: openOrders.length,
        };
    }
    async snapshotBalances() {
        const balances = await this.balancesRepository.find();
        for (const balance of balances) {
            await this.balanceSnapshotRepository.upsert({
                userId: balance.userId,
                asset: balance.asset,
                available: balance.available,
                locked: balance.locked,
                lastTransactionCreatedAt: balance.updatedAt,
            }, ['userId', 'asset', 'lastTransactionCreatedAt']);
        }
    }
    async recoverTrades() {
        const stuckTrades = await this.tradeRequestRepository.find({
            where: [
                { status: trade_request_entity_1.TradeRequestStatus.EXECUTING },
                { status: trade_request_entity_1.TradeRequestStatus.RECONCILING },
            ],
            order: { updatedAt: 'ASC' },
            take: 50,
        });
        for (const trade of stuckTrades) {
            await this.tradingService.executeTradeRequest(trade.id);
        }
    }
};
exports.JobsService = JobsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_5_MINUTES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], JobsService.prototype, "reconcileBalances", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_10_MINUTES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], JobsService.prototype, "snapshotBalances", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], JobsService.prototype, "recoverTrades", null);
exports.JobsService = JobsService = JobsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, typeorm_1.InjectRepository)(balance_entity_1.Balance)),
    __param(4, (0, typeorm_1.InjectRepository)(balance_snapshot_entity_1.BalanceSnapshot)),
    __param(5, (0, typeorm_1.InjectRepository)(trade_request_entity_1.TradeRequest)),
    __param(6, (0, typeorm_1.InjectRepository)(withdrawal_request_entity_1.WithdrawalRequest)),
    __param(7, (0, typeorm_1.InjectRepository)(reconciliation_run_entity_1.ReconciliationRun)),
    __param(8, (0, typeorm_1.InjectRepository)(reconciliation_issue_entity_1.ReconciliationIssue)),
    __metadata("design:paramtypes", [binance_service_1.BinanceService,
        trading_service_1.TradingService,
        metrics_service_1.MetricsService,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], JobsService);
//# sourceMappingURL=jobs.service.js.map