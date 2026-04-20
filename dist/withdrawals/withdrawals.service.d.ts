import { Queue } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { SupportedAsset } from '../common/constants/assets';
import { BackpressureService } from '../infra/backpressure.service';
import { RedisService } from '../infra/redis.service';
import { WithdrawalRequest } from '../entities/withdrawal-request.entity';
import { LedgerService } from '../ledger/ledger.service';
import { UsersService } from '../users/users.service';
import { WalletService } from '../wallet/wallet.service';
export declare class WithdrawalsService {
    private readonly dataSource;
    private readonly usersService;
    private readonly walletService;
    private readonly ledgerService;
    private readonly binanceService;
    private readonly backpressureService;
    private readonly redisService;
    private readonly withdrawalRepository;
    private readonly withdrawalsQueue;
    private readonly logger;
    private readonly maxWithdrawalLimit;
    private readonly processingTimeoutMs;
    constructor(dataSource: DataSource, usersService: UsersService, walletService: WalletService, ledgerService: LedgerService, binanceService: BinanceService, backpressureService: BackpressureService, redisService: RedisService, withdrawalRepository: Repository<WithdrawalRequest>, withdrawalsQueue: Queue);
    requestWithdrawal(input: {
        userId: number;
        asset: SupportedAsset;
        amount: string;
        address: string;
        tag?: string;
        otpCode?: string;
        clientRequestId?: string;
    }): Promise<WithdrawalRequest>;
    listForUser(userId: number): Promise<WithdrawalRequest[]>;
    executeQueuedWithdrawal(withdrawalId: string): Promise<WithdrawalRequest>;
    private validateWithdrawal;
}
