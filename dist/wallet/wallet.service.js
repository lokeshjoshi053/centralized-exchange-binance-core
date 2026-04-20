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
exports.WalletService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const assets_1 = require("../common/constants/assets");
const decimal_util_1 = require("../common/utils/decimal.util");
const balance_entity_1 = require("../entities/balance.entity");
let WalletService = class WalletService {
    constructor(balancesRepository) {
        this.balancesRepository = balancesRepository;
    }
    async getUserBalances(userId) {
        return this.balancesRepository.find({
            where: { userId },
            order: { asset: 'ASC' },
        });
    }
    async getBalance(userId, asset) {
        if (!(0, assets_1.isSupportedAsset)(asset)) {
            throw new common_1.NotFoundException(`Unsupported asset ${asset}`);
        }
        const balance = await this.balancesRepository.findOne({ where: { userId, asset } });
        if (!balance) {
            throw new common_1.NotFoundException(`Balance for ${asset} not found`);
        }
        return balance;
    }
    async assertSufficientAvailable(userId, asset, amount) {
        const balance = await this.getBalance(userId, asset);
        if ((0, decimal_util_1.compareDecimal)(balance.available, amount) < 0) {
            throw new common_1.BadRequestException(`Insufficient ${asset} balance`);
        }
    }
    async mutateBalance(manager, userId, asset, availableDelta, lockedDelta) {
        const repository = manager.getRepository(balance_entity_1.Balance);
        const balance = await repository
            .createQueryBuilder('balance')
            .setLock('pessimistic_write')
            .where('balance.user_id = :userId', { userId })
            .andWhere('balance.asset = :asset', { asset })
            .getOne();
        if (!balance) {
            throw new common_1.NotFoundException(`Balance for ${asset} not found`);
        }
        if (availableDelta !== '0') {
            balance.available = this.sum(balance.available, availableDelta);
            if ((0, decimal_util_1.compareDecimal)(balance.available, '0') < 0) {
                throw new common_1.BadRequestException(`Available balance for ${asset} cannot be negative`);
            }
        }
        if (lockedDelta !== '0') {
            balance.locked = this.sum(balance.locked, lockedDelta);
            if ((0, decimal_util_1.compareDecimal)(balance.locked, '0') < 0) {
                throw new common_1.BadRequestException(`Locked balance for ${asset} cannot be negative`);
            }
        }
        return repository.save(balance);
    }
    sum(a, b) {
        return (0, decimal_util_1.addDecimal)(a, b);
    }
};
exports.WalletService = WalletService;
exports.WalletService = WalletService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(balance_entity_1.Balance)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], WalletService);
//# sourceMappingURL=wallet.service.js.map