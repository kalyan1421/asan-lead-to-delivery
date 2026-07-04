import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SowDoc, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { GenerateSowDto } from './sow.dto';
import { SowService } from './sow.service';

@ApiTags('sow')
@Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
@Controller()
export class SowController {
  constructor(private readonly sow: SowService) {}

  @Post('deals/:dealId/sow')
  @ApiOperation({ summary: 'Generate a versioned SOW .docx for a deal' })
  generate(
    @CurrentUser() user: AuthUser,
    @Param('dealId', ParseUUIDPipe) dealId: string,
    @Body() dto: GenerateSowDto,
  ): Promise<{ id: string; version: number; downloadUrl: string }> {
    return this.sow.generate(user, dealId, dto);
  }

  @Get('deals/:dealId/sow')
  @ApiOperation({ summary: 'List SOW versions for a deal' })
  list(@Param('dealId', ParseUUIDPipe) dealId: string): Promise<SowDoc[]> {
    return this.sow.listForDeal(dealId);
  }

  @Get('sow/:id/download')
  @ApiOperation({ summary: 'Get a signed download URL for a SOW' })
  download(@Param('id', ParseUUIDPipe) id: string): Promise<{ downloadUrl: string }> {
    return this.sow.download(id);
  }
}
