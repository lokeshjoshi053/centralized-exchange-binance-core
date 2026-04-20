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
exports.BalanceSnapshot = void 0;
const typeorm_1 = require("typeorm");
let BalanceSnapshot = class BalanceSnapshot {
};
exports.BalanceSnapshot = BalanceSnapshot;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('increment'),
    __metadata("design:type", Number)
], BalanceSnapshot.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id' }),
    __metadata("design:type", Number)
], BalanceSnapshot.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], BalanceSnapshot.prototype, "asset", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { precision: 36, scale: 18 }),
    __metadata("design:type", String)
], BalanceSnapshot.prototype, "available", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { precision: 36, scale: 18 }),
    __metadata("design:type", String)
], BalanceSnapshot.prototype, "locked", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'last_transaction_created_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], BalanceSnapshot.prototype, "lastTransactionCreatedAt", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], BalanceSnapshot.prototype, "createdAt", void 0);
exports.BalanceSnapshot = BalanceSnapshot = __decorate([
    (0, typeorm_1.Entity)('balance_snapshots'),
    (0, typeorm_1.Index)(['userId', 'asset', 'lastTransactionCreatedAt'], { unique: true })
], BalanceSnapshot);
//# sourceMappingURL=balance-snapshot.entity.js.map