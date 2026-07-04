import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DealType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class InlineDealDto {
  @ApiProperty({ enum: DealType })
  @IsEnum(DealType)
  type!: DealType;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiPropertyOptional({ description: 'Monthly, pre-GST base amount (₹)' })
  @IsOptional()
  @IsNumber()
  sowAmount?: number;

  @ApiPropertyOptional({ description: 'Pricing tier: STARTER | GROWTH | DOMINATOR | CUSTOM' })
  @IsOptional()
  @IsString()
  package?: string;

  @ApiPropertyOptional({ description: 'Sold services, e.g. { "meta_ads": true }' })
  @IsOptional()
  @IsObject()
  services?: Record<string, boolean>;
}

export class ConvertLeadDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  companyName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ type: InlineDealDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InlineDealDto)
  deal?: InlineDealDto;
}

export class UpdateClientDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pocEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Google Drive assets link (empty string clears it)' })
  @IsOptional()
  @IsString()
  driveUrl?: string;
}
