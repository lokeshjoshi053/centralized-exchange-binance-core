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
exports.BinanceLimiterService = void 0;
const common_1 = require("@nestjs/common");
const redis_service_1 = require("./redis.service");
let BinanceLimiterService = class BinanceLimiterService {
    constructor(redisService) {
        this.redisService = redisService;
        this.weightLimit = Number.parseInt(process.env.BINANCE_WEIGHT_LIMIT_PER_MINUTE ?? '1100', 10);
        this.circuitFailures = Number.parseInt(process.env.BINANCE_CIRCUIT_BREAKER_FAILURES ?? '10', 10);
        this.circuitOpenSeconds = Number.parseInt(process.env.BINANCE_CIRCUIT_BREAKER_OPEN_SECONDS ?? '30', 10);
    }
    async consume(weight) {
        const redis = this.redisService.getClient();
        const open = await redis.get('binance:circuit:open');
        if (open) {
            throw new common_1.ServiceUnavailableException('Binance circuit breaker is open');
        }
        const windowKey = `binance:weight:${Math.floor(Date.now() / 60000)}`;
        const current = await redis.incrBy(windowKey, weight);
        if (current === weight) {
            await redis.expire(windowKey, 70);
        }
        if (current > this.weightLimit) {
            await redis.decrBy(windowKey, weight);
            throw new common_1.ServiceUnavailableException('Binance global rate limit reached');
        }
    }
    async recordFailure() {
        const redis = this.redisService.getClient();
        const count = await redis.incr('binance:circuit:failures');
        if (count === 1) {
            await redis.expire('binance:circuit:failures', this.circuitOpenSeconds);
        }
        if (count >= this.circuitFailures) {
            await redis.set('binance:circuit:open', '1', { EX: this.circuitOpenSeconds });
            await redis.del('binance:circuit:failures');
        }
    }
    async recordSuccess() {
        const redis = this.redisService.getClient();
        await redis.del('binance:circuit:failures');
        await redis.del('binance:circuit:open');
    }
};
exports.BinanceLimiterService = BinanceLimiterService;
exports.BinanceLimiterService = BinanceLimiterService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [redis_service_1.RedisService])
], BinanceLimiterService);
//# sourceMappingURL=binance-limiter.service.js.map