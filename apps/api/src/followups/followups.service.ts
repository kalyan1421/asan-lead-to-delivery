import { Injectable } from '@nestjs/common';
import { Followup, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { LeadsService } from '../leads/leads.service';
import { PrismaService } from '../prisma/prisma.service';
import { endOfDayInTz, startOfDayInTz } from '../common/tz';
import {
  ActivityItem,
  ActivityPerPerson,
  ActivityQuery,
  ActivityReport,
  CreateFollowupDto,
} from './followups.dto';

/** Rows returned per source. The summary is counted separately so caps don't skew it. */
const ACTIVITY_FEED_LIMIT = 500;
const UNKNOWN_PERSON = 'unknown';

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

  /**
   * Who touched which lead, and when — follow-ups and status moves merged into
   * one time-ordered feed. Answers both "what did I get done today" for the
   * caller and "what did my team actually do" for whoever runs them.
   *
   * ADMIN/LEAD_MANAGER see everyone (optionally narrowed with `userId`);
   * everyone else only ever sees their own work, whatever they ask for.
   */
  async activity(user: AuthUser, q: ActivityQuery): Promise<ActivityReport> {
    const seesEveryone =
      user.role === UserRole.ADMIN || user.role === UserRole.LEAD_MANAGER;
    const byUserId = seesEveryone ? q.userId : user.id;

    // Dates arrive as YYYY-MM-DD and mean whole days in the business timezone,
    // not UTC — a call logged at 02:00 IST belongs to that IST day.
    const from = startOfDayInTz(q.from);
    const to = endOfDayInTz(q.to ?? q.from);
    const lead = { select: { id: true, name: true } };
    const person = { select: { id: true, fullName: true } };
    const followupWhere = {
      createdAt: { gte: from, lte: to },
      ...(byUserId ? { loggedById: byUserId } : {}),
    };
    const statusWhere = {
      changedAt: { gte: from, lte: to },
      ...(byUserId ? { changedById: byUserId } : {}),
    };

    // The feed is capped, so every number on the page is counted in the
    // database instead of derived from the rows that happened to come back.
    const [
      followups,
      statusChanges,
      callCount,
      connectedCount,
      statusCount,
      followupLeads,
      statusLeads,
      followupsByPerson,
      statusByPerson,
      followupLeadPairs,
      statusLeadPairs,
      people,
    ] = await Promise.all([
      this.prisma.followup.findMany({
        where: followupWhere,
        include: { lead, loggedBy: person },
        orderBy: { createdAt: 'desc' },
        take: ACTIVITY_FEED_LIMIT,
      }),
      this.prisma.leadStatusHistory.findMany({
        where: statusWhere,
        include: { lead, changedBy: person },
        orderBy: { changedAt: 'desc' },
        take: ACTIVITY_FEED_LIMIT,
      }),
      this.prisma.followup.count({ where: { ...followupWhere, channel: 'CALL' } }),
      this.prisma.followup.count({ where: { ...followupWhere, outcome: 'Connected' } }),
      this.prisma.leadStatusHistory.count({ where: statusWhere }),
      this.prisma.followup.findMany({
        where: followupWhere,
        distinct: ['leadId'],
        select: { leadId: true },
      }),
      this.prisma.leadStatusHistory.findMany({
        where: statusWhere,
        distinct: ['leadId'],
        select: { leadId: true },
      }),
      this.prisma.followup.groupBy({
        by: ['loggedById'],
        where: followupWhere,
        _count: { _all: true },
      }),
      this.prisma.leadStatusHistory.groupBy({
        by: ['changedById'],
        where: statusWhere,
        _count: { _all: true },
      }),
      // One row per (person, lead) pair — lets us count each person's distinct
      // leads without pulling every underlying row back.
      this.prisma.followup.groupBy({
        by: ['loggedById', 'leadId'],
        where: followupWhere,
      }),
      this.prisma.leadStatusHistory.groupBy({
        by: ['changedById', 'leadId'],
        where: statusWhere,
      }),
      this.prisma.user.findMany({ select: { id: true, fullName: true } }),
    ]);

    const items: ActivityItem[] = [
      ...followups.map((f) => ({
        id: f.id,
        kind: 'FOLLOWUP' as const,
        at: f.createdAt.toISOString(),
        lead: f.lead,
        by: f.loggedBy,
        channel: f.channel,
        note: f.note,
        outcome: f.outcome,
        nextActionDate: f.nextActionDate?.toISOString() ?? null,
      })),
      ...statusChanges.map((h) => ({
        id: h.id,
        kind: 'STATUS' as const,
        at: h.changedAt.toISOString(),
        lead: h.lead,
        by: h.changedBy,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
      })),
    ].sort((a, b) => b.at.localeCompare(a.at));

    const nameOf = new Map(people.map((p) => [p.id, p.fullName]));
    const perPerson = new Map<string, ActivityPerPerson>();
    const leadsPerPerson = new Map<string, Set<string>>();
    const rowFor = (userId: string | null): ActivityPerPerson => {
      const key = userId ?? UNKNOWN_PERSON;
      const row = perPerson.get(key) ?? {
        userId: key,
        fullName: (userId && nameOf.get(userId)) || 'Unknown',
        calls: 0,
        updates: 0,
        leadsTouched: 0,
      };
      perPerson.set(key, row);
      return row;
    };
    for (const g of followupsByPerson) rowFor(g.loggedById).calls += g._count._all;
    for (const g of statusByPerson) rowFor(g.changedById).updates += g._count._all;
    for (const g of [
      ...followupLeadPairs.map((g) => ({ userId: g.loggedById, leadId: g.leadId })),
      ...statusLeadPairs.map((g) => ({ userId: g.changedById, leadId: g.leadId })),
    ]) {
      const key = g.userId ?? UNKNOWN_PERSON;
      const seen = leadsPerPerson.get(key) ?? new Set<string>();
      seen.add(g.leadId);
      leadsPerPerson.set(key, seen);
    }
    for (const [key, seen] of leadsPerPerson) {
      const row = perPerson.get(key);
      if (row) row.leadsTouched = seen.size;
    }

    return {
      items,
      // Either source hitting its cap means the feed is a window, not the whole day.
      truncated:
        followups.length === ACTIVITY_FEED_LIMIT ||
        statusChanges.length === ACTIVITY_FEED_LIMIT,
      summary: {
        calls: callCount,
        connected: connectedCount,
        statusUpdates: statusCount,
        leadsTouched: new Set([
          ...followupLeads.map((f) => f.leadId),
          ...statusLeads.map((h) => h.leadId),
        ]).size,
        perPerson: [...perPerson.values()].sort(
          (a, b) => b.calls + b.updates - (a.calls + a.updates),
        ),
      },
    };
  }
}
