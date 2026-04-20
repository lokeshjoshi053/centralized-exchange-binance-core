import { Global, Module } from '@nestjs/common';
import { BackpressureService } from './backpressure.service';
import { BinanceLimiterService } from './binance-limiter.service';
import { MetricsService } from './metrics.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService, MetricsService, BackpressureService, BinanceLimiterService],
  exports: [RedisService, MetricsService, BackpressureService, BinanceLimiterService],
})
export class InfraModule {}
