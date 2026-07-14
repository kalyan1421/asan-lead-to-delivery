import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role!: UserRole;

  @ApiPropertyOptional({
    description:
      'Optional login password — when set, provisions a Supabase Auth login immediately (min 8 chars).',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;
}

export class SetPasswordDto {
  @ApiProperty({ description: 'New login password (min 8 chars)' })
  @IsString()
  @MinLength(8)
  password!: string;
}

export class UpdateRoleDto {
  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role!: UserRole;
}

export class UpdateUserDetailsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class SetActiveDto {
  @ApiProperty()
  @IsBoolean()
  active!: boolean;
}

export class UpdateMeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fullName?: string;
}

export class SetClientDto {
  @ApiPropertyOptional({ description: 'Client to link (omit to unlink)' })
  @IsOptional()
  @IsUUID()
  clientId?: string;
}
