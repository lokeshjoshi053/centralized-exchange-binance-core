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
var DepositsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepositsService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const binance_service_1 = require("../binance/binance.service");
const assets_1 = require("../common/constants/assets");
const deposit_address_entity_1 = require("../entities/deposit-address.entity");
const deposit_entity_1 = require("../entities/deposit.entity");
const transaction_entity_1 = require("../entities/transaction.entity");
const ledger_service_1 = require("../ledger/ledger.service");
let DepositsService = DepositsService_1 = class DepositsService {
    constructor(dataSource, binanceService, ledgerService, depositAddressRepository, depositsRepository) {
        this.dataSource = dataSource;
        this.binanceService = binanceService;
        this.ledgerService = ledgerService;
        this.depositAddressRepository = depositAddressRepository;
        this.depositsRepository = depositsRepository;
        this.logger = new common_1.Logger(DepositsService_1.name);
    }
    async getOrCreateAddress(userId, asset) {
        const existing = await this.depositAddressRepository.findOne({ where: { userId, asset } });
        if (existing) {
            return existing;
        }
        const generated = await this.binanceService.getDepositAddress(asset);
        return this.depositAddressRepository.save(this.depositAddressRepository.create({
            userId,
            asset,
            address: generated.address,
            tag: generated.tag,
            network: generated.network,
        }));
    }
    async scheduledSync() {
        await this.syncDeposits();
    }
    async syncDeposits() {
        const history = await this.binanceService.getDepositHistory();
        let credited = 0;
        for (const item of history) {
            const coin = String(item.coin ?? '');
            if (!(0, assets_1.isSupportedAsset)(coin)) {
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
                deposit = await this.depositsRepository.save(this.depositsRepository.create({
                    userId: depositAddress.userId,
                    asset: coin,
                    network: String(item.network ?? depositAddress.network),
                    address,
                    tag,
                    amount: String(item.amount ?? '0'),
                    externalId,
                    confirmations: Number(item.confirmTimes ?? item.confirmNo ?? 0),
                    raw: item,
                    status: deposit_entity_1.DepositStatus.PENDING,
                }));
            }
            if (deposit.status === deposit_entity_1.DepositStatus.CREDITED) {
                continue;
            }
            const status = Number(item.status ?? 0);
            const creditedOnProvider = status === 1 || status === 6;
            if (!creditedOnProvider) {
                continue;
            }
            await this.dataSource.transaction(async (manager) => {
                const lockedDeposit = await manager.getRepository(deposit_entity_1.Deposit).findOne({
                    where: { id: deposit.id },
                    lock: { mode: 'pessimistic_write' },
                });
                if (!lockedDeposit || lockedDeposit.status === deposit_entity_1.DepositStatus.CREDITED) {
                    return;
                }
                const entryGroupId = await this.ledgerService.postEntryGroup({
                    operationId: `deposit_credit:${lockedDeposit.id}`,
                    type: transaction_entity_1.TransactionType.DEPOSIT_CREDIT,
                    referenceId: lockedDeposit.id,
                    externalReference: externalId,
                    metadata: item,
                    manager,
                    entries: [
                        {
                            userId: lockedDeposit.userId,
                            ownerType: transaction_entity_1.TransactionOwnerType.USER,
                            asset: coin,
                            amount: lockedDeposit.amount,
                            direction: transaction_entity_1.LedgerDirection.CREDIT,
                            bucket: transaction_entity_1.TransactionBucket.AVAILABLE,
                        },
                        {
                            ownerType: transaction_entity_1.TransactionOwnerType.SYSTEM,
                            asset: coin,
                            amount: lockedDeposit.amount,
                            direction: transaction_entity_1.LedgerDirection.DEBIT,
                            bucket: transaction_entity_1.TransactionBucket.OFF_LEDGER,
                        },
                    ],
                });
                lockedDeposit.status = deposit_entity_1.DepositStatus.CREDITED;
                lockedDeposit.creditedEntryGroupId = entryGroupId;
                await manager.getRepository(deposit_entity_1.Deposit).save(lockedDeposit);
            });
            credited += 1;
        }
        this.logger.log(`Deposit sync scanned=${history.length} credited=${credited}`);
        return { scanned: history.length, credited };
    }
};
exports.DepositsService = DepositsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DepositsService.prototype, "scheduledSync", null);
exports.DepositsService = DepositsService = DepositsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, typeorm_1.InjectRepository)(deposit_address_entity_1.DepositAddress)),
    __param(4, (0, typeorm_1.InjectRepository)(deposit_entity_1.Deposit)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        binance_service_1.BinanceService,
        ledger_service_1.LedgerService,
        typeorm_2.Repository,
        typeorm_2.Repository])
], DepositsService);
//# sourceMappingURL=deposits.service.js.map