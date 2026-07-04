import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Notification } from '@prisma/client';
import { CurrentUser } from '../auth/current-user.decorator';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'My notifications' })
  list(
    @CurrentUser('id') userId: string,
    @Query('unread') unread?: string,
  ): Promise<Notification[]> {
    return this.notifications.listForUser(userId, unread === 'true');
  }

  @Get('unread-count')
  async unreadCount(
    @CurrentUser('id') userId: string,
  ): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(userId) };
  }

  @Post(':id/read')
  read(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ count: number }> {
    return this.notifications.markRead(userId, id);
  }

  @Post('read-all')
  readAll(@CurrentUser('id') userId: string): Promise<{ count: number }> {
    return this.notifications.markAllRead(userId);
  }
}
