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
exports.BackpressureService = void 0;
const common_1 = require("@nestjs/common");
const redis_service_1 = require("./redis.service");
let BackpressureService = class BackpressureService {
    constructor(redisService) {
        this.redisService = redisService;
        this.tradeThreshold = Number.parseInt(process.env.TRADE_QUEUE_MAX_DEPTH ?? '1000', 10);
        this.withdrawalThreshold = Number.parseInt(process.env.WITHDRAWAL_QUEUE_MAX_DEPTH ?? '500', 10);
    }
    async ensureQueueCapacity(kind, queue) {
        const counts = await queue.getJobCounts('waiting', 'active', 'delayed');
        const depth = (counts.waiting ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0);
        const threshold = kind === 'trade' ? this.tradeThreshold : this.withdrawalThreshold;
        if (depth > threshold) {
            await this.redisService.getClient().set(`backpressure:${kind}`, '1', { EX: 30 });
            throw new common_1.ServiceUnavailableException(`${kind} queue is overloaded`);
        }
        await this.redisService.getClient().del(`backpressure:${kind}`);
    }
};
exports.BackpressureService = BackpressureService;
exports.BackpressureService = BackpressureService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [redis_service_1.RedisService])
], BackpressureService);
//# sourceMappingURL=backpressure.service.js.map