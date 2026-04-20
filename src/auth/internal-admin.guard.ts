import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class InternalAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const configuredToken = process.env.INTERNAL_ADMIN_TOKEN;
    if (!configuredToken) {
      throw new UnauthorizedException('Internal admin token is not configured');
    }

    const request = context.switchToHttp().getRequest();
    const providedToken = request.headers['x-internal-admin-token'];
    if (providedToken !== configuredToken) {
      throw new UnauthorizedException('Invalid internal admin token');
    }

    return true;
  }
}
