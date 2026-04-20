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
var TradingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradingService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const crypto_1 = require("crypto");
const bullmq_1 = require("bullmq");
const typeorm_2 = require("typeorm");
const binance_service_1 = require("../binance/binance.service");
const decimal_util_1 = require("../common/utils/decimal.util");
const backpressure_service_1 = require("../infra/backpressure.service");
const trade_request_entity_1 = require("../entities/trade-request.entity");
const transaction_entity_1 = require("../entities/transaction.entity");
const ledger_service_1 = require("../ledger/ledger.service");
const trading_processor_1 = require("./trading.processor");
let TradingService = TradingService_1 = class TradingService {
    constructor(dataSource, binanceService, ledgerService, backpressureService, tradeRequestRepository, tradesQueue) {
        this.dataSource = dataSource;
        this.binanceService = binanceService;
        this.ledgerService = ledgerService;
        this.backpressureService = backpressureService;
        this.tradeRequestRepository = tradeRequestRepository;
        this.tradesQueue = tradesQueue;
        this.logger = new common_1.Logger(TradingService_1.name);
        this.processingTimeoutMs = Number.parseInt(process.env.TRADE_EXECUTION_TIMEOUT_MS ?? '900000', 10);
    }
    async buy(userId, baseAsset, quoteAsset, quoteAmount, clientRequestId) {
        return this.convert(userId, quoteAsset, baseAsset, quoteAmount, clientRequestId);
    }
    async sell(userId, baseAsset, quoteAsset, baseAmount, clientRequestId) {
        return this.convert(userId, baseAsset, quoteAsset, baseAmount, clientRequestId);
    }
    async convert(userId, fromAsset, toAsset, fromAmount, clientRequestId) {
        if (fromAsset === toAsset) {
            throw new common_1.BadRequestException('Conversion assets must differ');
        }
        if ((0, decimal_util_1.compareDecimal)(fromAmount, '0') <= 0) {
            throw new common_1.BadRequestException('Trade amount must be greater than zero');
        }
        const effectiveClientRequestId = clientRequestId ?? (0, crypto_1.randomUUID)();
        const existing = await this.tradeRequestRepository.findOne({
            where: { userId, clientRequestId: effectiveClientRequestId },
        });
        if (existing) {
            return existing;
        }
        const route = await this.binanceService.buildTradeRoute(fromAsset, toAsset);
        const tradeRequest = await this.reserveTrade({
            userId,
            fromAsset,
            toAsset,
            fromAmount,
            clientRequestId: effectiveClientRequestId,
            route,
        });
        await this.backpressureService.ensureQueueCapacity('trade', this.tradesQueue);
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            await this.executeTradeRequest(tradeRequest.id);
        }
        else {
            await this.tradesQueue.add('process-trade', { tradeRequestId: tradeRequest.id }, {
                jobId: tradeRequest.id,
                attempts: Number.parseInt(process.env.TRADE_JOB_ATTEMPTS ?? '5', 10),
                backoff: {
                    type: 'exponential',
                    delay: Number.parseInt(process.env.TRADE_JOB_BACKOFF_MS ?? '3000', 10),
                },
                removeOnComplete: 1000,
                removeOnFail: 5000,
            });
        }
        return this.tradeRequestRepository.findOneOrFail({ where: { id: tradeRequest.id } });
    }
    async listForUser(userId) {
        return this.tradeRequestRepository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
        });
    }
    async executeTradeRequest(tradeRequestId) {
        const tradeRequest = await this.dataSource.transaction(async (manager) => {
            const locked = await manager.getRepository(trade_request_entity_1.TradeRequest).findOne({
                where: { id: tradeRequestId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!locked) {
                throw new common_1.NotFoundException(`Trade request ${tradeRequestId} not found`);
            }
            if (locked.status === trade_request_entity_1.TradeRequestStatus.FILLED ||
                locked.status === trade_request_entity_1.TradeRequestStatus.PARTIALLY_FILLED ||
                locked.status === trade_request_entity_1.TradeRequestStatus.RECONCILING) {
                return locked;
            }
            if (locked.status === trade_request_entity_1.TradeRequestStatus.EXECUTING &&
                locked.updatedAt.getTime() + this.processingTimeoutMs > Date.now()) {
                return locked;
            }
            locked.status = trade_request_entity_1.TradeRequestStatus.EXECUTING;
            return manager.getRepository(trade_request_entity_1.TradeRequest).save(locked);
        });
        if (tradeRequest.status !== trade_request_entity_1.TradeRequestStatus.EXECUTING) {
            return tradeRequest;
        }
        try {
            const execution = await this.executeRoute(tradeRequest);
            return this.settleTrade(tradeRequest.id, execution);
        }
        catch (error) {
            this.logger.error(`Trade ${tradeRequest.id} failed`, error instanceof Error ? error.stack : undefined);
            return this.handleTradeFailure(tradeRequest.id, error instanceof Error ? error.message : 'Trade failed');
        }
    }
    async reserveTrade(input) {
        return this.dataSource.transaction(async (manager) => {
            const reserveEntryGroupId = await this.ledgerService.postEntryGroup({
                operationId: `trade_reserve:${input.clientRequestId}`,
                type: transaction_entity_1.TransactionType.TRADE_RESERVE,
                referenceId: input.clientRequestId,
                metadata: {
                    fromAsset: input.fromAsset,
                    toAsset: input.toAsset,
                    route: input.route.type,
                },
                manager,
                entries: [
                    {
                        userId: input.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: input.fromAsset,
                        amount: input.fromAmount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                    },
                    {
                        userId: input.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: input.fromAsset,
                        amount: input.fromAmount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                ],
            });
            return manager.getRepository(trade_request_entity_1.TradeRequest).save(manager.getRepository(trade_request_entity_1.TradeRequest).create({
                userId: input.userId,
                clientRequestId: input.clientRequestId,
                fromAsset: input.fromAsset,
                toAsset: input.toAsset,
                requestedAmount: input.fromAmount,
                reservedAmount: input.fromAmount,
                route: input.route.type === 'BRIDGE_USDT' ? trade_request_entity_1.TradeRouteType.BRIDGE_USDT : trade_request_entity_1.TradeRouteType.DIRECT,
                primarySymbol: input.route.primarySymbol,
                secondarySymbol: input.route.type === 'BRIDGE_USDT' ? input.route.secondarySymbol : undefined,
                primaryClientOrderId: `trade_${(0, crypto_1.randomUUID)()}`,
                secondaryClientOrderId: input.route.type === 'BRIDGE_USDT' ? `trade_${(0, crypto_1.randomUUID)()}` : undefined,
                reserveEntryGroupId,
            }));
        });
    }
    async executeRoute(tradeRequest) {
        if (tradeRequest.route === trade_request_entity_1.TradeRouteType.DIRECT) {
            return this.executeDirectTrade(tradeRequest);
        }
        return this.executeBridgeTrade(tradeRequest);
    }
    async executeDirectTrade(tradeRequest) {
        const side = tradeRequest.primarySymbol.startsWith(tradeRequest.toAsset) ? 'BUY' : 'SELL';
        const primaryOrder = await this.placeOrRecoverOrder({
            symbol: tradeRequest.primarySymbol,
            side,
            clientOrderId: tradeRequest.primaryClientOrderId,
            quantity: side === 'SELL' ? tradeRequest.reservedAmount : undefined,
            quoteOrderQty: side === 'BUY' ? tradeRequest.reservedAmount : undefined,
        });
        return {
            spentAmount: primaryOrder.spentAmount,
            receivedAmount: primaryOrder.receivedAmount,
            primaryOrder,
            status: primaryOrder.status === 'FILLED'
                ? trade_request_entity_1.TradeRequestStatus.FILLED
                : trade_request_entity_1.TradeRequestStatus.PARTIALLY_FILLED,
            metadata: { primaryOrder: primaryOrder.raw },
        };
    }
    async executeBridgeTrade(tradeRequest) {
        const primaryOrder = await this.placeOrRecoverOrder({
            symbol: tradeRequest.primarySymbol,
            side: 'SELL',
            clientOrderId: tradeRequest.primaryClientOrderId,
            quantity: tradeRequest.reservedAmount,
        });
        try {
            const secondaryOrder = await this.placeOrRecoverOrder({
                symbol: tradeRequest.secondarySymbol,
                side: 'BUY',
                clientOrderId: tradeRequest.secondaryClientOrderId,
                quoteOrderQty: primaryOrder.receivedAmount,
            });
            return {
                spentAmount: primaryOrder.spentAmount,
                receivedAmount: secondaryOrder.receivedAmount,
                primaryOrder,
                secondaryOrder,
                status: primaryOrder.status === 'FILLED' && secondaryOrder.status === 'FILLED'
                    ? trade_request_entity_1.TradeRequestStatus.FILLED
                    : trade_request_entity_1.TradeRequestStatus.PARTIALLY_FILLED,
                metadata: {
                    primaryOrder: primaryOrder.raw,
                    secondaryOrder: secondaryOrder.raw,
                },
            };
        }
        catch (error) {
            await this.markTradeReconciling(tradeRequest.id, `Bridge second leg failed after first leg execution: ${error instanceof Error ? error.message : 'unknown_error'}`, {
                primaryOrder: primaryOrder.raw,
                bridgeQuoteAmount: primaryOrder.receivedAmount,
            });
            throw error;
        }
    }
    async placeOrRecoverOrder(params) {
        try {
            return await this.binanceService.placeMarketOrder(params);
        }
        catch (error) {
            const recovered = await this.binanceService.getOrderByClientOrderId(params.symbol, params.clientOrderId);
            if (recovered) {
                return recovered;
            }
            throw error;
        }
    }
    async settleTrade(tradeRequestId, execution) {
        return this.dataSource.transaction(async (manager) => {
            const tradeRequest = await manager.getRepository(trade_request_entity_1.TradeRequest).findOne({
                where: { id: tradeRequestId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!tradeRequest) {
                throw new common_1.NotFoundException(`Trade request ${tradeRequestId} not found`);
            }
            if (tradeRequest.status === trade_request_entity_1.TradeRequestStatus.FILLED ||
                tradeRequest.status === trade_request_entity_1.TradeRequestStatus.PARTIALLY_FILLED) {
                return tradeRequest;
            }
            if ((0, decimal_util_1.compareDecimal)(execution.spentAmount, tradeRequest.reservedAmount) > 0) {
                tradeRequest.status = trade_request_entity_1.TradeRequestStatus.RECONCILING;
                tradeRequest.failureReason = 'Executed amount exceeds reserved amount';
                tradeRequest.metadata = {
                    ...(tradeRequest.metadata ?? {}),
                    ...execution.metadata,
                };
                return manager.getRepository(trade_request_entity_1.TradeRequest).save(tradeRequest);
            }
            const settlementEntryGroupId = await this.ledgerService.postEntryGroup({
                operationId: `trade_settle:${tradeRequest.id}`,
                type: transaction_entity_1.TransactionType.TRADE_SETTLED,
                referenceId: tradeRequest.id,
                externalReference: execution.primaryOrder.orderId,
                metadata: execution.metadata,
                manager,
                entries: [
                    {
                        userId: tradeRequest.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: tradeRequest.fromAsset,
                        amount: execution.spentAmount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                    {
                        ownerType: transaction_entity_1.TransactionOwnerType.SYSTEM,
                        asset: tradeRequest.fromAsset,
                        amount: execution.spentAmount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.OFF_LEDGER,
                    },
                    {
                        ownerType: transaction_entity_1.TransactionOwnerType.SYSTEM,
                        asset: tradeRequest.toAsset,
                        amount: execution.receivedAmount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.OFF_LEDGER,
                    },
                    {
                        userId: tradeRequest.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: tradeRequest.toAsset,
                        amount: execution.receivedAmount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                    },
                ],
            });
            const unspentAmount = (0, decimal_util_1.addDecimal)(tradeRequest.reservedAmount, `-${execution.spentAmount}`);
            let releaseEntryGroupId = tradeRequest.releaseEntryGroupId;
            if ((0, decimal_util_1.compareDecimal)(unspentAmount, '0') > 0) {
                releaseEntryGroupId = await this.ledgerService.postEntryGroup({
                    operationId: `trade_release_partial:${tradeRequest.id}`,
                    type: transaction_entity_1.TransactionType.TRADE_RELEASE,
                    referenceId: tradeRequest.id,
                    metadata: { unspentAmount },
                    manager,
                    entries: [
                        {
                            userId: tradeRequest.userId,
                            ownerType: transaction_entity_1.TransactionOwnerType.USER,
                            asset: tradeRequest.fromAsset,
                            amount: unspentAmount,
                            direction: transaction_entity_1.LedgerDirection.DEBIT,
                            bucket: transaction_entity_1.TransactionBucket.LOCKED,
                        },
                        {
                            userId: tradeRequest.userId,
                            ownerType: transaction_entity_1.TransactionOwnerType.USER,
                            asset: tradeRequest.fromAsset,
                            amount: unspentAmount,
                            direction: transaction_entity_1.LedgerDirection.CREDIT,
                            bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                        },
                    ],
                });
            }
            tradeRequest.primaryOrderId = execution.primaryOrder.orderId;
            tradeRequest.secondaryOrderId = execution.secondaryOrder?.orderId;
            tradeRequest.executedSpentAmount = execution.spentAmount;
            tradeRequest.executedReceivedAmount = execution.receivedAmount;
            tradeRequest.settlementEntryGroupId = settlementEntryGroupId;
            tradeRequest.releaseEntryGroupId = releaseEntryGroupId;
            tradeRequest.status = execution.status;
            tradeRequest.failureReason = null;
            tradeRequest.metadata = {
                ...(tradeRequest.metadata ?? {}),
                ...execution.metadata,
            };
            return manager.getRepository(trade_request_entity_1.TradeRequest).save(tradeRequest);
        });
    }
    async handleTradeFailure(tradeRequestId, reason) {
        return this.dataSource.transaction(async (manager) => {
            const tradeRequest = await manager.getRepository(trade_request_entity_1.TradeRequest).findOne({
                where: { id: tradeRequestId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!tradeRequest) {
                throw new common_1.NotFoundException(`Trade request ${tradeRequestId} not found`);
            }
            if (tradeRequest.status === trade_request_entity_1.TradeRequestStatus.FILLED ||
                tradeRequest.status === trade_request_entity_1.TradeRequestStatus.PARTIALLY_FILLED ||
                tradeRequest.status === trade_request_entity_1.TradeRequestStatus.RECONCILING) {
                return tradeRequest;
            }
            const releaseEntryGroupId = await this.ledgerService.postEntryGroup({
                operationId: `trade_release_failure:${tradeRequest.id}`,
                type: transaction_entity_1.TransactionType.TRADE_RELEASE,
                referenceId: tradeRequest.id,
                metadata: { reason },
                manager,
                entries: [
                    {
                        userId: tradeRequest.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: tradeRequest.fromAsset,
                        amount: tradeRequest.reservedAmount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                    {
                        userId: tradeRequest.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: tradeRequest.fromAsset,
                        amount: tradeRequest.reservedAmount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                    },
                ],
            });
            tradeRequest.status = trade_request_entity_1.TradeRequestStatus.FAILED;
            tradeRequest.failureReason = reason;
            tradeRequest.releaseEntryGroupId = releaseEntryGroupId;
            return manager.getRepository(trade_request_entity_1.TradeRequest).save(tradeRequest);
        });
    }
    async markTradeReconciling(tradeRequestId, reason, metadata) {
        await this.dataSource.transaction(async (manager) => {
            const tradeRequest = await manager.getRepository(trade_request_entity_1.TradeRequest).findOne({
                where: { id: tradeRequestId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!tradeRequest) {
                return;
            }
            tradeRequest.status = trade_request_entity_1.TradeRequestStatus.RECONCILING;
            tradeRequest.failureReason = reason;
            tradeRequest.metadata = {
                ...(tradeRequest.metadata ?? {}),
                ...metadata,
            };
            await manager.getRepository(trade_request_entity_1.TradeRequest).save(tradeRequest);
        });
    }
};
exports.TradingService = TradingService;
exports.TradingService = TradingService = TradingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, typeorm_1.InjectRepository)(trade_request_entity_1.TradeRequest)),
    __param(5, (0, common_1.Inject)(trading_processor_1.TRADES_QUEUE)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        binance_service_1.BinanceService,
        ledger_service_1.LedgerService,
        backpressure_service_1.BackpressureService,
        typeorm_2.Repository,
        bullmq_1.Queue])
], TradingService);
//# sourceMappingURL=trading.service.js.map