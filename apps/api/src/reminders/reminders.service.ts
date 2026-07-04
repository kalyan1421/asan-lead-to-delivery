import { Injectable } from '@nestjs/common';
import { ReminderEntityType, ReminderStatus } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService) {}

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
}
