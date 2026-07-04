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
import { CalendarEntry, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import {
  CalendarStatusDto,
  CreateCalendarEntryDto,
  ListCalendarQuery,
  UpdateCalendarEntryDto,
} from './calendar.dto';
import { CalendarService } from './calendar.service';

// Calendar: ADMIN all · SOCIAL_HANDLER edit · CREATIVE status only · AD_MANAGER/LEAD_MANAGER view.
// LEAD_MANAGER gets read (list/findOne) only — the write routes below re-declare @Roles
// without it, and method-level roles override the class list (see RolesGuard).
@ApiTags('calendar')
@Roles(
  UserRole.ADMIN,
  UserRole.SOCIAL_HANDLER,
  UserRole.CREATIVE,
  UserRole.AD_MANAGER,
  UserRole.LEAD_MANAGER,
)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  @ApiOperation({ summary: 'List calendar entries (filterable)' })
  list(@Query() q: ListCalendarQuery) {
    return this.calendar.list(q);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CalendarEntry> {
    return this.calendar.findOne(id);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  create(@Body() dto: CreateCalendarEntryDto): Promise<CalendarEntry> {
    return this.calendar.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarEntryDto,
  ): Promise<CalendarEntry> {
    return this.calendar.update(id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER, UserRole.CREATIVE)
  @ApiOperation({ summary: 'Move a post through production status' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CalendarStatusDto,
  ): Promise<CalendarEntry> {
    return this.calendar.setStatus(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.calendar.remove(id);
  }
}
