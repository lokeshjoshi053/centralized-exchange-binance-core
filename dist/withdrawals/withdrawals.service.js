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
var WithdrawalsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WithdrawalsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const crypto_1 = require("crypto");
const bullmq_1 = require("bullmq");
const typeorm_2 = require("typeorm");
const binance_service_1 = require("../binance/binance.service");
const address_util_1 = require("../common/utils/address.util");
const decimal_util_1 = require("../common/utils/decimal.util");
const totp_util_1 = require("../common/utils/totp.util");
const backpressure_service_1 = require("../infra/backpressure.service");
const redis_service_1 = require("../infra/redis.service");
const withdrawal_request_entity_1 = require("../entities/withdrawal-request.entity");
const transaction_entity_1 = require("../entities/transaction.entity");
const ledger_service_1 = require("../ledger/ledger.service");
const users_service_1 = require("../users/users.service");
const wallet_service_1 = require("../wallet/wallet.service");
const withdrawals_processor_1 = require("./withdrawals.processor");
let WithdrawalsService = WithdrawalsService_1 = class WithdrawalsService {
    constructor(dataSource, usersService, walletService, ledgerService, binanceService, backpressureService, redisService, withdrawalRepository, withdrawalsQueue) {
        this.dataSource = dataSource;
        this.usersService = usersService;
        this.walletService = walletService;
        this.ledgerService = ledgerService;
        this.binanceService = binanceService;
        this.backpressureService = backpressureService;
        this.redisService = redisService;
        this.withdrawalRepository = withdrawalRepository;
        this.withdrawalsQueue = withdrawalsQueue;
        this.logger = new common_1.Logger(WithdrawalsService_1.name);
        this.maxWithdrawalLimit = process.env.MAX_WITHDRAWAL_LIMIT ?? '100000';
        this.processingTimeoutMs = Number.parseInt(process.env.WITHDRAWAL_PROCESSING_TIMEOUT_MS ?? '900000', 10);
    }
    async requestWithdrawal(input) {
        await this.validateWithdrawal(input.userId, input.asset, input.amount, input.address, input.tag, input.otpCode);
        await this.backpressureService.ensureQueueCapacity('withdrawal', this.withdrawalsQueue);
        const clientRequestId = input.clientRequestId ?? (0, crypto_1.randomUUID)();
        const existing = await this.withdrawalRepository.findOne({
            where: { userId: input.userId, clientRequestId },
        });
        if (existing) {
            return existing;
        }
        const withdrawal = await this.dataSource.transaction(async (manager) => {
            const holdEntryGroupId = await this.ledgerService.postEntryGroup({
                operationId: `withdrawal_hold:${clientRequestId}`,
                type: transaction_entity_1.TransactionType.WITHDRAWAL_HOLD,
                metadata: { address: input.address, tag: input.tag, clientRequestId },
                manager,
                entries: [
                    {
                        userId: input.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: input.asset,
                        amount: input.amount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                    },
                    {
                        userId: input.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: input.asset,
                        amount: input.amount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                ],
            });
            return manager.getRepository(withdrawal_request_entity_1.WithdrawalRequest).save(manager.getRepository(withdrawal_request_entity_1.WithdrawalRequest).create({
                userId: input.userId,
                asset: input.asset,
                amount: input.amount,
                address: input.address,
                tag: input.tag,
                holdEntryGroupId,
                clientRequestId,
            }));
        });
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            await this.executeQueuedWithdrawal(withdrawal.id);
        }
        else {
            await this.withdrawalsQueue.add('process-withdrawal', { withdrawalId: withdrawal.id }, {
                jobId: withdrawal.id,
                attempts: Number.parseInt(process.env.WITHDRAWAL_JOB_ATTEMPTS ?? '5', 10),
                backoff: {
                    type: 'exponential',
                    delay: Number.parseInt(process.env.WITHDRAWAL_JOB_BACKOFF_MS ?? '5000', 10),
                },
                removeOnComplete: 1000,
                removeOnFail: 5000,
            });
        }
        return withdrawal;
    }
    async listForUser(userId) {
        return this.withdrawalRepository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
        });
    }
    async executeQueuedWithdrawal(withdrawalId) {
        const withdrawal = await this.dataSource.transaction(async (manager) => {
            const locked = await manager.getRepository(withdrawal_request_entity_1.WithdrawalRequest).findOne({
                where: { id: withdrawalId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!locked) {
                throw new common_1.NotFoundException(`Withdrawal ${withdrawalId} not found`);
            }
            if (locked.status === withdrawal_request_entity_1.WithdrawalStatus.SUCCESS || locked.providerReference) {
                return locked;
            }
            if (locked.status === withdrawal_request_entity_1.WithdrawalStatus.PROCESSING &&
                locked.updatedAt.getTime() + this.processingTimeoutMs > Date.now()) {
                return locked;
            }
            locked.status = withdrawal_request_entity_1.WithdrawalStatus.PROCESSING;
            return manager.getRepository(withdrawal_request_entity_1.WithdrawalRequest).save(locked);
        });
        if (withdrawal.status !== withdrawal_request_entity_1.WithdrawalStatus.PROCESSING) {
            return withdrawal;
        }
        try {
            const response = await this.binanceService.withdraw(withdrawal.asset, withdrawal.address, withdrawal.amount, withdrawal.clientRequestId, withdrawal.tag);
            await this.ledgerService.postEntryGroup({
                operationId: `withdrawal_settle:${withdrawal.id}`,
                type: transaction_entity_1.TransactionType.WITHDRAWAL_SETTLED,
                referenceId: withdrawal.id,
                externalReference: response.id,
                metadata: response.raw,
                entries: [
                    {
                        userId: withdrawal.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: withdrawal.asset,
                        amount: withdrawal.amount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                    {
                        ownerType: transaction_entity_1.TransactionOwnerType.SYSTEM,
                        asset: withdrawal.asset,
                        amount: withdrawal.amount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.OFF_LEDGER,
                    },
                ],
            });
            withdrawal.status = withdrawal_request_entity_1.WithdrawalStatus.SUCCESS;
            withdrawal.providerReference = response.id;
            withdrawal.failureReason = null;
            return this.withdrawalRepository.save(withdrawal);
        }
        catch (error) {
            const recoveredWithdrawal = await this.binanceService.getWithdrawalByClientRequestId(withdrawal.clientRequestId);
            if (recoveredWithdrawal) {
                withdrawal.status = withdrawal_request_entity_1.WithdrawalStatus.SUCCESS;
                withdrawal.providerReference = String(recoveredWithdrawal.id ?? recoveredWithdrawal.txId ?? withdrawal.clientRequestId);
                withdrawal.failureReason = null;
                return this.withdrawalRepository.save(withdrawal);
            }
            this.logger.error(`Withdrawal ${withdrawal.id} failed`, error instanceof Error ? error.stack : undefined);
            await this.ledgerService.postEntryGroup({
                operationId: `withdrawal_release:${withdrawal.id}`,
                type: transaction_entity_1.TransactionType.WITHDRAWAL_RELEASE,
                referenceId: withdrawal.id,
                metadata: { reason: error instanceof Error ? error.message : 'unknown_error' },
                entries: [
                    {
                        userId: withdrawal.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: withdrawal.asset,
                        amount: withdrawal.amount,
                        direction: transaction_entity_1.LedgerDirection.DEBIT,
                        bucket: transaction_entity_1.TransactionBucket.LOCKED,
                    },
                    {
                        userId: withdrawal.userId,
                        ownerType: transaction_entity_1.TransactionOwnerType.USER,
                        asset: withdrawal.asset,
                        amount: withdrawal.amount,
                        direction: transaction_entity_1.LedgerDirection.CREDIT,
                        bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                    },
                ],
            });
            withdrawal.status = withdrawal_request_entity_1.WithdrawalStatus.FAILED;
            withdrawal.failureReason = error instanceof Error ? error.message : 'Unknown failure';
            return this.withdrawalRepository.save(withdrawal);
        }
    }
    async validateWithdrawal(userId, asset, amount, address, tag, otpCode) {
        if ((0, decimal_util_1.compareDecimal)(amount, this.maxWithdrawalLimit) > 0) {
            throw new common_1.BadRequestException(`Withdrawal exceeds max limit ${this.maxWithdrawalLimit}`);
        }
        (0, address_util_1.assertValidWithdrawalAddress)(asset, address, tag);
        const user = await this.usersService.findOne(userId);
        if ((0, decimal_util_1.compareDecimal)(amount, user.withdrawalLimit) > 0) {
            throw new common_1.BadRequestException(`Withdrawal exceeds user limit ${user.withdrawalLimit}`);
        }
        if (user.otpSecret) {
            if (!otpCode) {
                throw new common_1.BadRequestException('OTP code is required for this account');
            }
            if (!(0, totp_util_1.verifyTotp)(user.otpSecret, otpCode)) {
                throw new common_1.BadRequestException('Invalid OTP code');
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
            throw new common_1.BadRequestException(`Withdrawal cooldown active for ${asset}`);
        }
        if (minuteCount > Number.parseInt(process.env.WITHDRAWAL_RATE_LIMIT_PER_MINUTE ?? '3', 10)) {
            throw new common_1.BadRequestException('Withdrawal rate limit exceeded');
        }
        if (hourCount > Number.parseInt(process.env.WITHDRAWAL_RATE_LIMIT_PER_HOUR ?? '10', 10)) {
            throw new common_1.BadRequestException('Withdrawal hourly velocity limit exceeded');
        }
        await redis.set(cooldownKey, '1', {
            EX: Number.parseInt(process.env.WITHDRAWAL_COOLDOWN_SECONDS ?? '30', 10),
        });
        await this.walletService.assertSufficientAvailable(userId, asset, amount);
    }
};
exports.WithdrawalsService = WithdrawalsService;
exports.WithdrawalsService = WithdrawalsService = WithdrawalsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(7, (0, typeorm_1.InjectRepository)(withdrawal_request_entity_1.WithdrawalRequest)),
    __param(8, (0, common_1.Inject)(withdrawals_processor_1.WITHDRAWALS_QUEUE)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        users_service_1.UsersService,
        wallet_service_1.WalletService,
        ledger_service_1.LedgerService,
        binance_service_1.BinanceService,
        backpressure_service_1.BackpressureService,
        redis_service_1.RedisService,
        typeorm_2.Repository,
        bullmq_1.Queue])
], WithdrawalsService);
//# sourceMappingURL=withdrawals.service.js.map