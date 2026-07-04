import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FollowupChannel } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateFollowupDto {
  @ApiProperty()
  @IsUUID()
  leadId!: string;

  @ApiProperty({ enum: FollowupChannel })
  @IsEnum(FollowupChannel)
  channel!: FollowupChannel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  outcome?: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD — next touch date' })
  @IsOptional()
  @IsDateString()
  nextActionDate?: string;
}
