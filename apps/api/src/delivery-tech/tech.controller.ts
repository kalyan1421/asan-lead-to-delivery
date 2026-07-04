import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TechProject, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { CreateTechProjectDto, UpdateTechProjectDto } from './tech.dto';
import { TechService } from './tech.service';

// Tech delivery: ADMIN all, LEAD_MANAGER view (TDD §7).
@ApiTags('delivery-tech')
@Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
@Controller('tech-projects')
export class TechController {
  constructor(private readonly tech: TechService) {}

  @Get()
  list(@Query('clientId') clientId?: string) {
    return this.tech.list(clientId);
  }

  @Get('by-deal/:dealId')
  findByDeal(@Param('dealId', ParseUUIDPipe) dealId: string) {
    return this.tech.findByDeal(dealId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TechProject> {
    return this.tech.findOne(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Start tech delivery for a TECH deal' })
  create(@Body() dto: CreateTechProjectDto): Promise<TechProject> {
    return this.tech.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTechProjectDto,
  ): Promise<TechProject> {
    return this.tech.update(id, dto);
  }
}
