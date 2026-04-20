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
exports.TradingController = void 0;
const common_1 = require("@nestjs/common");
const mock_auth_guard_1 = require("../auth/mock-auth.guard");
const current_user_id_decorator_1 = require("../common/decorators/current-user-id.decorator");
const buy_order_dto_1 = require("./dto/buy-order.dto");
const convert_dto_1 = require("./dto/convert.dto");
const sell_order_dto_1 = require("./dto/sell-order.dto");
const trading_service_1 = require("./trading.service");
let TradingController = class TradingController {
    constructor(tradingService) {
        this.tradingService = tradingService;
    }
    buy(userId, dto) {
        return this.tradingService.buy(userId, dto.baseAsset, dto.quoteAsset, dto.quoteAmount, dto.clientRequestId);
    }
    sell(userId, dto) {
        return this.tradingService.sell(userId, dto.baseAsset, dto.quoteAsset, dto.baseAmount, dto.clientRequestId);
    }
    convert(userId, dto) {
        return this.tradingService.convert(userId, dto.fromAsset, dto.toAsset, dto.fromAmount, dto.clientRequestId);
    }
};
exports.TradingController = TradingController;
__decorate([
    (0, common_1.Post)('buy'),
    __param(0, (0, current_user_id_decorator_1.CurrentUserId)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, buy_order_dto_1.BuyOrderDto]),
    __metadata("design:returntype", void 0)
], TradingController.prototype, "buy", null);
__decorate([
    (0, common_1.Post)('sell'),
    __param(0, (0, current_user_id_decorator_1.CurrentUserId)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, sell_order_dto_1.SellOrderDto]),
    __metadata("design:returntype", void 0)
], TradingController.prototype, "sell", null);
__decorate([
    (0, common_1.Post)('convert'),
    __param(0, (0, current_user_id_decorator_1.CurrentUserId)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, convert_dto_1.ConvertDto]),
    __metadata("design:returntype", void 0)
], TradingController.prototype, "convert", null);
exports.TradingController = TradingController = __decorate([
    (0, common_1.Controller)('trading'),
    (0, common_1.UseGuards)(mock_auth_guard_1.MockAuthGuard),
    __metadata("design:paramtypes", [trading_service_1.TradingService])
], TradingController);
//# sourceMappingURL=trading.controller.js.map