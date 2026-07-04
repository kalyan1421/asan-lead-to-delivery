import { Injectable, NotFoundException } from '@nestjs/common';
import { CalendarEntry, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CalendarStatusDto,
  CreateCalendarEntryDto,
  ListCalendarQuery,
  UpdateCalendarEntryDto,
} from './calendar.dto';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCalendarEntryDto): Promise<CalendarEntry> {
    const engagement = await this.prisma.dmEngagement.findUnique({
      where: { id: dto.engagementId },
      select: { id: true },
    });
    if (!engagement) throw new NotFoundException('Engagement not found');

    return this.prisma.calendarEntry.create({
      data: {
        engagementId: dto.engagementId,
        date: new Date(dto.date),
        platform: dto.platform,
        postType: dto.postType,
        creativeUrl: dto.creativeUrl,
        assignedToId: dto.assignedToId,
      },
    });
  }

  list(q: ListCalendarQuery) {
    const where: Prisma.CalendarEntryWhereInput = {};
    if (q.clientId) where.engagement = { deal: { clientId: q.clientId } };
    if (q.engagementId) where.engagementId = q.engagementId;
    if (q.assignedToId) where.assignedToId = q.assignedToId;
    if (q.status) where.status = q.status;
    if (q.from || q.to) {
      where.date = {};
      if (q.from) where.date.gte = new Date(q.from);
      if (q.to) where.date.lte = new Date(q.to);
    }
    return this.prisma.calendarEntry.findMany({
      where,
      orderBy: { date: 'asc' },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        engagement: {
          select: {
            id: true,
            deal: { select: { title: true, client: { select: { companyName: true } } } },
          },
        },
      },
    });
  }

  async findOne(id: string): Promise<CalendarEntry> {
    const entry = await this.prisma.calendarEntry.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException('Calendar entry not found');
    return entry;
  }

  async update(id: string, dto: UpdateCalendarEntryDto): Promise<CalendarEntry> {
    await this.findOne(id);
    return this.prisma.calendarEntry.update({
      where: { id },
      data: {
        ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        ...(dto.platform !== undefined ? { platform: dto.platform } : {}),
        ...(dto.postType !== undefined ? { postType: dto.postType } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.creativeUrl !== undefined ? { creativeUrl: dto.creativeUrl } : {}),
        ...(dto.assignedToId !== undefined ? { assignedToId: dto.assignedToId } : {}),
      },
    });
  }

  /** Creative/social move a post through its production status (+ optional creative link). */
  async setStatus(id: string, dto: CalendarStatusDto): Promise<CalendarEntry> {
    await this.findOne(id);
    return this.prisma.calendarEntry.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.creativeUrl !== undefined ? { creativeUrl: dto.creativeUrl } : {}),
      },
    });
  }

  async remove(id: string): Promise<{ id: string }> {
    await this.findOne(id);
    await this.prisma.calendarEntry.delete({ where: { id } });
    return { id };
  }
}
