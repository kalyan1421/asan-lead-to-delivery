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
import { Deal, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { DealsService } from './deals.service';
import {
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
}
