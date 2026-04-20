"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WithdrawalsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const bullmq_1 = require("bullmq");
const auth_module_1 = require("../auth/auth.module");
const binance_module_1 = require("../binance/binance.module");
const withdrawal_request_entity_1 = require("../entities/withdrawal-request.entity");
const ledger_module_1 = require("../ledger/ledger.module");
const users_module_1 = require("../users/users.module");
const wallet_module_1 = require("../wallet/wallet.module");
const withdrawals_controller_1 = require("./withdrawals.controller");
const withdrawals_processor_1 = require("./withdrawals.processor");
const withdrawals_service_1 = require("./withdrawals.service");
let WithdrawalsModule = class WithdrawalsModule {
};
exports.WithdrawalsModule = WithdrawalsModule;
exports.WithdrawalsModule = WithdrawalsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([withdrawal_request_entity_1.WithdrawalRequest]),
            auth_module_1.AuthModule,
            binance_module_1.BinanceModule,
            ledger_module_1.LedgerModule,
            users_module_1.UsersModule,
            wallet_module_1.WalletModule,
        ],
        controllers: [withdrawals_controller_1.WithdrawalsController],
        providers: [
            withdrawals_service_1.WithdrawalsService,
            withdrawals_processor_1.WithdrawalsProcessor,
            {
                provide: withdrawals_processor_1.WITHDRAWALS_QUEUE,
                useFactory: () => new bullmq_1.Queue('withdrawals', {
                    connection: {
                        host: process.env.REDIS_HOST ?? '127.0.0.1',
                        port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
                    },
                }),
            },
        ],
    })
], WithdrawalsModule);
//# sourceMappingURL=withdrawals.module.js.map