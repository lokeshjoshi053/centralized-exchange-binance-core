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
Object.defineProperty(exports, "__esModule", { value: true });
exports.LedgerService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const crypto_1 = require("crypto");
const typeorm_2 = require("typeorm");
const assets_1 = require("../common/constants/assets");
const decimal_util_1 = require("../common/utils/decimal.util");
const transaction_entity_1 = require("../entities/transaction.entity");
const wallet_service_1 = require("../wallet/wallet.service");
let LedgerService = class LedgerService {
    constructor(dataSource, walletService, transactionRepository) {
        this.dataSource = dataSource;
        this.walletService = walletService;
        this.transactionRepository = transactionRepository;
    }
    async postEntryGroup(input) {
        if (!input.operationId) {
            throw new common_1.BadRequestException('operationId is required for ledger idempotency');
        }
        this.assertBalanced(input.entries);
        const entryGroupId = (0, crypto_1.randomUUID)();
        const orderedEntries = [...input.entries].sort((left, right) => {
            const leftKey = `${left.userId ?? 0}:${left.asset}`;
            const rightKey = `${right.userId ?? 0}:${right.asset}`;
            return leftKey.localeCompare(rightKey);
        });
        const executor = async (manager) => {
            for (const [index, entry] of orderedEntries.entries()) {
                await this.applyEntry(manager, entry);
                await manager.getRepository(transaction_entity_1.Transaction).save(manager.getRepository(transaction_entity_1.Transaction).create({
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
                }));
            }
        };
        if (input.manager) {
            await executor(input.manager);
        }
        else {
            await this.dataSource.transaction(executor);
        }
        return entryGroupId;
    }
    async getTransactions(userId, asset) {
        const where = { userId };
        if (asset) {
            where.asset = asset;
        }
        return this.transactionRepository.find({
            where,
            order: { createdAt: 'DESC' },
        });
    }
    async getUserAssetNet(userId, asset) {
        const rows = await this.transactionRepository.find({
            where: { userId, asset, bucket: transaction_entity_1.TransactionBucket.AVAILABLE },
        });
        return rows.reduce((sum, row) => {
            const signedAmount = row.direction === transaction_entity_1.LedgerDirection.CREDIT ? row.amount : `-${row.amount}`;
            return (0, decimal_util_1.addDecimal)(sum, signedAmount);
        }, '0');
    }
    async applyEntry(manager, entry) {
        if (entry.ownerType !== transaction_entity_1.TransactionOwnerType.USER) {
            return;
        }
        if (!entry.userId) {
            throw new common_1.BadRequestException('User ledger entry must include userId');
        }
        if (!(0, assets_1.isSupportedAsset)(entry.asset)) {
            throw new common_1.BadRequestException(`User ledger entry asset ${entry.asset} is not supported`);
        }
        const delta = entry.direction === transaction_entity_1.LedgerDirection.CREDIT ? entry.amount : `-${entry.amount}`;
        if (entry.bucket === transaction_entity_1.TransactionBucket.AVAILABLE) {
            await this.walletService.mutateBalance(manager, entry.userId, entry.asset, delta, '0');
            return;
        }
        if (entry.bucket === transaction_entity_1.TransactionBucket.LOCKED) {
            await this.walletService.mutateBalance(manager, entry.userId, entry.asset, '0', delta);
        }
    }
    assertBalanced(entries) {
        const byAsset = new Map();
        for (const entry of entries) {
            const signedAmount = entry.direction === transaction_entity_1.LedgerDirection.CREDIT ? entry.amount : `-${entry.amount}`;
            const current = byAsset.get(entry.asset) ?? '0';
            byAsset.set(entry.asset, (0, decimal_util_1.addDecimal)(current, signedAmount));
        }
        for (const [asset, total] of byAsset.entries()) {
            if ((0, decimal_util_1.compareDecimal)(total, '0') !== 0) {
                throw new common_1.BadRequestException(`Unbalanced ledger group for ${asset}`);
            }
        }
    }
};
exports.LedgerService = LedgerService;
exports.LedgerService = LedgerService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, typeorm_1.InjectRepository)(transaction_entity_1.Transaction)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        wallet_service_1.WalletService,
        typeorm_2.Repository])
], LedgerService);
//# sourceMappingURL=ledger.service.js.map