import { CanActivate, ExecutionContext } from '@nestjs/common';
export declare class InternalAdminGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
