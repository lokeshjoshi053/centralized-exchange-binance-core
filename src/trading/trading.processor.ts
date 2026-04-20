import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Queue, Worker } from 'bullmq';
import { TradingService } from './trading.service';

export const TRADES_QUEUE = 'TRADES_QUEUE';

@Injectable()
export class TradingProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TradingProcessor.name);
  private worker?: Worker;

  constructor(private readonly tradingService: TradingService) {}

  onModuleInit(): void {
    if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
      this.logger.log('Trade worker running in inline mode');
      return;
    }

    this.worker = new Worker(
      'trades',
      async (job: Job<{ tradeRequestId: string }>) =>
        this.tradingService.executeTradeRequest(job.data.tradeRequestId),
      {
        connection: {
          host: process.env.REDIS_HOST ?? '127.0.0.1',
          port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
        },
        concurrency: Number.parseInt(process.env.TRADE_WORKER_CONCURRENCY ?? '10', 10),
      },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.error(`Trade job ${job?.id ?? 'unknown'} failed: ${error.message}`, error.stack);
    });
  }

  async enqueue(queue: Queue, tradeRequestId: string): Promise<void> {
    if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
      await this.tradingService.executeTradeRequest(tradeRequestId);
      return;
    }

    await queue.add(
      'process-trade',
      { tradeRequestId },
      {
        jobId: tradeRequestId,
        attempts: Number.parseInt(process.env.TRADE_JOB_ATTEMPTS ?? '5', 10),
        backoff: {
          type: 'exponential',
          delay: Number.parseInt(process.env.TRADE_JOB_BACKOFF_MS ?? '3000', 10),
        },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
