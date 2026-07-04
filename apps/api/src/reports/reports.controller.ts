import { Controller, Get, Res, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Roles(
  UserRole.ADMIN,
  UserRole.LEAD_MANAGER,
  UserRole.AD_MANAGER,
  UserRole.SOCIAL_HANDLER,
)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('leads')
  @ApiOperation({ summary: 'Lead funnel + 8-week trend (role-scoped)' })
  leads(@CurrentUser() user: AuthUser) {
    return this.reports.leadsSummary(user);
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
}
