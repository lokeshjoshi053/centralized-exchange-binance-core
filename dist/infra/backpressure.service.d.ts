import { Queue } from 'bullmq';
import { RedisService } from './redis.service';
export declare class BackpressureService {
    private readonly redisService;
    private readonly tradeThreshold;
    private readonly withdrawalThreshold;
    constructor(redisService: RedisService);
    ensureQueueCapacity(kind: 'trade' | 'withdrawal', queue: Queue): Promise<void>;
}
