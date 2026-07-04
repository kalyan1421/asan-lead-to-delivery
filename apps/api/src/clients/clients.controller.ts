import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Client, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { ClientsService } from './clients.service';
import { ConvertLeadDto, UpdateClientDto } from './clients.dto';

@ApiTags('clients')
@Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Post('convert/:leadId')
  @ApiOperation({ summary: 'Convert a lead → client (+ optional first deal)' })
  convert(
    @CurrentUser() user: AuthUser,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: ConvertLeadDto,
  ): Promise<Client> {
    return this.clients.convert(user, leadId, dto);
  }

  @Get()
  list() {
    return this.clients.list();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.clients.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
  ): Promise<Client> {
    return this.clients.update(id, dto);
  }
}
