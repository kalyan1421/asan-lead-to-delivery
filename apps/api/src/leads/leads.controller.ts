import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Lead, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import {
  AssignLeadDto,
  ChangeStatusDto,
  CreateLeadDto,
  ListLeadsQuery,
  UpdateLeadDto,
} from './leads.dto';
import { LeadsService } from './leads.service';

// CREATIVE has no lead access (TDD §7).
@ApiTags('leads')
@Roles(
  UserRole.ADMIN,
  UserRole.LEAD_MANAGER,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  @ApiOperation({ summary: 'List leads (role-scoped)' })
  list(@CurrentUser() user: AuthUser, @Query() q: ListLeadsQuery): Promise<Lead[]> {
    return this.leads.list(user, q);
  }

  @Get('board')
  @ApiOperation({ summary: 'Pipeline board — leads grouped by status' })
  board(@CurrentUser() user: AuthUser) {
    return this.leads.board(user);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Dashboard stats (due/overdue/new/converted)' })
  stats(@CurrentUser() user: AuthUser) {
    return this.leads.stats(user);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Lead> {
    return this.leads.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create lead (track mandatory; owner auto-assigned)' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateLeadDto): Promise<Lead> {
    return this.leads.create(user, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadDto,
  ): Promise<Lead> {
    return this.leads.update(user, id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change pipeline status' })
  changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ): Promise<Lead> {
    return this.leads.changeStatus(user, id, dto);
  }

  @Patch(':id/assign')
  @Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
  @ApiOperation({ summary: 'Reassign owner (ADMIN/LEAD_MANAGER)' })
  assign(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignLeadDto,
  ): Promise<Lead> {
    return this.leads.assign(user, id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    return this.leads.remove(user, id);
  }
}
