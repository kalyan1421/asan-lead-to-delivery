import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Package, UserRole } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { CreatePackageDto, SetPackageActiveDto, UpdatePackageDto } from './packages.dto';
import { PackagesService } from './packages.service';

@ApiTags('packages')
@Controller('packages')
export class PackagesController {
  constructor(private readonly packages: PackagesService) {}

  @Get()
  @ApiOperation({ summary: 'List pricing tiers (any authenticated role — used by deal creation)' })
  findAll(): Promise<Package[]> {
    return this.packages.findAll();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a pricing tier (ADMIN)' })
  create(@Body() dto: CreatePackageDto): Promise<Package> {
    return this.packages.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Edit a pricing tier (ADMIN)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePackageDto,
  ): Promise<Package> {
    return this.packages.update(id, dto);
  }

  @Patch(':id/active')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Activate / deactivate a pricing tier (ADMIN)' })
  setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetPackageActiveDto,
  ): Promise<Package> {
    return this.packages.setActive(id, dto.active);
  }
}
