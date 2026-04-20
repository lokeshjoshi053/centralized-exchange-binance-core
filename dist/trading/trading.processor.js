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
var TradingProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradingProcessor = exports.TRADES_QUEUE = void 0;
const common_1 = require("@nestjs/common");
const bullmq_1 = require("bullmq");
const trading_service_1 = require("./trading.service");
exports.TRADES_QUEUE = 'TRADES_QUEUE';
let TradingProcessor = TradingProcessor_1 = class TradingProcessor {
    constructor(tradingService) {
        this.tradingService = tradingService;
        this.logger = new common_1.Logger(TradingProcessor_1.name);
    }
    onModuleInit() {
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            this.logger.log('Trade worker running in inline mode');
            return;
        }
        this.worker = new bullmq_1.Worker('trades', async (job) => this.tradingService.executeTradeRequest(job.data.tradeRequestId), {
            connection: {
                host: process.env.REDIS_HOST ?? '127.0.0.1',
                port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
            },
            concurrency: Number.parseInt(process.env.TRADE_WORKER_CONCURRENCY ?? '10', 10),
        });
        this.worker.on('failed', (job, error) => {
            this.logger.error(`Trade job ${job?.id ?? 'unknown'} failed: ${error.message}`, error.stack);
        });
    }
    async enqueue(queue, tradeRequestId) {
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            await this.tradingService.executeTradeRequest(tradeRequestId);
            return;
        }
        await queue.add('process-trade', { tradeRequestId }, {
            jobId: tradeRequestId,
            attempts: Number.parseInt(process.env.TRADE_JOB_ATTEMPTS ?? '5', 10),
            backoff: {
                type: 'exponential',
                delay: Number.parseInt(process.env.TRADE_JOB_BACKOFF_MS ?? '3000', 10),
            },
            removeOnComplete: 1000,
            removeOnFail: 5000,
        });
    }
    async onModuleDestroy() {
        if (this.worker) {
            await this.worker.close();
        }
    }
};
exports.TradingProcessor = TradingProcessor;
exports.TradingProcessor = TradingProcessor = TradingProcessor_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [trading_service_1.TradingService])
], TradingProcessor);
//# sourceMappingURL=trading.processor.js.map