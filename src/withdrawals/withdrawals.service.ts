import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Queue } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { BinanceService } from '../binance/binance.service';
import { SupportedAsset } from '../common/constants/assets';
import { assertValidWithdrawalAddress } from '../common/utils/address.util';
import { compareDecimal } from '../common/utils/decimal.util';
import { verifyTotp } from '../common/utils/totp.util';
import { BackpressureService } from '../infra/backpressure.service';
import { RedisService } from '../infra/redis.service';
import { WithdrawalRequest, WithdrawalStatus } from '../entities/withdrawal-request.entity';
import {
  LedgerDirection,
  TransactionBucket,
  TransactionOwnerType,
  TransactionType,
} from '../entities/transaction.entity';
import { LedgerService } from '../ledger/ledger.service';
import { UsersService } from '../users/users.service';
import { WalletService } from '../wallet/wallet.service';
import { WITHDRAWALS_QUEUE } from './withdrawals.processor';

@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name);
  private readonly maxWithdrawalLimit = process.env.MAX_WITHDRAWAL_LIMIT ?? '100000';
  private readonly processingTimeoutMs = Number.parseInt(
    process.env.WITHDRAWAL_PROCESSING_TIMEOUT_MS ?? '900000',
    10,
  );

  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    private readonly walletService: WalletService,
    private readonly ledgerService: LedgerService,
    private readonly binanceService: BinanceService,
    private readonly backpressureService: BackpressureService,
    private readonly redisService: RedisService,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRepository: Repository<WithdrawalRequest>,
    @Inject(WITHDRAWALS_QUEUE) private readonly withdrawalsQueue: Queue,
  ) {}

  async requestWithdrawal(input: {
    userId: number;
    asset: SupportedAsset;
    amount: string;
    address: string;
    tag?: string;
    otpCode?: string;
    clientRequestId?: string;
  }) {
    await this.validateWithdrawal(
      input.userId,
      input.asset,
      input.amount,
      input.address,
      input.tag,
      input.otpCode,
    );
    await this.backpressureService.ensureQueueCapacity('withdrawal', this.withdrawalsQueue);
    const clientRequestId = input.clientRequestId ?? randomUUID();
    const existing = await this.withdrawalRepository.findOne({
      where: { userId: input.userId, clientRequestId },
    });
    if (existing) {
      return existing;
    }

    const withdrawal = await this.dataSource.transaction(async (manager) => {
      const holdEntryGroupId = await this.ledgerService.postEntryGroup({
        operationId: `withdrawal_hold:${clientRequestId}`,
        type: TransactionType.WITHDRAWAL_HOLD,
        metadata: { address: input.address, tag: input.tag, clientRequestId },
        manager,
        entries: [
          {
            userId: input.userId,
            ownerType: TransactionOwnerType.USER,
            asset: input.asset,
            amount: input.amount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.AVAILABLE,
          },
          {
            userId: input.userId,
            ownerType: TransactionOwnerType.USER,
            asset: input.asset,
            amount: input.amount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.LOCKED,
          },
        ],
      });

      return manager.getRepository(WithdrawalRequest).save(
        manager.getRepository(WithdrawalRequest).create({
          userId: input.userId,
          asset: input.asset,
          amount: input.amount,
          address: input.address,
          tag: input.tag,
          holdEntryGroupId,
          clientRequestId,
        }),
      );
    });

    if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
      await this.executeQueuedWithdrawal(withdrawal.id);
    } else {
      await this.withdrawalsQueue.add(
        'process-withdrawal',
        { withdrawalId: withdrawal.id },
        {
          jobId: withdrawal.id,
          attempts: Number.parseInt(process.env.WITHDRAWAL_JOB_ATTEMPTS ?? '5', 10),
          backoff: {
            type: 'exponential',
            delay: Number.parseInt(process.env.WITHDRAWAL_JOB_BACKOFF_MS ?? '5000', 10),
          },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    }
    return withdrawal;
  }

  async listForUser(userId: number) {
    return this.withdrawalRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async executeQueuedWithdrawal(withdrawalId: string): Promise<WithdrawalRequest> {
    const withdrawal = await this.dataSource.transaction(async (manager) => {
      const locked = await manager.getRepository(WithdrawalRequest).findOne({
        where: { id: withdrawalId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!locked) {
        throw new NotFoundException(`Withdrawal ${withdrawalId} not found`);
      }

      if (locked.status === WithdrawalStatus.SUCCESS || locked.providerReference) {
        return locked;
      }

      if (
        locked.status === WithdrawalStatus.PROCESSING &&
        locked.updatedAt.getTime() + this.processingTimeoutMs > Date.now()
      ) {
        return locked;
      }

      locked.status = WithdrawalStatus.PROCESSING;
      return manager.getRepository(WithdrawalRequest).save(locked);
    });

    if (withdrawal.status !== WithdrawalStatus.PROCESSING) {
      return withdrawal;
    }

    try {
      const response = await this.binanceService.withdraw(
        withdrawal.asset as SupportedAsset,
        withdrawal.address,
        withdrawal.amount,
        withdrawal.clientRequestId,
        withdrawal.tag,
      );

      await this.ledgerService.postEntryGroup({
        operationId: `withdrawal_settle:${withdrawal.id}`,
        type: TransactionType.WITHDRAWAL_SETTLED,
        referenceId: withdrawal.id,
        externalReference: response.id,
        metadata: response.raw,
        entries: [
          {
            userId: withdrawal.userId,
            ownerType: TransactionOwnerType.USER,
            asset: withdrawal.asset as SupportedAsset,
            amount: withdrawal.amount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.LOCKED,
          },
          {
            ownerType: TransactionOwnerType.SYSTEM,
            asset: withdrawal.asset as SupportedAsset,
            amount: withdrawal.amount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.OFF_LEDGER,
          },
        ],
      });

      withdrawal.status = WithdrawalStatus.SUCCESS;
      withdrawal.providerReference = response.id;
      withdrawal.failureReason = null;
      return this.withdrawalRepository.save(withdrawal);
    } catch (error) {
      const recoveredWithdrawal = await this.binanceService.getWithdrawalByClientRequestId(
        withdrawal.clientRequestId,
      );
      if (recoveredWithdrawal) {
        withdrawal.status = WithdrawalStatus.SUCCESS;
        withdrawal.providerReference = String(
          recoveredWithdrawal.id ?? recoveredWithdrawal.txId ?? withdrawal.clientRequestId,
        );
        withdrawal.failureReason = null;
        return this.withdrawalRepository.save(withdrawal);
      }

      this.logger.error(`Withdrawal ${withdrawal.id} failed`, error instanceof Error ? error.stack : undefined);
      await this.ledgerService.postEntryGroup({
        operationId: `withdrawal_release:${withdrawal.id}`,
        type: TransactionType.WITHDRAWAL_RELEASE,
        referenceId: withdrawal.id,
        metadata: { reason: error instanceof Error ? error.message : 'unknown_error' },
        entries: [
          {
            userId: withdrawal.userId,
            ownerType: TransactionOwnerType.USER,
            asset: withdrawal.asset as SupportedAsset,
            amount: withdrawal.amount,
            direction: LedgerDirection.DEBIT,
            bucket: TransactionBucket.LOCKED,
          },
          {
            userId: withdrawal.userId,
            ownerType: TransactionOwnerType.USER,
            asset: withdrawal.asset as SupportedAsset,
            amount: withdrawal.amount,
            direction: LedgerDirection.CREDIT,
            bucket: TransactionBucket.AVAILABLE,
          },
        ],
      });

      withdrawal.status = WithdrawalStatus.FAILED;
      withdrawal.failureReason = error instanceof Error ? error.message : 'Unknown failure';
      return this.withdrawalRepository.save(withdrawal);
    }
  }

  private async validateWithdrawal(
    userId: number,
    asset: SupportedAsset,
    amount: string,
    address: string,
    tag?: string,
    otpCode?: string,
  ) {
    if (compareDecimal(amount, this.maxWithdrawalLimit) > 0) {
      throw new BadRequestException(`Withdrawal exceeds max limit ${this.maxWithdrawalLimit}`);
    }

    assertValidWithdrawalAddress(asset, address, tag);

    const user = await this.usersService.findOne(userId);
    if (compareDecimal(amount, user.withdrawalLimit) > 0) {
      throw new BadRequestException(`Withdrawal exceeds user limit ${user.withdrawalLimit}`);
    }

    if (user.otpSecret) {
      if (!otpCode) {
        throw new BadRequestException('OTP code is required for this account');
      }

      if (!verifyTotp(user.otpSecret, otpCode)) {
        throw new BadRequestException('Invalid OTP code');
      }
    }

    const redis = this.redisService.getClient();
    const minuteKey = `withdrawal:velocity:${userId}:1m:${Math.floor(Date.now() / 60000)}`;
    const hourKey = `withdrawal:velocity:${userId}:1h:${Math.floor(Date.now() / 3600000)}`;
    const cooldownKey = `withdrawal:cooldown:${userId}:${asset}`;
    const minuteCount = await redis.incr(minuteKey);
    if (minuteCount === 1) {
      await redis.expire(minuteKey, 60);
    }
    const hourCount = await redis.incr(hourKey);
    if (hourCount === 1) {
      await redis.expire(hourKey, 3600);
    }
    const cooldown = await redis.exists(cooldownKey);
    if (cooldown) {
      throw new BadRequestException(`Withdrawal cooldown active for ${asset}`);
    }
    if (minuteCount > Number.parseInt(process.env.WITHDRAWAL_RATE_LIMIT_PER_MINUTE ?? '3', 10)) {
      throw new BadRequestException('Withdrawal rate limit exceeded');
    }
    if (hourCount > Number.parseInt(process.env.WITHDRAWAL_RATE_LIMIT_PER_HOUR ?? '10', 10)) {
      throw new BadRequestException('Withdrawal hourly velocity limit exceeded');
    }
    await redis.set(cooldownKey, '1', {
      EX: Number.parseInt(process.env.WITHDRAWAL_COOLDOWN_SECONDS ?? '30', 10),
    });

    await this.walletService.assertSufficientAvailable(userId, asset, amount);
  }
}
