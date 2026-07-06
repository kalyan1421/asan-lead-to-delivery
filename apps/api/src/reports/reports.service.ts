import { Injectable, NotFoundException } from '@nestjs/common';
import { LeadStatus, Prisma, UserRole } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { AuthUser } from '../auth/auth.types';
import { PIPELINE_ORDER } from '../leads/leads.service';
import { PrismaService } from '../prisma/prisma.service';
import { DateRangeQuery } from './reports.dto';

const FUNNEL_STAGES: LeadStatus[] = PIPELINE_ORDER.filter((s) => s !== LeadStatus.LOST);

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

  /** Leads created per day (role-scoped) — sparse, frontend fills zero-count days. */
  async leadsHeatmap(user: AuthUser, q: DateRangeQuery): Promise<{ date: string; count: number }[]> {
    const scope = scopeWhere(user);
    const from = q.from ? new Date(`${q.from}T00:00:00.000Z`) : new Date(Date.now() - 364 * 86400000);
    const to = q.to ? new Date(`${q.to}T23:59:59.999Z`) : new Date();
    const ownerFilter = scope.ownerId
      ? Prisma.sql`AND owner_id = ${scope.ownerId}::uuid`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT date_trunc('day', created_at AT TIME ZONE 'UTC')::date AS day, COUNT(*) AS count
      FROM leads
      WHERE created_at >= ${from} AND created_at <= ${to} ${ownerFilter}
      GROUP BY day
      ORDER BY day
    `;

    return rows.map((r) => ({ date: r.day.toISOString().slice(0, 10), count: Number(r.count) }));
  }

  /**
   * Stage-to-stage conversion funnel from LeadStatusHistory (role-scoped).
   * Counts distinct leads reaching each stage — `distinct` on leadId+toStatus
   * (not a plain groupBy count) so a lead bouncing between statuses more than
   * once isn't double-counted.
   */
  async leadsFunnel(user: AuthUser, q: DateRangeQuery) {
    const scope = scopeWhere(user);
    const changedAt: Prisma.DateTimeFilter = {};
    if (q.from) changedAt.gte = new Date(`${q.from}T00:00:00.000Z`);
    if (q.to) changedAt.lte = new Date(`${q.to}T23:59:59.999Z`);

    const rows = await this.prisma.leadStatusHistory.findMany({
      where: {
        ...(q.from || q.to ? { changedAt } : {}),
        lead: scope,
        toStatus: { in: [...FUNNEL_STAGES, LeadStatus.LOST] },
      },
      distinct: ['leadId', 'toStatus'],
      select: { toStatus: true },
    });

    const counts: Record<string, number> = {};
    for (const s of [...FUNNEL_STAGES, LeadStatus.LOST]) counts[s] = 0;
    for (const r of rows) counts[r.toStatus] += 1;

    const stages = FUNNEL_STAGES.map((stage, i) => {
      const count = counts[stage];
      const prevCount = i > 0 ? counts[FUNNEL_STAGES[i - 1]] : count;
      const conversionFromPrev =
        i === 0 ? 100 : prevCount > 0 ? Math.round((count / prevCount) * 1000) / 10 : 0;
      return { stage, count, conversionFromPrev };
    });

    return {
      stages,
      lostCount: counts[LeadStatus.LOST],
      from: q.from ?? null,
      to: q.to ?? null,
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

  // ── Per-client performance report (TDD §6.4 "export per client") ──────

  async clientSummary(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, companyName: true, industry: true },
    });
    if (!client) throw new NotFoundException('Client not found');

    const [deals, postGroups, tech, dm] = await Promise.all([
      this.prisma.deal.findMany({
        where: { clientId },
        select: {
          id: true,
          title: true,
          type: true,
          status: true,
          quotationStatus: true,
          sowAmount: true,
          package: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.calendarEntry.groupBy({
        by: ['status'],
        where: { engagement: { deal: { clientId } } },
        _count: { _all: true },
      }),
      this.prisma.techProject.findMany({
        where: { deal: { clientId } },
        select: { status: true, milestones: true, deal: { select: { title: true } } },
      }),
      this.prisma.dmEngagement.findMany({
        where: { deal: { clientId } },
        select: {
          services: true,
          deal: { select: { title: true } },
          _count: { select: { socialAccounts: true, calendarEntries: true } },
        },
      }),
    ]);

    // Financials — DM deals are monthly retainers (GST is a recurring line);
    // TECH deals are one-time project fees, kept separate so GST isn't applied
    // to them as if monthly.
    const monthlyBase = deals
      .filter((d) => d.type === 'DIGITAL_MARKETING')
      .reduce((s, d) => s + Number(d.sowAmount ?? 0), 0);
    const oneTimeBase = deals
      .filter((d) => d.type === 'TECH')
      .reduce((s, d) => s + Number(d.sowAmount ?? 0), 0);
    const gst = Math.round(monthlyBase * 0.18);
    const dealsByStatus: Record<string, number> = {};
    for (const d of deals) dealsByStatus[d.status] = (dealsByStatus[d.status] ?? 0) + 1;

    // Content calendar — completed = POSTED.
    const postsByStatus: Record<string, number> = {};
    let postsTotal = 0;
    for (const g of postGroups) {
      postsByStatus[g.status] = g._count._all;
      postsTotal += g._count._all;
    }

    // Delivery — milestone progress across the client's tech projects.
    let milestonesDone = 0;
    let milestonesTotal = 0;
    const techProjects = tech.map((t) => {
      const ms = Array.isArray(t.milestones) ? (t.milestones as { done?: boolean }[]) : [];
      const done = ms.filter((m) => m?.done).length;
      milestonesDone += done;
      milestonesTotal += ms.length;
      return { title: t.deal?.title ?? 'Tech project', status: t.status, done, total: ms.length };
    });
    const engagements = dm.map((e) => ({
      title: e.deal?.title ?? 'Engagement',
      services: Object.entries((e.services as Record<string, boolean>) ?? {})
        .filter(([, v]) => v)
        .map(([k]) => k),
      socialAccounts: e._count.socialAccounts,
      posts: e._count.calendarEntries,
    }));

    return {
      client,
      financials: {
        monthlyBase,
        gst,
        total: monthlyBase + gst,
        oneTimeBase,
        dealCount: deals.length,
        byStatus: dealsByStatus,
        deals: deals.map((d) => ({
          ...d,
          sowAmount: d.sowAmount ? Number(d.sowAmount) : null,
        })),
      },
      calendar: {
        total: postsTotal,
        completed: postsByStatus['POSTED'] ?? 0,
        byStatus: postsByStatus,
      },
      delivery: { milestonesDone, milestonesTotal, techProjects, engagements },
    };
  }

  /** Excel workbook for one client: Summary + Deals sheets. */
  async clientWorkbook(clientId: string): Promise<Buffer> {
    const s = await this.clientSummary(clientId);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Asan Innovators';

    const sheet = wb.addWorksheet('Summary');
    sheet.addRow(['Asan Innovators — Client Report']);
    sheet.addRow([s.client.companyName]);
    sheet.addRow([]);
    sheet.addRow(['Metric', 'Value']);
    sheet.addRow(['Deals', s.financials.dealCount]);
    sheet.addRow(['Monthly value — DM (pre-GST)', s.financials.monthlyBase]);
    sheet.addRow(['GST (18%)', s.financials.gst]);
    sheet.addRow(['Monthly total (incl GST)', s.financials.total]);
    sheet.addRow(['One-time — Tech (pre-GST)', s.financials.oneTimeBase]);
    sheet.addRow(['Calendar posts', s.calendar.total]);
    sheet.addRow(['Posts completed', s.calendar.completed]);
    sheet.addRow(['Milestones', `${s.delivery.milestonesDone}/${s.delivery.milestonesTotal}`]);

    const d = wb.addWorksheet('Deals');
    d.columns = [
      { header: 'Title', key: 'title', width: 30 },
      { header: 'Type', key: 'type', width: 18 },
      { header: 'Package', key: 'pkg', width: 14 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Quotation', key: 'quotation', width: 12 },
      { header: 'Monthly (INR)', key: 'amount', width: 14 },
    ];
    d.getRow(1).font = { bold: true };
    for (const deal of s.financials.deals) {
      d.addRow({
        title: deal.title,
        type: deal.type,
        pkg: deal.package ?? '',
        status: deal.status,
        quotation: deal.quotationStatus,
        amount: deal.sowAmount ?? '',
      });
    }
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** Branded per-client PDF. */
  async clientPdf(clientId: string): Promise<Buffer> {
    const s = await this.clientSummary(clientId);
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve) => {
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    doc.fillColor('#2563EB').fontSize(22).text('ASAN INNOVATORS', { align: 'center' });
    doc.fillColor('#334155').fontSize(10).text('Building Beyond Boundaries', { align: 'center' });
    doc.moveDown();
    doc.fillColor('#0f172a').fontSize(16).text(`Client Report — ${s.client.companyName}`, {
      align: 'center',
    });
    doc.fontSize(9).fillColor('#64748b')
      .text(new Date().toLocaleDateString('en-IN'), { align: 'center' });
    doc.moveDown(1.5);

    const line = (label: string, value: string | number) => {
      doc.fillColor('#334155').fontSize(11).text(`${label}: `, { continued: true });
      doc.fillColor('#0f172a').text(String(value));
    };

    doc.fillColor('#2563EB').fontSize(13).text('Financials');
    doc.moveDown(0.4);
    line('Deals', s.financials.dealCount);
    line('Monthly — DM (pre-GST)', `INR ${s.financials.monthlyBase.toLocaleString('en-IN')}`);
    line('GST (18%)', `INR ${s.financials.gst.toLocaleString('en-IN')}`);
    line('Monthly total (incl GST)', `INR ${s.financials.total.toLocaleString('en-IN')}`);
    line('One-time — Tech (pre-GST)', `INR ${s.financials.oneTimeBase.toLocaleString('en-IN')}`);
    doc.moveDown();

    doc.fillColor('#2563EB').fontSize(13).text('Content calendar');
    doc.moveDown(0.4);
    line('Total posts', s.calendar.total);
    line('Completed (posted)', s.calendar.completed);
    doc.moveDown();

    doc.fillColor('#2563EB').fontSize(13).text('Delivery');
    doc.moveDown(0.4);
    line('Milestones done', `${s.delivery.milestonesDone}/${s.delivery.milestonesTotal}`);
    line('Tech projects', s.delivery.techProjects.length);
    line('DM engagements', s.delivery.engagements.length);

    doc.end();
    return done;
  }
}
