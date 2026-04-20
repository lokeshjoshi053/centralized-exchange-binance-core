import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { isSupportedAsset, SupportedAsset } from '../common/constants/assets';
import { DepositAddress } from '../entities/deposit-address.entity';
import { Deposit, DepositStatus } from '../entities/deposit.entity';
import {
  LedgerDirection,
  TransactionBucket,
  TransactionOwnerType,
  TransactionType,
} from '../entities/transaction.entity';
import { LedgerService } from '../ledger/ledger.service';

@Injectable()
export class DepositsService {
  private readonly logger = new Logger(DepositsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly binanceService: BinanceService,
    private readonly ledgerService: LedgerService,
    @InjectRepository(DepositAddress)
    private readonly depositAddressRepository: Repository<DepositAddress>,
    @InjectRepository(Deposit)
    private readonly depositsRepository: Repository<Deposit>,
  ) {}

  async getOrCreateAddress(userId: number, asset: SupportedAsset): Promise<DepositAddress> {
    const existing = await this.depositAddressRepository.findOne({ where: { userId, asset } });
    if (existing) {
      return existing;
    }

    const generated = await this.binanceService.getDepositAddress(asset);
    return this.depositAddressRepository.save(
      this.depositAddressRepository.create({
        userId,
        asset,
        address: generated.address,
        tag: generated.tag,
        network: generated.network,
      }),
    );
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async scheduledSync(): Promise<void> {
    await this.syncDeposits();
  }

  async syncDeposits(): Promise<{ scanned: number; credited: number }> {
    const history = await this.binanceService.getDepositHistory();
    let credited = 0;

    for (const item of history) {
      const coin = String(item.coin ?? '');
      if (!isSupportedAsset(coin)) {
        continue;
      }

      const address = String(item.address ?? '');
      const tag = item.addressTag ? String(item.addressTag) : undefined;
      const depositAddress = await this.depositAddressRepository.findOne({
        where: {
          asset: coin,
          address,
          ...(tag ? { tag } : {}),
        },
      });

      if (!depositAddress) {
        continue;
      }

      const externalId = String(item.txId ?? item.id ?? `${coin}-${address}-${item.amount}`);
      let deposit = await this.depositsRepository.findOne({ where: { externalId } });
      if (!deposit) {
        deposit = await this.depositsRepository.save(
          this.depositsRepository.create({
            userId: depositAddress.userId,
            asset: coin,
            network: String(item.network ?? depositAddress.network),
            address,
            tag,
            amount: String(item.amount ?? '0'),
            externalId,
            confirmations: Number(item.confirmTimes ?? item.confirmNo ?? 0),
            raw: item,
            status: DepositStatus.PENDING,
          }),
        );
      }

      if (deposit.status === DepositStatus.CREDITED) {
        continue;
      }

      const status = Number(item.status ?? 0);
      const creditedOnProvider = status === 1 || status === 6;
      if (!creditedOnProvider) {
        continue;
      }

      await this.dataSource.transaction(async (manager) => {
        const lockedDeposit = await manager.getRepository(Deposit).findOne({
          where: { id: deposit.id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!lockedDeposit || lockedDeposit.status === DepositStatus.CREDITED) {
          return;
        }

        const entryGroupId = await this.ledgerService.postEntryGroup({
          operationId: `deposit_credit:${lockedDeposit.id}`,
          type: TransactionType.DEPOSIT_CREDIT,
          referenceId: lockedDeposit.id,
          externalReference: externalId,
          metadata: item,
          manager,
          entries: [
            {
              userId: lockedDeposit.userId,
              ownerType: TransactionOwnerType.USER,
              asset: coin,
              amount: lockedDeposit.amount,
              direction: LedgerDirection.CREDIT,
              bucket: TransactionBucket.AVAILABLE,
            },
            {
              ownerType: TransactionOwnerType.SYSTEM,
              asset: coin,
              amount: lockedDeposit.amount,
              direction: LedgerDirection.DEBIT,
              bucket: TransactionBucket.OFF_LEDGER,
            },
          ],
        });

        lockedDeposit.status = DepositStatus.CREDITED;
        lockedDeposit.creditedEntryGroupId = entryGroupId;
        await manager.getRepository(Deposit).save(lockedDeposit);
      });
      credited += 1;
    }

    this.logger.log(`Deposit sync scanned=${history.length} credited=${credited}`);
    return { scanned: history.length, credited };
  }
}
