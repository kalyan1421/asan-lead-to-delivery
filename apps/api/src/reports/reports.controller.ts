import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { DateRangeQuery } from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Roles(
  UserRole.ADMIN,
  UserRole.LEAD_MANAGER,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
  UserRole.TELECALLER,
)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('leads')
  @ApiOperation({ summary: 'Lead funnel + 8-week trend (role-scoped)' })
  leads(@CurrentUser() user: AuthUser) {
    return this.reports.leadsSummary(user);
  }

  @Get('leads/heatmap')
  @ApiOperation({ summary: 'Leads-created-per-day for the pipeline health heatmap (role-scoped)' })
  heatmap(@CurrentUser() user: AuthUser, @Query() q: DateRangeQuery) {
    return this.reports.leadsHeatmap(user, q);
  }

  @Get('leads/funnel')
  @ApiOperation({ summary: 'Stage-to-stage conversion funnel from LeadStatusHistory (role-scoped)' })
  funnel(@CurrentUser() user: AuthUser, @Query() q: DateRangeQuery) {
    return this.reports.leadsFunnel(user, q);
  }

  @Get('leads/export.xlsx')
  @ApiOperation({ summary: 'Export lead report as Excel' })
  async xlsx(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.reports.leadsWorkbook(user);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="asan-leads-report.xlsx"',
    });
    return new StreamableFile(buffer);
  }

  @Get('leads/export.pdf')
  @ApiOperation({ summary: 'Export lead report as PDF' })
  async pdf(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.reports.leadsPdf(user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="asan-leads-report.pdf"',
    });
    return new StreamableFile(buffer);
  }

  @Get('client/:id')
  @ApiOperation({ summary: 'Per-client performance report (deals, calendar, delivery)' })
  clientReport(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.clientSummary(id);
  }

  @Get('client/:id/export.xlsx')
  @ApiOperation({ summary: 'Export a client report as Excel' })
  async clientXlsx(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.reports.clientWorkbook(id);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="asan-client-${id}.xlsx"`,
    });
    return new StreamableFile(buffer);
  }

  @Get('client/:id/export.pdf')
  @ApiOperation({ summary: 'Export a client report as PDF' })
  async clientPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.reports.clientPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="asan-client-${id}.pdf"`,
    });
    return new StreamableFile(buffer);
  }
}
