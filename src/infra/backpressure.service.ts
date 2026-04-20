import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { RedisService } from './redis.service';

@Injectable()
export class BackpressureService {
  private readonly tradeThreshold = Number.parseInt(process.env.TRADE_QUEUE_MAX_DEPTH ?? '1000', 10);
  private readonly withdrawalThreshold = Number.parseInt(
    process.env.WITHDRAWAL_QUEUE_MAX_DEPTH ?? '500',
    10,
  );

  constructor(private readonly redisService: RedisService) {}

  async ensureQueueCapacity(kind: 'trade' | 'withdrawal', queue: Queue): Promise<void> {
    const counts = await queue.getJobCounts('waiting', 'active', 'delayed');
    const depth = (counts.waiting ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0);
    const threshold = kind === 'trade' ? this.tradeThreshold : this.withdrawalThreshold;

    if (depth > threshold) {
      await this.redisService.getClient().set(`backpressure:${kind}`, '1', { EX: 30 });
      throw new ServiceUnavailableException(`${kind} queue is overloaded`);
    }

    await this.redisService.getClient().del(`backpressure:${kind}`);
  }
}
