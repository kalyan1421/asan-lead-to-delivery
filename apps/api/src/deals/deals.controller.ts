import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Deal, ProjectMember, ProjectRole, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { DealsService } from './deals.service';
import {
  AssignTeamMemberDto,
  CreateDealDto,
  DealStatusDto,
  QuotationStatusDto,
  UpdateDealDto,
} from './deals.dto';

@ApiTags('deals')
@Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
@Controller('deals')
export class DealsController {
  constructor(private readonly deals: DealsService) {}

  @Get()
  list(@Query('clientId') clientId?: string) {
    return this.deals.list(clientId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.deals.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateDealDto): Promise<Deal> {
    return this.deals.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDealDto,
  ): Promise<Deal> {
    return this.deals.update(id, dto);
  }

  @Patch(':id/quotation')
  @ApiOperation({ summary: 'Set quotation status' })
  setQuotation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuotationStatusDto,
  ): Promise<Deal> {
    return this.deals.setQuotation(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set deal status (open/won/lost)' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DealStatusDto,
  ): Promise<Deal> {
    return this.deals.setStatus(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.deals.remove(id);
  }

  @Get(':id/team')
  @ApiOperation({ summary: 'List the 4 project-role assignments for this deal' })
  getTeam(@Param('id', ParseUUIDPipe) id: string): Promise<ProjectMember[]> {
    return this.deals.getTeam(id);
  }

  @Put(':id/team/:role')
  @ApiOperation({ summary: 'Assign (or replace) the person filling a role slot' })
  assignTeamMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('role', new ParseEnumPipe(ProjectRole)) role: ProjectRole,
    @Body() dto: AssignTeamMemberDto,
  ): Promise<ProjectMember> {
    return this.deals.assignTeamMember(id, role, dto);
  }

  @Delete(':id/team/:role')
  @ApiOperation({ summary: 'Unassign a role slot' })
  unassignTeamMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('role', new ParseEnumPipe(ProjectRole)) role: ProjectRole,
  ): Promise<{ dealId: string; role: ProjectRole }> {
    return this.deals.unassignTeamMember(id, role);
  }
}
