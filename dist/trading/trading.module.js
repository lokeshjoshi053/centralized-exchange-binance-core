"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradingModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const bullmq_1 = require("bullmq");
const binance_module_1 = require("../binance/binance.module");
const trade_request_entity_1 = require("../entities/trade-request.entity");
const ledger_module_1 = require("../ledger/ledger.module");
const trading_controller_1 = require("./trading.controller");
const trading_processor_1 = require("./trading.processor");
const trading_service_1 = require("./trading.service");
let TradingModule = class TradingModule {
};
exports.TradingModule = TradingModule;
exports.TradingModule = TradingModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([trade_request_entity_1.TradeRequest]), binance_module_1.BinanceModule, ledger_module_1.LedgerModule],
        controllers: [trading_controller_1.TradingController],
        providers: [
            trading_service_1.TradingService,
            trading_processor_1.TradingProcessor,
            {
                provide: trading_processor_1.TRADES_QUEUE,
                useFactory: () => new bullmq_1.Queue('trades', {
                    connection: {
                        host: process.env.REDIS_HOST ?? '127.0.0.1',
                        port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
                    },
                }),
            },
        ],
        exports: [trading_service_1.TradingService],
    })
], TradingModule);
//# sourceMappingURL=trading.module.js.map