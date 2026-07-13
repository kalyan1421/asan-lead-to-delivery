import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReminderType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateReminderDto {
  @ApiProperty({ description: 'Lead this reminder is attached to' })
  @IsUUID()
  leadId!: string;

  @ApiProperty({ enum: ReminderType })
  @IsEnum(ReminderType)
  type!: ReminderType;

  @ApiPropertyOptional({ description: 'Short label, e.g. "Send proposal"' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ description: 'Due date, YYYY-MM-DD' })
  @IsDateString()
  dueDate!: string;

  @ApiPropertyOptional({ description: 'Optional precise time (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class ListRemindersQuery {
  @ApiPropertyOptional({ description: 'Filter to one lead' })
  @IsOptional()
  @IsUUID()
  leadId?: string;
}
