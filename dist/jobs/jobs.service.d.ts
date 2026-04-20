import { Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { Balance } from '../entities/balance.entity';
import { BalanceSnapshot } from '../entities/balance-snapshot.entity';
import { ReconciliationIssue } from '../entities/reconciliation-issue.entity';
import { ReconciliationRun } from '../entities/reconciliation-run.entity';
import { TradeRequest } from '../entities/trade-request.entity';
import { WithdrawalRequest } from '../entities/withdrawal-request.entity';
import { TradingService } from '../trading/trading.service';
import { MetricsService } from '../infra/metrics.service';
export declare class JobsService {
    private readonly binanceService;
    private readonly tradingService;
    private readonly metricsService;
    private readonly balancesRepository;
    private readonly balanceSnapshotRepository;
    private readonly tradeRequestRepository;
    private readonly withdrawalRequestRepository;
    private readonly reconciliationRunRepository;
    private readonly reconciliationIssueRepository;
    private readonly logger;
    constructor(binanceService: BinanceService, tradingService: TradingService, metricsService: MetricsService, balancesRepository: Repository<Balance>, balanceSnapshotRepository: Repository<BalanceSnapshot>, tradeRequestRepository: Repository<TradeRequest>, withdrawalRequestRepository: Repository<WithdrawalRequest>, reconciliationRunRepository: Repository<ReconciliationRun>, reconciliationIssueRepository: Repository<ReconciliationIssue>);
    reconcileBalances(): Promise<{
        ok: boolean;
        mismatches: {
            asset: "BTC" | "ETH" | "SOL" | "XRP" | "PEPE" | "SHIB" | "DOGE";
            exchange: string;
            internal: string;
        }[];
        pendingTrades: number;
        pendingWithdrawals: number;
        openOrders: number;
    }>;
    snapshotBalances(): Promise<void>;
    recoverTrades(): Promise<void>;
}
