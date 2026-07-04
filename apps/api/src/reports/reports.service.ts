import { Injectable } from '@nestjs/common';
import { LeadStatus, Prisma, UserRole } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

function scopeWhere(user: AuthUser): Prisma.LeadWhereInput {
  if (user.role === UserRole.ADMIN || user.role === UserRole.LEAD_MANAGER) return {};
  return { ownerId: user.id };
}

function startOfWeekUtc(offsetWeeks = 0): Date {
  const now = new Date();
  const day = now.getUTCDay(); // 0 = Sun
  const mondayOffset = (day + 6) % 7; // days since Monday
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - mondayOffset),
  );
  monday.setUTCDate(monday.getUTCDate() - offsetWeeks * 7);
  return monday;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async leadsSummary(user: AuthUser) {
    const scope = scopeWhere(user);
    const followupScope: Prisma.FollowupWhereInput =
      user.role === UserRole.ADMIN || user.role === UserRole.LEAD_MANAGER
        ? {}
        : { lead: { ownerId: user.id } };

    const weekAgo = new Date(Date.now() - 7 * 86400000);

    const [byStatusRaw, byTrackRaw, bySourceRaw, total, followupsLast7] =
      await Promise.all([
        this.prisma.lead.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
        this.prisma.lead.groupBy({ by: ['track'], where: scope, _count: { _all: true } }),
        this.prisma.lead.groupBy({ by: ['source'], where: scope, _count: { _all: true } }),
        this.prisma.lead.count({ where: scope }),
        this.prisma.followup.count({
          where: { ...followupScope, createdAt: { gte: weekAgo } },
        }),
      ]);

    const byStatus: Record<string, number> = {};
    for (const g of byStatusRaw) byStatus[g.status] = g._count._all;
    const byTrack: Record<string, number> = {};
    for (const g of byTrackRaw) byTrack[g.track] = g._count._all;
    const bySource: Record<string, number> = {};
    for (const g of bySourceRaw) bySource[g.source ?? 'Unknown'] = g._count._all;

    const converted = byStatus[LeadStatus.CONVERTED] ?? 0;
    const conversionRate = total > 0 ? Math.round((converted / total) * 1000) / 10 : 0;

    // 8-week trend of new leads and conversions.
    const series: { weekStart: string; newLeads: number; conversions: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const start = startOfWeekUtc(i);
      const end = startOfWeekUtc(i - 1);
      const [newLeads, conversions] = await Promise.all([
        this.prisma.lead.count({
          where: { ...scope, createdAt: { gte: start, lt: end } },
        }),
        this.prisma.lead.count({
          where: {
            ...scope,
            status: LeadStatus.CONVERTED,
            updatedAt: { gte: start, lt: end },
          },
        }),
      ]);
      series.push({ weekStart: start.toISOString().slice(0, 10), newLeads, conversions });
    }

    return {
      total,
      converted,
      lost: byStatus[LeadStatus.LOST] ?? 0,
      conversionRate,
      followupsLast7,
      byStatus,
      byTrack,
      bySource,
      series,
    };
  }

  /** Excel workbook: Summary sheet + full Leads sheet (role-scoped). */
  async leadsWorkbook(user: AuthUser): Promise<Buffer> {
    const summary = await this.leadsSummary(user);
    const leads = await this.prisma.lead.findMany({
      where: scopeWhere(user),
      include: { owner: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Asan Innovators';

    const s = wb.addWorksheet('Summary');
    s.addRow(['Asan Innovators — Lead Report']);
    s.addRow([]);
    s.addRow(['Metric', 'Value']);
    s.addRow(['Total leads', summary.total]);
    s.addRow(['Converted', summary.converted]);
    s.addRow(['Lost', summary.lost]);
    s.addRow(['Conversion rate %', summary.conversionRate]);
    s.addRow(['Follow-ups (7d)', summary.followupsLast7]);
    s.addRow([]);
    s.addRow(['By status', '']);
    for (const [k, v] of Object.entries(summary.byStatus)) s.addRow([k, v]);

    const l = wb.addWorksheet('Leads');
    l.columns = [
      { header: 'Name', key: 'name', width: 26 },
      { header: 'Track', key: 'track', width: 18 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Temperature', key: 'temperature', width: 12 },
      { header: 'Owner', key: 'owner', width: 20 },
      { header: 'Phone', key: 'phone', width: 16 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Source', key: 'source', width: 16 },
      { header: 'Next action', key: 'next', width: 14 },
      { header: 'Created', key: 'created', width: 14 },
    ];
    l.getRow(1).font = { bold: true };
    for (const ld of leads) {
      l.addRow({
        name: ld.name,
        track: ld.track,
        status: ld.status,
        temperature: ld.temperature,
        owner: ld.owner?.fullName ?? '',
        phone: ld.contactPhone ?? '',
        email: ld.contactEmail ?? '',
        source: ld.source ?? '',
        next: ld.nextActionDate ? ld.nextActionDate.toISOString().slice(0, 10) : '',
        created: ld.createdAt.toISOString().slice(0, 10),
      });
    }

    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** Branded PDF summary of the lead funnel. */
  async leadsPdf(user: AuthUser): Promise<Buffer> {
    const summary = await this.leadsSummary(user);
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];

    const done = new Promise<Buffer>((resolve) => {
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    doc.fillColor('#2563EB').fontSize(22).text('ASAN INNOVATORS', { align: 'center' });
    doc.fillColor('#334155').fontSize(10).text('Building Beyond Boundaries', { align: 'center' });
    doc.moveDown();
    doc.fillColor('#0f172a').fontSize(16).text('Lead Report', { align: 'center' });
    doc.fontSize(9).fillColor('#64748b')
      .text(new Date().toLocaleDateString('en-IN'), { align: 'center' });
    doc.moveDown(1.5);

    const line = (label: string, value: string | number) => {
      doc.fillColor('#334155').fontSize(11).text(`${label}: `, { continued: true });
      doc.fillColor('#0f172a').text(String(value));
    };
    doc.fillColor('#2563EB').fontSize(13).text('Summary');
    doc.moveDown(0.4);
    line('Total leads', summary.total);
    line('Converted', summary.converted);
    line('Lost', summary.lost);
    line('Conversion rate', `${summary.conversionRate}%`);
    line('Follow-ups (last 7 days)', summary.followupsLast7);
    doc.moveDown();

    doc.fillColor('#2563EB').fontSize(13).text('By status');
    doc.moveDown(0.4);
    for (const [k, v] of Object.entries(summary.byStatus)) line(k, v);

    doc.end();
    return done;
  }
}
