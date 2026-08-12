import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadStatus, LeadTemperature, LeadTrack } from '@prisma/client';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateLeadDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requirementNote?: string;

  @ApiPropertyOptional({ type: [String], description: 'Service keys (DM_SERVICES / TECH_SERVICES)' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @ApiProperty({ enum: LeadTrack })
  @IsEnum(LeadTrack)
  track!: LeadTrack;

  @ApiPropertyOptional({ enum: LeadTemperature })
  @IsOptional()
  @IsEnum(LeadTemperature)
  temperature?: LeadTemperature;

  @ApiProperty({ description: 'YYYY-MM-DD — every new lead must have a next action so the reminder engine can track it' })
  @IsDateString()
  @IsNotEmpty()
  nextActionDate!: string;

  @ApiPropertyOptional({ description: 'Owner (ADMIN/LEAD_MANAGER only)' })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}

export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requirementNote?: string;

  @ApiPropertyOptional({ type: [String], description: 'Service keys (DM_SERVICES / TECH_SERVICES)' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @ApiPropertyOptional({ enum: LeadTrack })
  @IsOptional()
  @IsEnum(LeadTrack)
  track?: LeadTrack;

  @ApiPropertyOptional({ enum: LeadTemperature })
  @IsOptional()
  @IsEnum(LeadTemperature)
  temperature?: LeadTemperature;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  nextActionDate?: string;
}

export class ChangeStatusDto {
  @ApiProperty({ enum: LeadStatus })
  @IsEnum(LeadStatus)
  status!: LeadStatus;

  @ApiPropertyOptional({ description: 'Why the lead was lost (captured when status = LOST)' })
  @IsOptional()
  @IsString()
  lostReason?: string;
}

export class AssignLeadDto {
  @ApiProperty()
  @IsUUID()
  ownerId!: string;
}

export class ImportLeadsResult {
  @ApiProperty()
  imported!: number;

  @ApiProperty({ type: [Object] })
  failed!: { row: number; error: string }[];
}

export class ListLeadsQuery {
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional({ enum: LeadTrack })
  @IsOptional()
  @IsEnum(LeadTrack)
  track?: LeadTrack;

  @ApiPropertyOptional({ enum: LeadTemperature })
  @IsOptional()
  @IsEnum(LeadTemperature)
  temperature?: LeadTemperature;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @ApiPropertyOptional({ description: 'today | overdue | none' })
  @IsOptional()
  @IsString()
  due?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Created on/after (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional({ description: 'Created on/before (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @ApiPropertyOptional({ description: 'Last updated on/after (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  updatedFrom?: string;

  @ApiPropertyOptional({ description: 'Last updated on/before (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  updatedTo?: string;
}
