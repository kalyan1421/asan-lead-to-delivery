import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Followup, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { ActivityQuery, ActivityReport, CreateFollowupDto } from './followups.dto';
import { FollowupsService } from './followups.service';

@ApiTags('followups')
@Roles(
  UserRole.ADMIN,
  UserRole.LEAD_MANAGER,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
  UserRole.TELECALLER,
)
@Controller('followups')
export class FollowupsController {
  constructor(private readonly followups: FollowupsService) {}

  @Get('activity')
  @ApiOperation({
    summary: 'Day-wise activity feed — calls logged and status moves, per person',
  })
  activity(
    @CurrentUser() user: AuthUser,
    @Query() q: ActivityQuery,
  ): Promise<ActivityReport> {
    return this.followups.activity(user, q);
  }

  @Get()
  @ApiOperation({ summary: 'Timeline for a lead' })
  list(
    @CurrentUser() user: AuthUser,
    @Query('leadId') leadId: string,
  ): Promise<Followup[]> {
    return this.followups.listForLead(user, leadId);
  }

  @Post()
  @ApiOperation({ summary: 'Log a follow-up' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateFollowupDto,
  ): Promise<Followup> {
    return this.followups.create(user, dto);
  }
}
