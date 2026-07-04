import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from './auth.types';
import { CurrentUser } from './current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  /** Returns the resolved app user for the presented Supabase token. */
  @Get('me')
  @ApiOperation({ summary: 'Current authenticated team member' })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
