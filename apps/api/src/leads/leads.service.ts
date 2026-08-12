import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Lead,
  LeadStatus,
  LeadTemperature,
  LeadTrack,
  Prisma,
  ReminderEntityType,
  UserRole,
} from '@prisma/client';
import ExcelJS from 'exceljs';
import { Readable } from 'stream';
import { AuthUser } from '../auth/auth.types';
import { endOfDayInTz, startOfDayInTz } from '../common/tz';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignLeadDto,
  ChangeStatusDto,
  CreateLeadDto,
  ImportLeadsResult,
  ListLeadsQuery,
  UpdateLeadDto,
} from './leads.dto';

const ACTIVE_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.FOLLOW_UP,
  LeadStatus.POSITIVE,
];

export const PIPELINE_ORDER: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.FOLLOW_UP,
  LeadStatus.POSITIVE,
  LeadStatus.CONVERTED,
  LeadStatus.LOST,
];

/** Midnight UTC for today (used for date-column comparisons). */
function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** ADMIN/LEAD_MANAGER see all; AD_MANAGER/SOCIAL_HANDLER only their own. */
  private scopeWhere(user: AuthUser): Prisma.LeadWhereInput {
    if (user.role === UserRole.ADMIN || user.role === UserRole.LEAD_MANAGER) {
      return {};
    }
    return { ownerId: user.id };
  }

  private canAssignOthers(user: AuthUser): boolean {
    return user.role === UserRole.ADMIN || user.role === UserRole.LEAD_MANAGER;
  }

  async list(user: AuthUser, q: ListLeadsQuery): Promise<Lead[]> {
    const where: Prisma.LeadWhereInput = { ...this.scopeWhere(user) };

    if (q.status) where.status = q.status;
    // Filtering by one track has to include the BOTH leads — they want that
    // service line too, so leaving them out hides real pipeline.
    if (q.track) {
      where.track =
        q.track === LeadTrack.BOTH ? LeadTrack.BOTH : { in: [q.track, LeadTrack.BOTH] };
    }
    if (q.temperature) where.temperature = q.temperature;
    if (q.ownerId && this.canAssignOthers(user)) where.ownerId = q.ownerId;

    if (q.due === 'today') {
      where.status = { in: ACTIVE_STATUSES };
      where.nextActionDate = todayUtc();
    } else if (q.due === 'overdue') {
      where.status = { in: ACTIVE_STATUSES };
      where.nextActionDate = { lt: todayUtc() };
    } else if (q.due === 'none') {
      // Safety net: active leads with no next action are invisible to the
      // reminder engine — surface them so they can't rot silently.
      where.status = { in: ACTIVE_STATUSES };
      where.nextActionDate = null;
    }

    // Whole days in the business timezone, not UTC — otherwise a lead created
    // at 02:00 IST falls outside a filter for that same day.
    if (q.createdFrom || q.createdTo) {
      where.createdAt = {};
      if (q.createdFrom) where.createdAt.gte = startOfDayInTz(q.createdFrom);
      if (q.createdTo) where.createdAt.lte = endOfDayInTz(q.createdTo);
    }

    if (q.updatedFrom || q.updatedTo) {
      where.updatedAt = {};
      if (q.updatedFrom) where.updatedAt.gte = startOfDayInTz(q.updatedFrom);
      if (q.updatedTo) where.updatedAt.lte = endOfDayInTz(q.updatedTo);
    }

    if (q.search) {
      where.OR = [
        { name: { contains: q.search, mode: 'insensitive' } },
        { contactEmail: { contains: q.search, mode: 'insensitive' } },
        { contactPhone: { contains: q.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.lead.findMany({
      where,
      include: { owner: { select: { id: true, fullName: true } } },
      orderBy: [{ nextActionDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
    });
  }

  /** Leads grouped by status for the pipeline board. */
  async board(user: AuthUser): Promise<Record<LeadStatus, Lead[]>> {
    const leads = await this.prisma.lead.findMany({
      where: this.scopeWhere(user),
      include: { owner: { select: { id: true, fullName: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    const grouped = Object.fromEntries(
      PIPELINE_ORDER.map((s) => [s, [] as Lead[]]),
    ) as Record<LeadStatus, Lead[]>;
    for (const lead of leads) grouped[lead.status].push(lead);
    return grouped;
  }

  async stats(user: AuthUser): Promise<{
    dueToday: number;
    overdue: number;
    newThisWeek: number;
    converted30d: number;
    noNextAction: number;
    byStatus: Record<string, number>;
  }> {
    const scope = this.scopeWhere(user);
    const today = todayUtc();
    const weekAgo = new Date(today.getTime() - 7 * 86400000);
    const monthAgo = new Date(today.getTime() - 30 * 86400000);

    const [dueToday, overdue, newThisWeek, converted30d, noNextAction, groups] =
      await Promise.all([
        this.prisma.lead.count({
          where: { ...scope, status: { in: ACTIVE_STATUSES }, nextActionDate: today },
        }),
        this.prisma.lead.count({
          where: { ...scope, status: { in: ACTIVE_STATUSES }, nextActionDate: { lt: today } },
        }),
        this.prisma.lead.count({ where: { ...scope, createdAt: { gte: weekAgo } } }),
        this.prisma.lead.count({
          where: { ...scope, status: LeadStatus.CONVERTED, updatedAt: { gte: monthAgo } },
        }),
        this.prisma.lead.count({
          where: { ...scope, status: { in: ACTIVE_STATUSES }, nextActionDate: null },
        }),
        this.prisma.lead.groupBy({
          by: ['status'],
          where: scope,
          _count: { _all: true },
        }),
      ]);

    const byStatus: Record<string, number> = {};
    for (const g of groups) byStatus[g.status] = g._count._all;

    return { dueToday, overdue, newThisWeek, converted30d, noNextAction, byStatus };
  }

  async findOne(user: AuthUser, id: string): Promise<Lead> {
    const lead = await this.prisma.lead.findFirst({
      where: { id, ...this.scopeWhere(user) },
      include: {
        owner: { select: { id: true, fullName: true, email: true } },
        followups: {
          orderBy: { createdAt: 'desc' },
          include: { loggedBy: { select: { id: true, fullName: true } } },
        },
        client: { select: { id: true, companyName: true } },
      },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    return lead;
  }

  async create(user: AuthUser, dto: CreateLeadDto): Promise<Lead> {
    const ownerId = this.canAssignOthers(user) ? dto.ownerId ?? user.id : user.id;

    const lead = await this.prisma.lead.create({
      data: {
        name: dto.name,
        contactPhone: dto.contactPhone,
        contactEmail: dto.contactEmail,
        source: dto.source,
        requirementNote: dto.requirementNote,
        services: dto.services ?? [],
        track: dto.track,
        temperature: dto.temperature,
        nextActionDate: new Date(dto.nextActionDate),
        ownerId,
      },
    });

    await this.prisma.leadStatusHistory.create({
      data: {
        leadId: lead.id,
        fromStatus: null,
        toStatus: LeadStatus.NEW,
        changedById: user.id,
      },
    });

    if (ownerId !== user.id) {
      await this.notifications.create({
        userId: ownerId,
        title: `New lead assigned: ${lead.name}`,
        body: dto.requirementNote ?? undefined,
        link: `/leads/${lead.id}`,
        email: true,
      });
    }
    return lead;
  }

  async update(user: AuthUser, id: string, dto: UpdateLeadDto): Promise<Lead> {
    await this.findOne(user, id); // scope check
    return this.prisma.lead.update({
      where: { id },
      data: {
        ...dto,
        nextActionDate:
          dto.nextActionDate !== undefined
            ? dto.nextActionDate
              ? new Date(dto.nextActionDate)
              : null
            : undefined,
      },
    });
  }

  async changeStatus(user: AuthUser, id: string, dto: ChangeStatusDto): Promise<Lead> {
    if (dto.status === LeadStatus.CONVERTED) {
      // Converting must go through POST /clients/convert/:leadId — that's the
      // only path that creates the Client record. A direct status flip here
      // would leave a lead marked CONVERTED with no client behind it.
      throw new BadRequestException(
        'Use POST /clients/convert/:leadId to convert a lead — this creates the client record too',
      );
    }
    const lead = await this.findOne(user, id);
    const updated = await this.prisma.lead.update({
      where: { id },
      data: {
        status: dto.status,
        // Capture the reason when marking LOST; clear it if the lead is
        // revived to any other status so a stale reason never lingers.
        lostReason: dto.status === LeadStatus.LOST ? dto.lostReason ?? null : null,
      },
    });
    if (dto.status !== lead.status) {
      await this.prisma.leadStatusHistory.create({
        data: {
          leadId: id,
          fromStatus: lead.status,
          toStatus: dto.status,
          changedById: user.id,
        },
      });
    }
    if (lead.ownerId && lead.ownerId !== user.id) {
      await this.notifications.create({
        userId: lead.ownerId,
        title: `Lead "${lead.name}" moved to ${dto.status}`,
        link: `/leads/${lead.id}`,
      });
    }
    return updated;
  }

  async assign(user: AuthUser, id: string, dto: AssignLeadDto): Promise<Lead> {
    if (!this.canAssignOthers(user)) {
      throw new ForbiddenException('Not allowed to reassign leads');
    }
    await this.findOne(user, id);
    const owner = await this.prisma.user.findUnique({ where: { id: dto.ownerId } });
    if (!owner) throw new NotFoundException('Owner not found');

    const updated = await this.prisma.lead.update({
      where: { id },
      data: { ownerId: dto.ownerId },
    });
    await this.notifications.create({
      userId: dto.ownerId,
      title: `Lead assigned to you: ${updated.name}`,
      link: `/leads/${updated.id}`,
      email: true,
    });
    return updated;
  }

  /**
   * Hard-deletes a lead in any status, including CONVERTED — the whole branch
   * below it goes with it. Two things don't happen on their own:
   *  - clients.lead_id is ON DELETE RESTRICT, so a converted lead's Client must
   *    be deleted first, in the same transaction. Everything under the client
   *    (deals → tech projects / DM engagements → social accounts, calendar
   *    entries, SOW docs, project members) cascades at the DB level from there;
   *    portal users just have their client_id nulled.
   *  - reminders are polymorphic (entity_type + entity_id, no FK), so every
   *    reminder pointing at the lead or anything under it has to be swept by
   *    hand or it survives as an orphan the daily scan still picks up.
   */
  async remove(user: AuthUser, id: string): Promise<{ id: string }> {
    if (!this.canAssignOthers(user)) {
      throw new ForbiddenException('Not allowed to delete leads');
    }
    await this.findOne(user, id);

    const client = await this.prisma.client.findUnique({
      where: { leadId: id },
      select: {
        id: true,
        deals: {
          select: {
            id: true,
            techProject: { select: { id: true } },
            dmEngagement: { select: { id: true, calendarEntries: { select: { id: true } } } },
          },
        },
      },
    });

    const followupIds = (
      await this.prisma.followup.findMany({ where: { leadId: id }, select: { id: true } })
    ).map((f) => f.id);
    const projectIds = (client?.deals ?? []).flatMap((d) =>
      d.techProject ? [d.techProject.id] : [],
    );
    const calendarEntryIds = (client?.deals ?? []).flatMap(
      (d) => d.dmEngagement?.calendarEntries.map((c) => c.id) ?? [],
    );

    await this.prisma.$transaction([
      this.prisma.reminder.deleteMany({
        where: {
          OR: [
            { entityType: ReminderEntityType.LEAD, entityId: id },
            { entityType: ReminderEntityType.FOLLOWUP, entityId: { in: followupIds } },
            { entityType: ReminderEntityType.PROJECT, entityId: { in: projectIds } },
            {
              entityType: ReminderEntityType.CALENDAR_ENTRY,
              entityId: { in: calendarEntryIds },
            },
          ],
        },
      }),
      ...(client ? [this.prisma.client.delete({ where: { id: client.id } })] : []),
      this.prisma.lead.delete({ where: { id } }),
    ]);
    return { id };
  }

  /** Parses an uploaded .xlsx or .csv (header row required) and creates one Lead per valid row. */
  async bulkImport(
    user: AuthUser,
    file: { buffer: Buffer; originalname: string },
  ): Promise<ImportLeadsResult> {
    const workbook = new ExcelJS.Workbook();
    const isCsv = file.originalname.toLowerCase().endsWith('.csv');
    const worksheet = isCsv
      ? await workbook.csv.read(Readable.from(file.buffer))
      : // exceljs's bundled type defs predate the newer generic Node Buffer type — cast at the boundary.
        await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer).then(() => workbook.worksheets[0]);

    if (!worksheet) throw new BadRequestException('Could not read a sheet from the file');

    const headers: Record<string, number> = {};
    worksheet.getRow(1).eachCell((cell, colNumber) => {
      const key = String(cell.value ?? '').trim().toLowerCase().replace(/[\s_]/g, '');
      if (key) headers[key] = colNumber;
    });

    const nameCol = headers['name'];
    const trackCol = headers['track'];
    if (!nameCol || !trackCol) {
      throw new BadRequestException('File must have "name" and "track" columns');
    }

    const cellText = (row: ExcelJS.Row, col?: number): string | undefined => {
      if (!col) return undefined;
      const v = row.getCell(col).value;
      if (v == null) return undefined;
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      if (typeof v === 'object' && 'text' in v) return String(v.text).trim() || undefined;
      const s = String(v).trim();
      return s || undefined;
    };

    const imported: string[] = [];
    const failed: { row: number; error: string }[] = [];

    for (let r = 2; r <= worksheet.rowCount; r++) {
      const row = worksheet.getRow(r);
      const name = cellText(row, nameCol);
      if (!name && row.cellCount === 0) continue; // skip fully blank rows

      try {
        if (!name) throw new Error('name is required');
        const trackRaw = cellText(row, trackCol)?.toUpperCase().replace(/\s+/g, '_');
        if (!trackRaw || !(trackRaw in LeadTrack)) {
          throw new Error('track must be TECH, DIGITAL_MARKETING or BOTH');
        }
        const tempRaw = cellText(row, headers['temperature'])?.toUpperCase();
        const nextActionRaw = cellText(row, headers['nextactiondate']);

        await this.prisma.lead.create({
          data: {
            name,
            track: trackRaw as LeadTrack,
            temperature:
              tempRaw && tempRaw in LeadTemperature ? (tempRaw as LeadTemperature) : undefined,
            contactPhone: cellText(row, headers['contactphone'] ?? headers['phone']),
            contactEmail: cellText(row, headers['contactemail'] ?? headers['email']),
            source: cellText(row, headers['source']),
            requirementNote: cellText(row, headers['requirementnote'] ?? headers['requirement']),
            nextActionDate: nextActionRaw ? new Date(nextActionRaw) : undefined,
            ownerId: user.id,
          },
        });
        imported.push(name);
      } catch (e) {
        failed.push({ row: r, error: e instanceof Error ? e.message : 'Unknown error' });
      }
    }

    return { imported: imported.length, failed };
  }

  /** Called by FollowupsService after a follow-up is logged. */
  async syncNextAction(leadId: string, nextActionDate: Date | null): Promise<void> {
    if (nextActionDate === null) return;
    await this.prisma.lead.update({
      where: { id: leadId },
      data: { nextActionDate },
    });
  }
}
