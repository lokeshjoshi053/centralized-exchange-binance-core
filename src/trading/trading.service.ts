import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Queue } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { BinanceService, NormalizedOrderResult, TradeRoutePlan } from '../binance/binance.service';
import { SupportedAsset } from '../common/constants/assets';
import { addDecimal, compareDecimal } from '../common/utils/decimal.util';
import { BackpressureService } from '../infra/backpressure.service';
import { TradeRequest, TradeRequestStatus, TradeRouteType } from '../entities/trade-request.entity';
import {
  LedgerDirection,
  TransactionBucket,
  TransactionOwnerType,
  TransactionType,
} from '../entities/transaction.entity';
import { LedgerService } from '../ledger/ledger.service';
import { TRADES_QUEUE } from './trading.processor';

@Injectable()
export class TradingService {
  private readonly logger = new Logger(TradingService.name);
  private readonly processingTimeoutMs = Number.parseInt(
    process.env.TRADE_EXECUTION_TIMEOUT_MS ?? '900000',
    10,
  );

  constructor(
    private readonly dataSource: DataSource,
    private readonly binanceService: BinanceService,
    private readonly ledgerService: LedgerService,
    private readonly backpressureService: BackpressureService,
    @InjectRepository(TradeRequest)
    private readonly tradeRequestRepository: Repository<TradeRequest>,
    @Inject(TRADES_QUEUE) private readonly tradesQueue: Queue,
  ) {}

  async buy(
    userId: number,
    baseAsset: SupportedAsset,
    quoteAsset: SupportedAsset,
    quoteAmount: string,
    clientRequestId?: string,
  ) {
    return this.convert(userId, quoteAsset, baseAsset, quoteAmount, clientRequestId);
  }

  async sell(
    userId: number,
    baseAsset: SupportedAsset,
    quoteAsset: SupportedAsset,
    baseAmount: string,
    clientRequestId?: string,
  ) {
    return this.convert(userId, baseAsset, quoteAsset, baseAmount, clientRequestId);
  }

