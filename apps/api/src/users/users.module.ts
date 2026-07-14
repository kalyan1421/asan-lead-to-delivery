import { Module } from '@nestjs/common';
import { SupabaseAdminService } from '../common/supabase-admin.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, SupabaseAdminService],
  exports: [UsersService],
})
export class UsersModule {}
