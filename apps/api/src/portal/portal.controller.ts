import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { PortalService } from './portal.service';

// Buyer portal — CLIENT role only (Phase 4).
@ApiTags('portal')
@Roles(UserRole.CLIENT)
@Controller('portal')
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('me')
  @ApiOperation({ summary: "The client's own record + deals + SOWs" })
  me(@CurrentUser() user: AuthUser) {
    return this.portal.me(user);
  }

  @Get('sow/:id/download')
  @ApiOperation({ summary: 'Signed download URL for one of my SOWs' })
  download(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ downloadUrl: string }> {
    return this.portal.downloadSow(user, id);
  }
}
