import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CalendarStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateCalendarEntryDto {
  @ApiProperty()
  @IsUUID()
  engagementId!: string;

  @ApiProperty({ description: 'YYYY-MM-DD' })
  @IsDateString()
  date!: string;

  @ApiProperty()
  @IsString()
  platform!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  postType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  creativeUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;
}

export class UpdateCalendarEntryDto {
  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  platform?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  postType?: string;

  @ApiPropertyOptional({ enum: CalendarStatus })
  @IsOptional()
  @IsEnum(CalendarStatus)
  status?: CalendarStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  creativeUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;
}

export class CalendarStatusDto {
  @ApiProperty({ enum: CalendarStatus })
  @IsEnum(CalendarStatus)
  status!: CalendarStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  creativeUrl?: string;
}

export class ListCalendarQuery {
  @ApiPropertyOptional({ description: 'Filter to one client (across all their engagements)' })
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  engagementId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @ApiPropertyOptional({ enum: CalendarStatus })
  @IsOptional()
  @IsEnum(CalendarStatus)
  status?: CalendarStatus;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  to?: string;
}
