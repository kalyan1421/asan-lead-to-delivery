import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateDmEngagementDto {
  @ApiProperty()
  @IsUUID()
  dealId!: string;

  @ApiPropertyOptional({ description: 'Service flags: meta_ads, google_ads, gmb, seo…' })
  @IsOptional()
  @IsObject()
  services?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  budgets?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  adAccountIds?: Record<string, unknown>;
}

export class UpdateDmEngagementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  services?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  budgets?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  adAccountIds?: Record<string, unknown>;
}

export class CreateSocialAccountDto {
  @ApiProperty()
  @IsString()
  platform!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  handle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  loginRef?: string;
}

export class UpdateSocialAccountDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  platform?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  handle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  loginRef?: string;
}
