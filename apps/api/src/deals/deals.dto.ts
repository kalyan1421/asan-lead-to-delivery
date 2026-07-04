import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DealStatus, DealType, QuotationStatus } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sowAmount?: number;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sowAmount?: number;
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
