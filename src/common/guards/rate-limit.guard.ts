import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { RedisService } from '../../infra/redis.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly ttlMs = Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '60000', 10);
  private readonly maxRequests = Number.parseInt(process.env.RATE_LIMIT_MAX ?? '120', 10);

  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const ip = request.ip ?? request.headers['x-forwarded-for'] ?? 'unknown';
    const userId = request.user?.id ? `user:${request.user.id}` : 'anonymous';
    const key = `rate-limit:${userId}:${ip}:${Math.floor(Date.now() / this.ttlMs)}`;
    const redis = this.redisService.getClient();
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, Math.ceil(this.ttlMs / 1000));
    }

    if (count > this.maxRequests) {
      throw new HttpException('Rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}
