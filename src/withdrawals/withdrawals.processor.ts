import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Queue, Worker } from 'bullmq';
import { WithdrawalsService } from './withdrawals.service';

export const WITHDRAWALS_QUEUE = 'WITHDRAWALS_QUEUE';

@Injectable()
export class WithdrawalsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WithdrawalsProcessor.name);
  private worker?: Worker;

  constructor(private readonly withdrawalsService: WithdrawalsService) {}

  onModuleInit() {
    if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
      this.logger.log('Withdrawal worker running in inline mode');
      return;
    }

    this.worker = new Worker(
      'withdrawals',
      async (job: Job<{ withdrawalId: string }>) => this.withdrawalsService.executeQueuedWithdrawal(job.data.withdrawalId),
      {
        connection: {
          host: process.env.REDIS_HOST ?? '127.0.0.1',
          port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
        },
        concurrency: Number.parseInt(process.env.WITHDRAWAL_WORKER_CONCURRENCY ?? '5', 10),
      },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        `Withdrawal job ${job?.id ?? 'unknown'} failed: ${error.message}`,
        error.stack,
      );
    });
  }

  async enqueue(queue: Queue, withdrawalId: string): Promise<void> {
    if ((process.env.QUEUE_INLINE_MODE ?? 'false') === 'true') {
      await this.withdrawalsService.executeQueuedWithdrawal(withdrawalId);
      return;
    }

    await queue.add(
      'process-withdrawal',
      { withdrawalId },
      {
        jobId: withdrawalId,
        attempts: Number.parseInt(process.env.WITHDRAWAL_JOB_ATTEMPTS ?? '5', 10),
        backoff: {
          type: 'exponential',
          delay: Number.parseInt(process.env.WITHDRAWAL_JOB_BACKOFF_MS ?? '5000', 10),
        },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
