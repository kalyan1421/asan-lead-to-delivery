import { Injectable } from '@nestjs/common';
import { Followup } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { LeadsService } from '../leads/leads.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFollowupDto } from './followups.dto';

@Injectable()
export class FollowupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leads: LeadsService,
  ) {}

  async create(user: AuthUser, dto: CreateFollowupDto): Promise<Followup> {
    // Enforces scope/existence (throws if the user can't see the lead).
    await this.leads.findOne(user, dto.leadId);

    const nextActionDate = dto.nextActionDate ? new Date(dto.nextActionDate) : null;
    const followup = await this.prisma.followup.create({
      data: {
        leadId: dto.leadId,
        channel: dto.channel,
        note: dto.note,
        outcome: dto.outcome,
        loggedById: user.id,
        nextActionDate,
      },
    });

    // The latest follow-up's next_action_date drives reminders (TDD §6.1).
    await this.leads.syncNextAction(dto.leadId, nextActionDate);
    return followup;
  }

  async listForLead(user: AuthUser, leadId: string): Promise<Followup[]> {
    await this.leads.findOne(user, leadId);
    return this.prisma.followup.findMany({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
      include: { loggedBy: { select: { id: true, fullName: true } } },
    });
  }
}
