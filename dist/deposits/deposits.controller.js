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
exports.DepositsController = void 0;
const common_1 = require("@nestjs/common");
const internal_admin_guard_1 = require("../auth/internal-admin.guard");
const mock_auth_guard_1 = require("../auth/mock-auth.guard");
const current_user_id_decorator_1 = require("../common/decorators/current-user-id.decorator");
const assets_1 = require("../common/constants/assets");
const deposits_service_1 = require("./deposits.service");
let DepositsController = class DepositsController {
    constructor(depositsService) {
        this.depositsService = depositsService;
    }
    async createDepositAddress(userId, asset) {
        if (!(0, assets_1.isSupportedAsset)(asset)) {
            throw new common_1.BadRequestException(`Unsupported asset ${asset}`);
        }
        return this.depositsService.getOrCreateAddress(userId, asset);
    }
    sync() {
        return this.depositsService.syncDeposits();
    }
};
exports.DepositsController = DepositsController;
__decorate([
    (0, common_1.Post)('addresses/:asset'),
    (0, common_1.UseGuards)(mock_auth_guard_1.MockAuthGuard),
    __param(0, (0, current_user_id_decorator_1.CurrentUserId)()),
    __param(1, (0, common_1.Param)('asset')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String]),
    __metadata("design:returntype", Promise)
], DepositsController.prototype, "createDepositAddress", null);
__decorate([
    (0, common_1.Get)('sync'),
    (0, common_1.UseGuards)(internal_admin_guard_1.InternalAdminGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DepositsController.prototype, "sync", null);
exports.DepositsController = DepositsController = __decorate([
    (0, common_1.Controller)('deposits'),
    __metadata("design:paramtypes", [deposits_service_1.DepositsService])
], DepositsController);
//# sourceMappingURL=deposits.controller.js.map