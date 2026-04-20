import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { isSupportedAsset, SupportedAsset } from '../common/constants/assets';
import { addDecimal, compareDecimal } from '../common/utils/decimal.util';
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

@Injectable()
export class LedgerService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    @InjectRepository(Transaction) private readonly transactionRepository: Repository<Transaction>,
  ) {}

  async postEntryGroup(input: PostEntryGroupInput): Promise<string> {
    if (!input.operationId) {
      throw new BadRequestException('operationId is required for ledger idempotency');
    }

    this.assertBalanced(input.entries);
    const entryGroupId = randomUUID();
    const orderedEntries = [...input.entries].sort((left, right) => {
      const leftKey = `${left.userId ?? 0}:${left.asset}`;
      const rightKey = `${right.userId ?? 0}:${right.asset}`;
      return leftKey.localeCompare(rightKey);
    });

    const executor = async (manager: EntityManager) => {
      for (const [index, entry] of orderedEntries.entries()) {
        await this.applyEntry(manager, entry);
        await manager.getRepository(Transaction).save(
          manager.getRepository(Transaction).create({
            entryGroupId,
            operationId: `${input.operationId}:${index}`,
            userId: entry.userId,
            ownerType: entry.ownerType,
            asset: entry.asset,
            amount: entry.amount,
            direction: entry.direction,
            bucket: entry.bucket,
            type: input.type,
            referenceId: input.referenceId,
            externalReference: input.externalReference,
            metadata: input.metadata,
          }),
        );
      }
    };

    if (input.manager) {
      await executor(input.manager);
    } else {
      await this.dataSource.transaction(executor);
    }

    return entryGroupId;
  }

  async getTransactions(userId: number, asset?: SupportedAsset): Promise<Transaction[]> {
    const where: FindOptionsWhere<Transaction> = { userId };
    if (asset) {
      where.asset = asset;
    }

    return this.transactionRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async getUserAssetNet(userId: number, asset: SupportedAsset): Promise<string> {
    const rows = await this.transactionRepository.find({
      where: { userId, asset, bucket: TransactionBucket.AVAILABLE },
    });

    return rows.reduce((sum, row) => {
      const signedAmount = row.direction === LedgerDirection.CREDIT ? row.amount : `-${row.amount}`;
      return addDecimal(sum, signedAmount);
    }, '0');
  }

  private async applyEntry(manager: EntityManager, entry: LedgerEntryInput): Promise<void> {
    if (entry.ownerType !== TransactionOwnerType.USER) {
      return;
    }

    if (!entry.userId) {
      throw new BadRequestException('User ledger entry must include userId');
    }

    if (!isSupportedAsset(entry.asset)) {
      throw new BadRequestException(`User ledger entry asset ${entry.asset} is not supported`);
    }

    const delta = entry.direction === LedgerDirection.CREDIT ? entry.amount : `-${entry.amount}`;
    if (entry.bucket === TransactionBucket.AVAILABLE) {
      await this.walletService.mutateBalance(manager, entry.userId, entry.asset, delta, '0');
      return;
    }

    if (entry.bucket === TransactionBucket.LOCKED) {
      await this.walletService.mutateBalance(manager, entry.userId, entry.asset, '0', delta);
    }
  }

  private assertBalanced(entries: LedgerEntryInput[]): void {
    const byAsset = new Map<string, string>();

    for (const entry of entries) {
      const signedAmount = entry.direction === LedgerDirection.CREDIT ? entry.amount : `-${entry.amount}`;
      const current = byAsset.get(entry.asset) ?? '0';
      byAsset.set(entry.asset, addDecimal(current, signedAmount));
    }

    for (const [asset, total] of byAsset.entries()) {
      if (compareDecimal(total, '0') !== 0) {
        throw new BadRequestException(`Unbalanced ledger group for ${asset}`);
      }
    }
  }
}
