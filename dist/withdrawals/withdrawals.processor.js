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
var WithdrawalsProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WithdrawalsProcessor = exports.WITHDRAWALS_QUEUE = void 0;
const common_1 = require("@nestjs/common");
const bullmq_1 = require("bullmq");
const withdrawals_service_1 = require("./withdrawals.service");
exports.WITHDRAWALS_QUEUE = 'WITHDRAWALS_QUEUE';
let WithdrawalsProcessor = WithdrawalsProcessor_1 = class WithdrawalsProcessor {
    constructor(withdrawalsService) {
        this.withdrawalsService = withdrawalsService;
        this.logger = new common_1.Logger(WithdrawalsProcessor_1.name);
    }
    onModuleInit() {
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            this.logger.log('Withdrawal worker running in inline mode');
            return;
        }
        this.worker = new bullmq_1.Worker('withdrawals', async (job) => this.withdrawalsService.executeQueuedWithdrawal(job.data.withdrawalId), {
            connection: {
                host: process.env.REDIS_HOST ?? '127.0.0.1',
                port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
            },
            concurrency: Number.parseInt(process.env.WITHDRAWAL_WORKER_CONCURRENCY ?? '5', 10),
        });
        this.worker.on('failed', (job, error) => {
            this.logger.error(`Withdrawal job ${job?.id ?? 'unknown'} failed: ${error.message}`, error.stack);
        });
    }
    async enqueue(queue, withdrawalId) {
        if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
            await this.withdrawalsService.executeQueuedWithdrawal(withdrawalId);
            return;
        }
        await queue.add('process-withdrawal', { withdrawalId }, {
            jobId: withdrawalId,
            attempts: Number.parseInt(process.env.WITHDRAWAL_JOB_ATTEMPTS ?? '5', 10),
            backoff: {
                type: 'exponential',
                delay: Number.parseInt(process.env.WITHDRAWAL_JOB_BACKOFF_MS ?? '5000', 10),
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
exports.WithdrawalsProcessor = WithdrawalsProcessor;
exports.WithdrawalsProcessor = WithdrawalsProcessor = WithdrawalsProcessor_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [withdrawals_service_1.WithdrawalsService])
], WithdrawalsProcessor);
//# sourceMappingURL=withdrawals.processor.js.map