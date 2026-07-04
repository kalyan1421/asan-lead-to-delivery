import { Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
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
}
