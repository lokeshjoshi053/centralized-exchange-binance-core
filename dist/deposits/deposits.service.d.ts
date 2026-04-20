import { DataSource, Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { SupportedAsset } from '../common/constants/assets';
import { DepositAddress } from '../entities/deposit-address.entity';
import { Deposit } from '../entities/deposit.entity';
import { LedgerService } from '../ledger/ledger.service';
export declare class DepositsService {
    private readonly dataSource;
    private readonly binanceService;
    private readonly ledgerService;
    private readonly depositAddressRepository;
    private readonly depositsRepository;
    private readonly logger;
    constructor(dataSource: DataSource, binanceService: BinanceService, ledgerService: LedgerService, depositAddressRepository: Repository<DepositAddress>, depositsRepository: Repository<Deposit>);
    getOrCreateAddress(userId: number, asset: SupportedAsset): Promise<DepositAddress>;
    scheduledSync(): Promise<void>;
    syncDeposits(): Promise<{
        scanned: number;
        credited: number;
    }>;
}
