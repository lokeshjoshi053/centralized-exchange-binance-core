import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { RedisService } from './redis.service';

@Injectable()
export class BinanceLimiterService {
  private readonly weightLimit = Number.parseInt(process.env.BINANCE_WEIGHT_LIMIT_PER_MINUTE ?? '1100', 10);
  private readonly circuitFailures = Number.parseInt(
    process.env.BINANCE_CIRCUIT_BREAKER_FAILURES ?? '10',
    10,
  );
  private readonly circuitOpenSeconds = Number.parseInt(
    process.env.BINANCE_CIRCUIT_BREAKER_OPEN_SECONDS ?? '30',
    10,
  );

  constructor(private readonly redisService: RedisService) {}

  async consume(weight: number): Promise<void> {
    const redis = this.redisService.getClient();
    const open = await redis.get('binance:circuit:open');
    if (open) {
      throw new ServiceUnavailableException('Binance circuit breaker is open');
    }

    const windowKey = `binance:weight:${Math.floor(Date.now() / 60000)}`;
    const current = await redis.incrBy(windowKey, weight);
    if (current === weight) {
      await redis.expire(windowKey, 70);
    }

    if (current > this.weightLimit) {
      await redis.decrBy(windowKey, weight);
      throw new ServiceUnavailableException('Binance global rate limit reached');
    }
  }

  async recordFailure(): Promise<void> {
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

  async recordSuccess(): Promise<void> {
    const redis = this.redisService.getClient();
    await redis.del('binance:circuit:failures');
    await redis.del('binance:circuit:open');
  }
}
