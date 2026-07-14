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
import { User, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import {
  CreateUserDto,
  SetActiveDto,
  SetClientDto,
  SetPasswordDto,
  UpdateMeDto,
  UpdateRoleDto,
  UpdateUserDetailsDto,
} from './users.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'My profile' })
  me(@CurrentUser('id') id: string): Promise<User> {
    return this.users.findOne(id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update my profile' })
  updateMe(
    @CurrentUser('id') id: string,
    @Body() dto: UpdateMeDto,
  ): Promise<User> {
    return this.users.updateProfile(id, dto.fullName);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.LEAD_MANAGER)
  @ApiOperation({ summary: 'List team members (ADMIN, LEAD_MANAGER for lead reassignment)' })
  findAll(): Promise<User[]> {
    return this.users.findAll();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Provision a team member (ADMIN)' })
  create(@Body() dto: CreateUserDto): Promise<User> {
    return this.users.create(dto);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<User> {
    return this.users.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Edit a team member's name/email (ADMIN)" })
  updateDetails(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDetailsDto,
  ): Promise<User> {
    return this.users.updateDetails(id, dto);
  }

  @Patch(':id/role')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Change a member role (ADMIN)' })
  updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ): Promise<User> {
    return this.users.updateRole(id, dto.role);
  }

  @Patch(':id/active')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Activate / deactivate a member (ADMIN)' })
  setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveDto,
  ): Promise<User> {
    return this.users.setActive(id, dto.active);
  }

  @Patch(':id/password')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Set / reset a member's login password (ADMIN)" })
  setPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetPasswordDto,
  ): Promise<User> {
    return this.users.setPassword(id, dto.password);
  }

  @Patch(':id/client')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Link a CLIENT user to a client for portal access (ADMIN)' })
  setClient(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetClientDto,
  ): Promise<User> {
    return this.users.setClient(id, dto.clientId);
  }
}