  async convert(
    userId: number,
    fromAsset: SupportedAsset,
    toAsset: SupportedAsset,
    fromAmount: string,
    clientRequestId?: string,
  ) {
    if (fromAsset === toAsset) {
      throw new BadRequestException('Conversion assets must differ');
    }

    if (compareDecimal(fromAmount, '0') <= 0) {
      throw new BadRequestException('Trade amount must be greater than zero');
    }

    const effectiveClientRequestId = clientRequestId ?? randomUUID();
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
    } else {
      await this.tradesQueue.add(
        'process-trade',
        { tradeRequestId: tradeRequest.id },
        {
          jobId: tradeRequest.id,
          attempts: Number.parseInt(process.env.TRADE_JOB_ATTEMPTS ?? '5', 10),
          backoff: {
            type: 'exponential',
            delay: Number.parseInt(process.env.TRADE_JOB_BACKOFF_MS ?? '3000', 10),
          },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    }
    return this.tradeRequestRepository.findOneOrFail({ where: { id: tradeRequest.id } });
  }

  async listForUser(userId: number): Promise<TradeRequest[]> {
    return this.tradeRequestRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async executeTradeRequest(tradeRequestId: string): Promise<TradeRequest> {
    const tradeRequest = await this.dataSource.transaction(async (manager) => {
      const locked = await manager.getRepository(TradeRequest).findOne({
        where: { id: tradeRequestId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!locked) {
        throw new NotFoundException(`Trade request ${tradeRequestId} not found`);
      }

      if (
        locked.status === TradeRequestStatus.FILLED ||
        locked.status === TradeRequestStatus.PARTIALLY_FILLED ||
        locked.status === TradeRequestStatus.RECONCILING
      ) {
        return locked;
      }

      if (
        locked.status === TradeRequestStatus.EXECUTING &&
        locked.updatedAt.getTime() + this.processingTimeoutMs > Date.now()
      ) {
        return locked;
      }

      locked.status = TradeRequestStatus.EXECUTING;
      return manager.getRepository(TradeRequest).save(locked);
    });

    if (tradeRequest.status !== TradeRequestStatus.EXECUTING) {
      return tradeRequest;
    }

    try {
      const execution = await this.executeRoute(tradeRequest);
      return this.settleTrade(tradeRequest.id, execution);
    } catch (error) {
      this.logger.error(
        `Trade ${tradeRequest.id} failed`,
        error instanceof Error ? error.stack : undefined,
      );
      return this.handleTradeFailure(tradeRequest.id, error instanceof Error ? error.message : 'Trade failed');
    }
  }

  private async reserveTrade(input: {
    userId: number;
    fromAsset: SupportedAsset;
    toAsset: SupportedAsset;
    fromAmount: string;
    clientRequestId: string;
    route: TradeRoutePlan;
  }): Promise<TradeRequest> {
    return this.dataSource.transaction(async (manager) => {
      const reserveEntryGroupId = await this.ledgerService.postEntryGroup({
        operationId: `trade_reserve:${input.clientRequestId}`,
        type: TransactionType.TRADE_RESERVE,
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
            ownerType: TransactionOwnerType.USER,
            asset: input.fromAsset,
            amount: input.fromAmount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.AVAILABLE,
          },
          {
            userId: input.userId,
            ownerType: TransactionOwnerType.USER,
            asset: input.fromAsset,
            amount: input.fromAmount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.LOCKED,
          },
        ],
      });

      return manager.getRepository(TradeRequest).save(
        manager.getRepository(TradeRequest).create({
          userId: input.userId,
          clientRequestId: input.clientRequestId,
          fromAsset: input.fromAsset,
          toAsset: input.toAsset,
          requestedAmount: input.fromAmount,
          reservedAmount: input.fromAmount,
          route: input.route.type === 'BRIDGE_USDT' ? TradeRouteType.BRIDGE_USDT : TradeRouteType.DIRECT,
          primarySymbol: input.route.primarySymbol,
          secondarySymbol: input.route.type === 'BRIDGE_USDT' ? input.route.secondarySymbol : undefined,
          primaryClientOrderId: `trade_${randomUUID()}`,
          secondaryClientOrderId:
            input.route.type === 'BRIDGE_USDT' ? `trade_${randomUUID()}` : undefined,
          reserveEntryGroupId,
        }),
      );
    });
  }

  private async executeRoute(tradeRequest: TradeRequest): Promise<{
    spentAmount: string;
    receivedAmount: string;
    primaryOrder: NormalizedOrderResult;
    secondaryOrder?: NormalizedOrderResult;
    status: TradeRequestStatus;
    metadata: Record<string, unknown>;
  }> {
    if (tradeRequest.route === TradeRouteType.DIRECT) {
      return this.executeDirectTrade(tradeRequest);
    }

    return this.executeBridgeTrade(tradeRequest);
  }

  private async executeDirectTrade(tradeRequest: TradeRequest) {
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
      status:
        primaryOrder.status === 'FILLED'
          ? TradeRequestStatus.FILLED
          : TradeRequestStatus.PARTIALLY_FILLED,
      metadata: { primaryOrder: primaryOrder.raw },
    };
  }

  private async executeBridgeTrade(tradeRequest: TradeRequest) {
    const primaryOrder = await this.placeOrRecoverOrder({
      symbol: tradeRequest.primarySymbol,
      side: 'SELL',
      clientOrderId: tradeRequest.primaryClientOrderId,
      quantity: tradeRequest.reservedAmount,
    });

    try {
      const secondaryOrder = await this.placeOrRecoverOrder({
        symbol: tradeRequest.secondarySymbol!,
        side: 'BUY',
        clientOrderId: tradeRequest.secondaryClientOrderId!,
        quoteOrderQty: primaryOrder.receivedAmount,
      });

      return {
        spentAmount: primaryOrder.spentAmount,
        receivedAmount: secondaryOrder.receivedAmount,
        primaryOrder,
        secondaryOrder,
        status:
          primaryOrder.status === 'FILLED' && secondaryOrder.status === 'FILLED'
            ? TradeRequestStatus.FILLED
            : TradeRequestStatus.PARTIALLY_FILLED,
        metadata: {
          primaryOrder: primaryOrder.raw,
          secondaryOrder: secondaryOrder.raw,
        },
      };
    } catch (error) {
      await this.markTradeReconciling(
        tradeRequest.id,
        `Bridge second leg failed after first leg execution: ${
          error instanceof Error ? error.message : 'unknown_error'
        }`,
        {
          primaryOrder: primaryOrder.raw,
          bridgeQuoteAmount: primaryOrder.receivedAmount,
        },
      );
      throw error;
    }
  }

  private async placeOrRecoverOrder(params: {
    symbol: string;
    side: 'BUY' | 'SELL';
    clientOrderId: string;
    quantity?: string;
    quoteOrderQty?: string;
  }): Promise<NormalizedOrderResult> {
    try {
      return await this.binanceService.placeMarketOrder(params);
    } catch (error) {
      const recovered = await this.binanceService.getOrderByClientOrderId(params.symbol, params.clientOrderId);
      if (recovered) {
        return recovered;
      }

      throw error;
    }
  }

  private async settleTrade(
    tradeRequestId: string,
    execution: {
      spentAmount: string;
      receivedAmount: string;
      primaryOrder: NormalizedOrderResult;
      secondaryOrder?: NormalizedOrderResult;
      status: TradeRequestStatus;
      metadata: Record<string, unknown>;
    },
  ): Promise<TradeRequest> {
    return this.dataSource.transaction(async (manager) => {
      const tradeRequest = await manager.getRepository(TradeRequest).findOne({
        where: { id: tradeRequestId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!tradeRequest) {
        throw new NotFoundException(`Trade request ${tradeRequestId} not found`);
      }

      if (
        tradeRequest.status === TradeRequestStatus.FILLED ||
        tradeRequest.status === TradeRequestStatus.PARTIALLY_FILLED
      ) {
        return tradeRequest;
      }

      if (compareDecimal(execution.spentAmount, tradeRequest.reservedAmount) > 0) {
        tradeRequest.status = TradeRequestStatus.RECONCILING;
        tradeRequest.failureReason = 'Executed amount exceeds reserved amount';
        tradeRequest.metadata = {
          ...(tradeRequest.metadata ?? {}),
          ...execution.metadata,
        };
        return manager.getRepository(TradeRequest).save(tradeRequest);
      }

      const settlementEntryGroupId = await this.ledgerService.postEntryGroup({
        operationId: `trade_settle:${tradeRequest.id}`,
        type: TransactionType.TRADE_SETTLED,
        referenceId: tradeRequest.id,
        externalReference: execution.primaryOrder.orderId,
        metadata: execution.metadata,
        manager,
        entries: [
          {
            userId: tradeRequest.userId,
            ownerType: TransactionOwnerType.USER,
            asset: tradeRequest.fromAsset,
            amount: execution.spentAmount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.LOCKED,
          },
          {
            ownerType: TransactionOwnerType.SYSTEM,
            asset: tradeRequest.fromAsset,
            amount: execution.spentAmount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.OFF_LEDGER,
          },
          {
            ownerType: TransactionOwnerType.SYSTEM,
            asset: tradeRequest.toAsset,
            amount: execution.receivedAmount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.OFF_LEDGER,
          },
          {
            userId: tradeRequest.userId,
            ownerType: TransactionOwnerType.USER,
            asset: tradeRequest.toAsset,
            amount: execution.receivedAmount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.AVAILABLE,
          },
        ],
      });

      const unspentAmount = addDecimal(tradeRequest.reservedAmount, `-${execution.spentAmount}`);
      let releaseEntryGroupId = tradeRequest.releaseEntryGroupId;
      if (compareDecimal(unspentAmount, '0') > 0) {
        releaseEntryGroupId = await this.ledgerService.postEntryGroup({
          operationId: `trade_release_partial:${tradeRequest.id}`,
          type: TransactionType.TRADE_RELEASE,
          referenceId: tradeRequest.id,
          metadata: { unspentAmount },
          manager,
          entries: [
            {
              userId: tradeRequest.userId,
              ownerType: TransactionOwnerType.USER,
              asset: tradeRequest.fromAsset,
              amount: unspentAmount,
              direction: LedgerDirection.DEBIT,
              bucket: TransactionBucket.LOCKED,
            },
            {
              userId: tradeRequest.userId,
              ownerType: TransactionOwnerType.USER,
              asset: tradeRequest.fromAsset,
              amount: unspentAmount,
              direction: LedgerDirection.CREDIT,
              bucket: TransactionBucket.AVAILABLE,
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

      return manager.getRepository(TradeRequest).save(tradeRequest);
    });
  }

  private async handleTradeFailure(tradeRequestId: string, reason: string): Promise<TradeRequest> {
    return this.dataSource.transaction(async (manager) => {
      const tradeRequest = await manager.getRepository(TradeRequest).findOne({
        where: { id: tradeRequestId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!tradeRequest) {
        throw new NotFoundException(`Trade request ${tradeRequestId} not found`);
      }

      if (
        tradeRequest.status === TradeRequestStatus.FILLED ||
        tradeRequest.status === TradeRequestStatus.PARTIALLY_FILLED ||
        tradeRequest.status === TradeRequestStatus.RECONCILING
      ) {
        return tradeRequest;
      }

      const releaseEntryGroupId = await this.ledgerService.postEntryGroup({
        operationId: `trade_release_failure:${tradeRequest.id}`,
        type: TransactionType.TRADE_RELEASE,
        referenceId: tradeRequest.id,
        metadata: { reason },
        manager,
        entries: [
          {
            userId: tradeRequest.userId,
            ownerType: TransactionOwnerType.USER,
            asset: tradeRequest.fromAsset,
            amount: tradeRequest.reservedAmount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.LOCKED,
          },
          {
            userId: tradeRequest.userId,
            ownerType: TransactionOwnerType.USER,
            asset: tradeRequest.fromAsset,
            amount: tradeRequest.reservedAmount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.AVAILABLE,
          },
        ],
      });

      tradeRequest.status = TradeRequestStatus.FAILED;
      tradeRequest.failureReason = reason;
      tradeRequest.releaseEntryGroupId = releaseEntryGroupId;
      return manager.getRepository(TradeRequest).save(tradeRequest);
    });
  }

  private async markTradeReconciling(
    tradeRequestId: string,
    reason: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const tradeRequest = await manager.getRepository(TradeRequest).findOne({
        where: { id: tradeRequestId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!tradeRequest) {
        return;
      }

      tradeRequest.status = TradeRequestStatus.RECONCILING;
      tradeRequest.failureReason = reason;
      tradeRequest.metadata = {
        ...(tradeRequest.metadata ?? {}),
        ...metadata,
      };
      await manager.getRepository(TradeRequest).save(tradeRequest);
    });
  }
}
