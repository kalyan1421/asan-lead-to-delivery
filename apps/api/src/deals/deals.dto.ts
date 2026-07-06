import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DealStatus, DealType, QuotationStatus } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateDealDto {
  @ApiProperty()
  @IsUUID()
  clientId!: string;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}

export class UpdateDealDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ enum: DealType })
  @IsOptional()
  @IsEnum(DealType)
  type?: DealType;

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

export class QuotationStatusDto {
  @ApiProperty({ enum: QuotationStatus })
  @IsEnum(QuotationStatus)
  quotationStatus!: QuotationStatus;
}

export class DealStatusDto {
  @ApiProperty({ enum: DealStatus })
  @IsEnum(DealStatus)
  status!: DealStatus;
}

export class AssignTeamMemberDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;
}
