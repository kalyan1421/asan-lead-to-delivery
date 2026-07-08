import {
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { RemindersService } from './reminders.service';

@ApiTags('reminders')
@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get('mine')
  @ApiOperation({ summary: 'My pending reminders' })
  mine(@CurrentUser() user: AuthUser) {
    return this.reminders.listMine(user);
  }

  @Patch(':id/done')
  done(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ count: number }> {
    return this.reminders.markDone(user, id);
  }

  /**
   * Daily reminder scan. Not user-authenticated (no Supabase JWT) — it is invoked
   * by Supabase pg_cron, so it is gated on a shared secret in the `x-cron-secret`
   * header instead. Set REMINDER_SCAN_SECRET on the API and in the cron job.
   */
  @Public()
  @Post('scan')
  @ApiOperation({ summary: 'Run the daily reminder scan (cron-triggered)' })
  async scan(
    @Headers('x-cron-secret') secret?: string,
  ): Promise<{ due: number; notified: number }> {
    const expected = process.env.REMINDER_SCAN_SECRET;
    if (!expected || secret !== expected) {
      throw new ForbiddenException('Invalid or missing cron secret');
    }
    return this.reminders.runScan();
  }
}
