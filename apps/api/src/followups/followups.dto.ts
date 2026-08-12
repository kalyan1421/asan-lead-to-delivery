import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FollowupChannel, LeadStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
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

export class ActivityQuery {
  @ApiProperty({ description: 'Day to report on (YYYY-MM-DD)' })
  @IsDateString()
  @IsNotEmpty()
  from!: string;

  @ApiPropertyOptional({ description: 'End of range, inclusive. Defaults to `from`.' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ description: 'Whose activity (ADMIN/LEAD_MANAGER only)' })
  @IsOptional()
  @IsUUID()
  userId?: string;
}

export interface ActivityPerPerson {
  userId: string;
  fullName: string;
  calls: number;
  updates: number;
  leadsTouched: number;
}

/** Counted in the database, so a capped feed never understates the day. */
export interface ActivitySummary {
  calls: number;
  connected: number;
  statusUpdates: number;
  leadsTouched: number;
  perPerson: ActivityPerPerson[];
}

export interface ActivityReport {
  items: ActivityItem[];
  /** True when the feed hit its row cap — the summary is still complete. */
  truncated: boolean;
  summary: ActivitySummary;
}

/** One thing that happened to a lead: a logged touch, or a status move. */
export interface ActivityItem {
  id: string;
  kind: 'FOLLOWUP' | 'STATUS';
  at: string;
  lead: { id: string; name: string };
  by: { id: string; fullName: string } | null;
  channel?: FollowupChannel;
  note?: string | null;
  outcome?: string | null;
  nextActionDate?: string | null;
  fromStatus?: LeadStatus | null;
  toStatus?: LeadStatus;
}
