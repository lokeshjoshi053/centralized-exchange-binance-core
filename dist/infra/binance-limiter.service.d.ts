import { RedisService } from './redis.service';
export declare class BinanceLimiterService {
    private readonly redisService;
    private readonly weightLimit;
    private readonly circuitFailures;
    private readonly circuitOpenSeconds;
    constructor(redisService: RedisService);
    consume(weight: number): Promise<void>;
    recordFailure(): Promise<void>;
    recordSuccess(): Promise<void>;
}
