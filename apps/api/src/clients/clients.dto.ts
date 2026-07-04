import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DealType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sowAmount?: number;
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
}
