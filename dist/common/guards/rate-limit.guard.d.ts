import { CanActivate, ExecutionContext } from '@nestjs/common';
import { RedisService } from '../../infra/redis.service';
export declare class RateLimitGuard implements CanActivate {
    private readonly redisService;
    private readonly ttlMs;
    private readonly maxRequests;
    constructor(redisService: RedisService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
