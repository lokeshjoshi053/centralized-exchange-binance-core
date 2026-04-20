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
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const typeorm_1 = require("typeorm");
const balance_entity_1 = require("./balance.entity");
const deposit_address_entity_1 = require("./deposit-address.entity");
const deposit_entity_1 = require("./deposit.entity");
const trade_request_entity_1 = require("./trade-request.entity");
const transaction_entity_1 = require("./transaction.entity");
const withdrawal_request_entity_1 = require("./withdrawal-request.entity");
let User = class User {
};
exports.User = User;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], User.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ unique: true }),
    __metadata("design:type", String)
], User.prototype, "email", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'password_hash' }),
    __metadata("design:type", String)
], User.prototype, "passwordHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'otp_secret' }),
    __metadata("design:type", String)
], User.prototype, "otpSecret", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', {
        name: 'withdrawal_limit',
        precision: 36,
        scale: 18,
        default: '100000',
    }),
    __metadata("design:type", String)
], User.prototype, "withdrawalLimit", void 0);
__decorate([
    (0, typeorm_1.Column)({ default: true, name: 'is_active' }),
    __metadata("design:type", Boolean)
], User.prototype, "isActive", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], User.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], User.prototype, "updatedAt", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => balance_entity_1.Balance, (balance) => balance.user),
    __metadata("design:type", Array)
], User.prototype, "balances", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => transaction_entity_1.Transaction, (transaction) => transaction.user),
    __metadata("design:type", Array)
], User.prototype, "transactions", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => deposit_address_entity_1.DepositAddress, (depositAddress) => depositAddress.user),
    __metadata("design:type", Array)
], User.prototype, "depositAddresses", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => deposit_entity_1.Deposit, (deposit) => deposit.user),
    __metadata("design:type", Array)
], User.prototype, "deposits", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => withdrawal_request_entity_1.WithdrawalRequest, (withdrawal) => withdrawal.user),
    __metadata("design:type", Array)
], User.prototype, "withdrawals", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => trade_request_entity_1.TradeRequest, (tradeRequest) => tradeRequest.user),
    __metadata("design:type", Array)
], User.prototype, "tradeRequests", void 0);
exports.User = User = __decorate([
    (0, typeorm_1.Entity)('users')
], User);
//# sourceMappingURL=user.entity.js.map