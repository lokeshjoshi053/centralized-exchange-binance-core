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
exports.TradeRequest = exports.TradeRouteType = exports.TradeRequestStatus = void 0;
const typeorm_1 = require("typeorm");
const user_entity_1 = require("./user.entity");
var TradeRequestStatus;
(function (TradeRequestStatus) {
    TradeRequestStatus["RESERVED"] = "reserved";
    TradeRequestStatus["EXECUTING"] = "executing";
    TradeRequestStatus["FILLED"] = "filled";
    TradeRequestStatus["PARTIALLY_FILLED"] = "partially_filled";
    TradeRequestStatus["FAILED"] = "failed";
    TradeRequestStatus["RECONCILING"] = "reconciling";
})(TradeRequestStatus || (exports.TradeRequestStatus = TradeRequestStatus = {}));
var TradeRouteType;
(function (TradeRouteType) {
    TradeRouteType["DIRECT"] = "direct";
    TradeRouteType["BRIDGE_USDT"] = "bridge_usdt";
})(TradeRouteType || (exports.TradeRouteType = TradeRouteType = {}));
let TradeRequest = class TradeRequest {
};
exports.TradeRequest = TradeRequest;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], TradeRequest.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id' }),
    __metadata("design:type", Number)
], TradeRequest.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, (user) => user.tradeRequests, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", user_entity_1.User)
], TradeRequest.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'client_request_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "clientRequestId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'from_asset' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "fromAsset", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'to_asset' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "toAsset", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { name: 'requested_amount', precision: 36, scale: 18 }),
    __metadata("design:type", String)
], TradeRequest.prototype, "requestedAmount", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { name: 'reserved_amount', precision: 36, scale: 18 }),
    __metadata("design:type", String)
], TradeRequest.prototype, "reservedAmount", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { name: 'executed_spent_amount', precision: 36, scale: 18, default: '0' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "executedSpentAmount", void 0);
__decorate([
    (0, typeorm_1.Column)('decimal', { name: 'executed_received_amount', precision: 36, scale: 18, default: '0' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "executedReceivedAmount", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: TradeRouteType }),
    __metadata("design:type", String)
], TradeRequest.prototype, "route", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: TradeRequestStatus, default: TradeRequestStatus.RESERVED }),
    __metadata("design:type", String)
], TradeRequest.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'primary_symbol' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "primarySymbol", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'secondary_symbol' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "secondarySymbol", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'primary_client_order_id', unique: true }),
    __metadata("design:type", String)
], TradeRequest.prototype, "primaryClientOrderId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'secondary_client_order_id', unique: true }),
    __metadata("design:type", String)
], TradeRequest.prototype, "secondaryClientOrderId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'primary_order_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "primaryOrderId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'secondary_order_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "secondaryOrderId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'reserve_entry_group_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "reserveEntryGroupId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'release_entry_group_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "releaseEntryGroupId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'settlement_entry_group_id' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "settlementEntryGroupId", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true, name: 'failure_reason' }),
    __metadata("design:type", String)
], TradeRequest.prototype, "failureReason", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], TradeRequest.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], TradeRequest.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], TradeRequest.prototype, "updatedAt", void 0);
exports.TradeRequest = TradeRequest = __decorate([
    (0, typeorm_1.Entity)('trade_requests'),
    (0, typeorm_1.Index)(['userId', 'clientRequestId'], { unique: true })
], TradeRequest);
//# sourceMappingURL=trade-request.entity.js.map