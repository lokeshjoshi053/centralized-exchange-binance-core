"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepositsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const binance_module_1 = require("../binance/binance.module");
const deposit_address_entity_1 = require("../entities/deposit-address.entity");
const deposit_entity_1 = require("../entities/deposit.entity");
const ledger_module_1 = require("../ledger/ledger.module");
const deposits_controller_1 = require("./deposits.controller");
const deposits_service_1 = require("./deposits.service");
let DepositsModule = class DepositsModule {
};
exports.DepositsModule = DepositsModule;
exports.DepositsModule = DepositsModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([deposit_address_entity_1.DepositAddress, deposit_entity_1.Deposit]), binance_module_1.BinanceModule, ledger_module_1.LedgerModule],
        controllers: [deposits_controller_1.DepositsController],
        providers: [deposits_service_1.DepositsService],
        exports: [deposits_service_1.DepositsService],
    })
], DepositsModule);
//# sourceMappingURL=deposits.module.js.map