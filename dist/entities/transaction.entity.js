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
exports.Transaction = exports.TransactionType = exports.TransactionBucket = exports.TransactionOwnerType = exports.LedgerDirection = void 0;
const typeorm_1 = require("typeorm");
const user_entity_1 = require("./user.entity");
var LedgerDirection;
(function (LedgerDirection) {
    LedgerDirection["DEBIT"] = "debit";
    LedgerDirection["CREDIT"] = "credit";
})(LedgerDirection || (exports.LedgerDirection = LedgerDirection = {}));
var TransactionOwnerType;
(function (TransactionOwnerType) {
    TransactionOwnerType["USER"] = "user";
    TransactionOwnerType["SYSTEM"] = "system";
})(TransactionOwnerType || (exports.TransactionOwnerType = TransactionOwnerType = {}));
var TransactionBucket;
(function (TransactionBucket) {
    TransactionBucket["AVAILABLE"] = "available";
    TransactionBucket["LOCKED"] = "locked";
    TransactionBucket["OFF_LEDGER"] = "off_ledger";
})(TransactionBucket || (exports.TransactionBucket = TransactionBucket = {}));
var TransactionType;
(function (TransactionType) {
    TransactionType["DEPOSIT_CREDIT"] = "deposit_credit";
    TransactionType["DEPOSIT_PENDING"] = "deposit_pending";
    TransactionType["TRADE_RESERVE"] = "trade_reserve";
    TransactionType["TRADE_RELEASE"] = "trade_release";
    TransactionType["TRADE_SETTLED"] = "trade_settled";
    TransactionType["WITHDRAWAL_HOLD"] = "withdrawal_hold";
    TransactionType["WITHDRAWAL_RELEASE"] = "withdrawal_release";
    TransactionType["WITHDRAWAL_SETTLED"] = "withdrawal_settled";
    TransactionType["RECONCILIATION_ADJUSTMENT"] = "reconciliation_adjustment";
})(TransactionType || (exports.TransactionType = TransactionType = {}));
let Transaction = class Transaction {
};
exports.Transaction = Transaction;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], Transaction.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'entry_group_id' }),
    __metadata("design:type", String)
], Transaction.prototype, "entryGroupId", void 0);
__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ name: 'operation_id', unique: true }),
    __metadata("design:type", String)
], Transaction.prototype, "operationId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'user_id' }),
    __metadata("design:type", Number)
], Transaction.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, (user) => user.transactions, { nullable: true, onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", user_entity_1.User)
], Transaction.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'owner_type', type: 'enum', enum: TransactionOwnerType }),
    __metadata("design:type", String)
], Transaction.prototype, "ownerType", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], Transaction.prototype, "asset", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: LedgerDirection }),
    __metadata("design:type", String)
], Transaction.prototype, "direction", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: TransactionBucket }),
    __metadata("design:type", String)
], Transaction.prototype, "bucket", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: TransactionType }),
    __metadata("design:type", String)
], Transaction.prototype, "type", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { precision: 36, scale: 18 }),
    __metadata("design:type", String)
], Transaction.prototype, "amount", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'reference_id' }),
    __metadata("design:type", String)
], Transaction.prototype, "referenceId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'external_reference' }),
    __metadata("design:type", String)
], Transaction.prototype, "externalReference", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], Transaction.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], Transaction.prototype, "createdAt", void 0);
exports.Transaction = Transaction = __decorate([
    (0, typeorm_1.Entity)('transactions'),
    (0, typeorm_1.Index)(['entryGroupId']),
    (0, typeorm_1.Index)(['referenceId']),
    (0, typeorm_1.Index)(['userId', 'createdAt']),
    (0, typeorm_1.Index)(['externalReference'])
], Transaction);
//# sourceMappingURL=transaction.entity.js.map