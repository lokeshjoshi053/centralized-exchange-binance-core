import { DataSource, EntityManager, Repository } from 'typeorm';
import { SupportedAsset } from '../common/constants/assets';
import { Transaction, LedgerDirection, TransactionBucket, TransactionOwnerType, TransactionType } from '../entities/transaction.entity';
import { WalletService } from '../wallet/wallet.service';
export type LedgerEntryInput = {
    userId?: number;
    ownerType: TransactionOwnerType;
    asset: string;
    amount: string;
    direction: LedgerDirection;
    bucket: TransactionBucket;
};
type PostEntryGroupInput = {
    operationId: string;
    type: TransactionType;
    referenceId?: string;
    externalReference?: string;
    metadata?: Record<string, unknown>;
    entries: LedgerEntryInput[];
    manager?: EntityManager;
};
export declare class LedgerService {
    private readonly dataSource;
    private readonly walletService;
    private readonly transactionRepository;
    constructor(dataSource: DataSource, walletService: WalletService, transactionRepository: Repository<Transaction>);
    postEntryGroup(input: PostEntryGroupInput): Promise<string>;
    getTransactions(userId: number, asset?: SupportedAsset): Promise<Transaction[]>;
    getUserAssetNet(userId: number, asset: SupportedAsset): Promise<string>;
    private applyEntry;
    private assertBalanced;
}
export {};
