import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  LeadStatus,
  ReminderEntityType,
  ReminderStatus,
} from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../common/mail.service';
import { CreateReminderDto } from './reminders.dto';

const ACTIVE_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.FOLLOW_UP,
  LeadStatus.POSITIVE,
];

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /** Pending reminders assigned to the current user, newest due first. */
  async listMine(user: AuthUser) {
    const reminders = await this.prisma.reminder.findMany({
      where: { assignedToId: user.id, status: ReminderStatus.PENDING },
      orderBy: { dueDate: 'asc' },
      take: 100,
    });

    // Enrich LEAD reminders with the lead name for display.
    const leadIds = reminders
      .filter((r) => r.entityType === ReminderEntityType.LEAD)
      .map((r) => r.entityId);
    const leads = leadIds.length
      ? await this.prisma.lead.findMany({
          where: { id: { in: leadIds } },
          select: { id: true, name: true, status: true },
        })
      : [];
    const leadMap = new Map(leads.map((l) => [l.id, l]));

    return reminders.map((r) => ({
      ...r,
      lead: r.entityType === ReminderEntityType.LEAD ? leadMap.get(r.entityId) ?? null : null,
    }));
  }

  async markDone(user: AuthUser, id: string): Promise<{ count: number }> {
    return this.prisma.reminder.updateMany({
      where: { id, assignedToId: user.id },
      data: { status: ReminderStatus.DONE },
    });
  }

  /**
   * User-authored typed reminders for one lead — pending, soonest first. Only
   * hand-scheduled reminders (type set); the date-only auto scan reminder is
   * already represented by the lead's next-action date, so it's excluded here.
   */
  async listForLead(user: AuthUser, leadId: string) {
    void user; // controller is role-gated; reminders aren't per-user-scoped on a lead
    return this.prisma.reminder.findMany({
      where: {
        entityType: ReminderEntityType.LEAD,
        entityId: leadId,
        status: ReminderStatus.PENDING,
        type: { not: null },
      },
      orderBy: [{ dueDate: 'asc' }, { dueAt: 'asc' }],
      take: 100,
    });
  }

  /** Schedule a typed reminder on a lead, assigned to the current user. */
  async create(user: AuthUser, dto: CreateReminderDto) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: dto.leadId },
      select: { id: true },
    });
    if (!lead) throw new NotFoundException('Lead not found');

    return this.prisma.reminder.create({
      data: {
        entityType: ReminderEntityType.LEAD,
        entityId: dto.leadId,
        type: dto.type,
        title: dto.title?.trim() || null,
        note: dto.note?.trim() || null,
        dueDate: new Date(dto.dueDate),
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        assignedToId: user.id,
      },
    });
  }

  /** Remove one of the current user's reminders. */
  async remove(user: AuthUser, id: string): Promise<{ count: number }> {
    const { count } = await this.prisma.reminder.deleteMany({
      where: { id, assignedToId: user.id },
    });
    return { count };
  }

  /**
   * Daily reminder scan (TDD §6.3): every active lead whose next_action_date is
   * due (<= today) generates an in-app notification + email to its owner, and a
   * Reminder row (deduped per due-date so re-runs don't pile up).
   *
   * Triggered by Supabase pg_cron via `POST /api/reminders/scan` — this replaces
   * the old BullMQ worker's daily repeatable job.
   */
  async runScan(): Promise<{ due: number; notified: number }> {
    const today = todayInTz();

    const dueLeads = await this.prisma.lead.findMany({
      where: {
        status: { in: ACTIVE_STATUSES },
        nextActionDate: { not: null, lte: today },
        ownerId: { not: null },
      },
      include: {
        owner: { select: { id: true, email: true, fullName: true, active: true } },
      },
    });

    let notified = 0;

    for (const lead of dueLeads) {
      if (!lead.owner || !lead.owner.active || !lead.nextActionDate) continue;

      const overdue = lead.nextActionDate.getTime() < today.getTime();
      const label = overdue ? 'Overdue follow-up' : 'Follow-up due today';

      // Dedupe the auto Reminder row on (lead, due-date). Scoped to type = null
      // so a user's hand-scheduled reminder on the same date doesn't suppress it.
      const existing = await this.prisma.reminder.findFirst({
        where: {
          entityType: ReminderEntityType.LEAD,
          entityId: lead.id,
          dueDate: lead.nextActionDate,
          status: ReminderStatus.PENDING,
          type: null,
        },
      });
      if (!existing) {
        await this.prisma.reminder.create({
          data: {
            entityType: ReminderEntityType.LEAD,
            entityId: lead.id,
            dueDate: lead.nextActionDate,
            assignedToId: lead.owner.id,
          },
        });
      }

      await this.prisma.notification.create({
        data: {
          userId: lead.owner.id,
          title: `${label}: ${lead.name}`,
          body: lead.requirementNote ?? undefined,
          link: `/leads/${lead.id}`,
        },
      });

      if (lead.owner.email) {
        await this.mail.send({
          to: lead.owner.email,
          subject: `${label}: ${lead.name}`,
          text: `Hi ${lead.owner.fullName},\n\n${label} for lead "${lead.name}".\n\nOpen: ${process.env.WEB_URL ?? 'http://localhost:1212'}/leads/${lead.id}`,
        });
      }
      notified++;
    }

    this.logger.log(`scan due=${dueLeads.length} notified=${notified}`);
    return { due: dueLeads.length, notified };
  }
}

/** Midnight UTC of today's date in the configured timezone (default IST). */
function todayInTz(): Date {
  const tz = process.env.TZ ?? 'Asia/Kolkata';
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
