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
import { DmEngagement, SocialAccount, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import {
  CreateDmEngagementDto,
  CreateSocialAccountDto,
  UpdateDmEngagementDto,
  UpdateSocialAccountDto,
} from './dm.dto';
import { DmService } from './dm.service';

// DM delivery: ADMIN all · AD_MANAGER ads · SOCIAL_HANDLER social · CREATIVE view · LEAD_MANAGER view.
@ApiTags('delivery-dm')
@Roles(
  UserRole.ADMIN,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
  UserRole.CREATIVE,
  UserRole.LEAD_MANAGER,
)
@Controller('dm-engagements')
export class DmController {
  constructor(private readonly dm: DmService) {}

  @Get()
  list(@Query('clientId') clientId?: string) {
    return this.dm.list(clientId);
  }

  @Get('by-deal/:dealId')
  findByDeal(@Param('dealId', ParseUUIDPipe) dealId: string) {
    return this.dm.findByDeal(dealId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.dm.findOne(id);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.AD_MANAGER, UserRole.SOCIAL_HANDLER)
  @ApiOperation({ summary: 'Start a DM engagement for a DIGITAL_MARKETING deal' })
  create(@Body() dto: CreateDmEngagementDto): Promise<DmEngagement> {
    return this.dm.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.AD_MANAGER, UserRole.SOCIAL_HANDLER)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDmEngagementDto,
  ): Promise<DmEngagement> {
    return this.dm.update(id, dto);
  }

  @Get(':id/social-accounts')
  listSocial(@Param('id', ParseUUIDPipe) id: string): Promise<SocialAccount[]> {
    return this.dm.listSocialAccounts(id);
  }

  @Post(':id/social-accounts')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  addSocial(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSocialAccountDto,
  ): Promise<SocialAccount> {
    return this.dm.addSocialAccount(id, dto);
  }
}

@ApiTags('delivery-dm')
@Roles(
  UserRole.ADMIN,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
  UserRole.CREATIVE,
  UserRole.LEAD_MANAGER,
)
@Controller('social-accounts')
export class SocialAccountsController {
  constructor(private readonly dm: DmService) {}

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSocialAccountDto,
  ): Promise<SocialAccount> {
    return this.dm.updateSocialAccount(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.SOCIAL_HANDLER)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<{ id: string }> {
    return this.dm.removeSocialAccount(id);
  }
}
