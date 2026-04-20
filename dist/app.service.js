"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppService = void 0;
const common_1 = require("@nestjs/common");
const assets_1 = require("./common/constants/assets");
let AppService = class AppService {
    getHealth() {
        return {
            name: 'crypto-exchange-mvp',
            status: 'ok',
            supportedAssets: assets_1.SUPPORTED_ASSETS,
            queueMode: (process.env.QUEUE_INLINE_MODE ?? 'false') === 'true' ? 'inline' : 'bullmq',
            binanceMode: (process.env.BINANCE_MOCK_MODE ?? '').toLowerCase() === 'true' ||
                !process.env.BINANCE_API_KEY ||
                !process.env.BINANCE_API_SECRET
                ? 'mock'
                : 'live',
        };
    }
};
exports.AppService = AppService;
exports.AppService = AppService = __decorate([
    (0, common_1.Injectable)()
], AppService);
//# sourceMappingURL=app.service.js.map