"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const schedule_1 = require("@nestjs/schedule");
const typeorm_1 = require("@nestjs/typeorm");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const auth_module_1 = require("./auth/auth.module");
const binance_module_1 = require("./binance/binance.module");
const rate_limit_guard_1 = require("./common/guards/rate-limit.guard");
const database_config_1 = require("./config/database.config");
const env_validation_1 = require("./config/env.validation");
const deposits_module_1 = require("./deposits/deposits.module");
const infra_module_1 = require("./infra/infra.module");
const jobs_module_1 = require("./jobs/jobs.module");
const ledger_module_1 = require("./ledger/ledger.module");
const trading_module_1 = require("./trading/trading.module");
const users_module_1 = require("./users/users.module");
const wallet_module_1 = require("./wallet/wallet.module");
const withdrawals_module_1 = require("./withdrawals/withdrawals.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true, validate: env_validation_1.validateEnv }),
            infra_module_1.InfraModule,
            schedule_1.ScheduleModule.forRoot(),
            typeorm_1.TypeOrmModule.forRoot(database_config_1.databaseConfig),
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            wallet_module_1.WalletModule,
            ledger_module_1.LedgerModule,
            binance_module_1.BinanceModule,
            deposits_module_1.DepositsModule,
            trading_module_1.TradingModule,
            withdrawals_module_1.WithdrawalsModule,
            jobs_module_1.JobsModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [
            app_service_1.AppService,
            {
                provide: core_1.APP_GUARD,
                useClass: rate_limit_guard_1.RateLimitGuard,
            },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map