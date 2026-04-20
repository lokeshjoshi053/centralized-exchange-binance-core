import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class MockAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const allowMockAuth = (process.env.ALLOW_MOCK_AUTH ?? 'true').toLowerCase() === 'true';
    if (!allowMockAuth) {
      throw new InternalServerErrorException('Mock auth is disabled in this environment');
    }

    const request = context.switchToHttp().getRequest();
    const userId = request.headers['x-user-id'];

    if (!userId) {
      throw new UnauthorizedException('Provide x-user-id header');
    }

    const parsedUserId = Number(userId);
    if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
      throw new UnauthorizedException('x-user-id must be a positive integer');
    }

    request.user = { id: parsedUserId };
    return true;
  }
}
