import { Module } from '@nestjs/common';
import { InternalAdminGuard } from './internal-admin.guard';
import { MockAuthGuard } from './mock-auth.guard';

@Module({
  providers: [MockAuthGuard, InternalAdminGuard],
  exports: [MockAuthGuard, InternalAdminGuard],
})
export class AuthModule {}
