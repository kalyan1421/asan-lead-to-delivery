import {
  LeadStatus,
  ReminderEntityType,
  ReminderStatus,
} from '@prisma/client';
import { prisma } from './prisma';
import { sendEmail } from './email';

const ACTIVE_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.FOLLOW_UP,
  LeadStatus.POSITIVE,
];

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

/**
 * Daily reminder scan (TDD §6.3): every active lead whose next_action_date is
 * due (<= today) generates an in-app notification + email to its owner, and a
 * Reminder row (deduped per due-date so re-runs don't pile up).
 */
export async function runReminderScan(): Promise<{ due: number; notified: number }> {
  const today = todayInTz();

  const dueLeads = await prisma.lead.findMany({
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

    // Dedupe the Reminder row on (lead, due-date).
    const existing = await prisma.reminder.findFirst({
      where: {
        entityType: ReminderEntityType.LEAD,
        entityId: lead.id,
        dueDate: lead.nextActionDate,
        status: ReminderStatus.PENDING,
      },
    });
    if (!existing) {
      await prisma.reminder.create({
        data: {
          entityType: ReminderEntityType.LEAD,
          entityId: lead.id,
          dueDate: lead.nextActionDate,
          assignedToId: lead.owner.id,
        },
      });
    }

    await prisma.notification.create({
      data: {
        userId: lead.owner.id,
        title: `${label}: ${lead.name}`,
        body: lead.requirementNote ?? undefined,
        link: `/leads/${lead.id}`,
      },
    });

    if (lead.owner.email) {
      await sendEmail({
        to: lead.owner.email,
        subject: `${label}: ${lead.name}`,
        text: `Hi ${lead.owner.fullName},\n\n${label} for lead "${lead.name}".\n\nOpen: ${process.env.WEB_URL ?? 'http://localhost:3000'}/leads/${lead.id}`,
      });
    }
    notified++;
  }

  console.log(`[reminder-engine] due=${dueLeads.length} notified=${notified}`);
  return { due: dueLeads.length, notified };
}
