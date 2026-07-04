import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RolesGuard } from './roles.guard';
import { SupabaseAuthGuard } from './supabase-auth.guard';
import { SupabaseTokenService } from './supabase-token.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    SupabaseTokenService,
    AuthService,
    // Order matters: authenticate first, then check roles.
    { provide: APP_GUARD, useClass: SupabaseAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [SupabaseTokenService, AuthService],
})
export class AuthModule {}
