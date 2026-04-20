import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { SUPPORTED_ASSETS } from '../common/constants/assets';
import { addDecimal, compareDecimal } from '../common/utils/decimal.util';
import { Balance } from '../entities/balance.entity';
import { BalanceSnapshot } from '../entities/balance-snapshot.entity';
import { ReconciliationIssue } from '../entities/reconciliation-issue.entity';
import { ReconciliationRun, ReconciliationRunStatus } from '../entities/reconciliation-run.entity';
import { TradeRequest, TradeRequestStatus } from '../entities/trade-request.entity';
import { WithdrawalRequest, WithdrawalStatus } from '../entities/withdrawal-request.entity';
import { TradingService } from '../trading/trading.service';
import { MetricsService } from '../infra/metrics.service';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly binanceService: BinanceService,
    private readonly tradingService: TradingService,
    private readonly metricsService: MetricsService,
    @InjectRepository(Balance) private readonly balancesRepository: Repository<Balance>,
    @InjectRepository(BalanceSnapshot)
    private readonly balanceSnapshotRepository: Repository<BalanceSnapshot>,
    @InjectRepository(TradeRequest) private readonly tradeRequestRepository: Repository<TradeRequest>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRequestRepository: Repository<WithdrawalRequest>,
    @InjectRepository(ReconciliationRun)
    private readonly reconciliationRunRepository: Repository<ReconciliationRun>,
    @InjectRepository(ReconciliationIssue)
    private readonly reconciliationIssueRepository: Repository<ReconciliationIssue>,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcileBalances() {
    const run = await this.reconciliationRunRepository.save(
      this.reconciliationRunRepository.create({
        id: randomUUID(),
        type: 'balances',
        status: ReconciliationRunStatus.RUNNING,
        startedAt: new Date(),
      }),
    );

    const exchangeBalances = await this.binanceService.getSpotBalances();
    const openOrders = await this.binanceService.getOpenOrders();
    const internalRaw = await this.balancesRepository.find();
    const pendingTrades = await this.tradeRequestRepository.find({
      where: [
        { status: TradeRequestStatus.RESERVED },
        { status: TradeRequestStatus.EXECUTING },
        { status: TradeRequestStatus.RECONCILING },
      ],
    });
    const pendingWithdrawals = await this.withdrawalRequestRepository.find({
      where: [
        { status: WithdrawalStatus.PENDING },
        { status: WithdrawalStatus.PROCESSING },
      ],
    });

    const internalBalances = internalRaw.reduce(
      (accumulator, balance) => {
        accumulator[balance.asset] = addDecimal(
          accumulator[balance.asset] ?? '0',
          addDecimal(balance.available, balance.locked),
        );
        return accumulator;
      },
      {} as Record<string, string>,
    );

    const mismatches = SUPPORTED_ASSETS.flatMap((asset) => {
      const exchange = exchangeBalances[asset] ?? '0';
      const internal = internalBalances[asset] ?? '0';
      if (compareDecimal(exchange, internal) !== 0) {
        return [{ asset, exchange, internal }];
      }

      return [];
    });

    if (mismatches.length > 0) {
      await Promise.all(
        mismatches.map((mismatch) =>
          this.reconciliationIssueRepository.save(
            this.reconciliationIssueRepository.create({
              issueType: 'balance_mismatch',
              entityType: 'asset',
              entityId: mismatch.asset,
              severity: 'high',
              status: 'open',
              details: mismatch,
            }),
          ),
        ),
      );
      run.status = ReconciliationRunStatus.FAILED;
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

    run.status = ReconciliationRunStatus.SUCCESS;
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

  @Cron(CronExpression.EVERY_10_MINUTES)
  async snapshotBalances(): Promise<void> {
    const balances = await this.balancesRepository.find();
    for (const balance of balances) {
      await this.balanceSnapshotRepository.upsert(
        {
          userId: balance.userId,
          asset: balance.asset,
          available: balance.available,
          locked: balance.locked,
          lastTransactionCreatedAt: balance.updatedAt,
        },
        ['userId', 'asset', 'lastTransactionCreatedAt'],
      );
    }
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async recoverTrades(): Promise<void> {
    const stuckTrades = await this.tradeRequestRepository.find({
      where: [
        { status: TradeRequestStatus.EXECUTING },
        { status: TradeRequestStatus.RECONCILING },
      ],
      order: { updatedAt: 'ASC' },
      take: 50,
    });

    for (const trade of stuckTrades) {
      await this.tradingService.executeTradeRequest(trade.id);
    }
  }
}
