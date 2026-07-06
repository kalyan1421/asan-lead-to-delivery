import { Injectable, NotFoundException } from '@nestjs/common';
import { Deal, ProjectMember, ProjectRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignTeamMemberDto,
  CreateDealDto,
  DealStatusDto,
  QuotationStatusDto,
  UpdateDealDto,
} from './deals.dto';

@Injectable()
export class DealsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDealDto): Promise<Deal> {
    const client = await this.prisma.client.findUnique({ where: { id: dto.clientId } });
    if (!client) throw new NotFoundException('Client not found');
    return this.prisma.deal.create({
      data: {
        clientId: dto.clientId,
        type: dto.type,
        title: dto.title,
        sowAmount: dto.sowAmount,
        package: dto.package,
        services: dto.services ?? {},
        ownerId: dto.ownerId,
      },
    });
  }

  list(clientId?: string) {
    return this.prisma.deal.findMany({
      where: clientId ? { clientId } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, companyName: true } },
        owner: { select: { id: true, fullName: true } },
        _count: { select: { sowDocs: true } },
      },
    });
  }

  async findOne(id: string) {
    const deal = await this.prisma.deal.findUnique({
      where: { id },
      include: {
        client: true,
        owner: { select: { id: true, fullName: true } },
        sowDocs: {
          orderBy: { version: 'desc' },
          include: { generatedBy: { select: { id: true, fullName: true } } },
        },
      },
    });
    if (!deal) throw new NotFoundException('Deal not found');
    return deal;
  }

  async update(id: string, dto: UpdateDealDto): Promise<Deal> {
    await this.ensureExists(id);
    return this.prisma.deal.update({ where: { id }, data: dto });
  }

  async setQuotation(id: string, dto: QuotationStatusDto): Promise<Deal> {
    await this.ensureExists(id);
    return this.prisma.deal.update({
      where: { id },
      data: { quotationStatus: dto.quotationStatus },
    });
  }

  async setStatus(id: string, dto: DealStatusDto): Promise<Deal> {
    await this.ensureExists(id);
    return this.prisma.deal.update({ where: { id }, data: { status: dto.status } });
  }

  async remove(id: string): Promise<{ id: string }> {
    await this.ensureExists(id);
    await this.prisma.deal.delete({ where: { id } });
    return { id };
  }

  /** The 4 role slots are fixed — every deal has the same set, only who fills them differs. */
  async getTeam(dealId: string): Promise<ProjectMember[]> {
    await this.ensureExists(dealId);
    return this.prisma.projectMember.findMany({
      where: { dealId },
      include: { user: { select: { id: true, fullName: true } } },
    });
  }

  async assignTeamMember(
    dealId: string,
    role: ProjectRole,
    dto: AssignTeamMemberDto,
  ): Promise<ProjectMember> {
    await this.ensureExists(dealId);
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException('User not found');
    return this.prisma.projectMember.upsert({
      where: { dealId_role: { dealId, role } },
      update: { userId: dto.userId },
      create: { dealId, role, userId: dto.userId },
      include: { user: { select: { id: true, fullName: true } } },
    });
  }

  async unassignTeamMember(dealId: string, role: ProjectRole): Promise<{ dealId: string; role: ProjectRole }> {
    await this.ensureExists(dealId);
    await this.prisma.projectMember.deleteMany({ where: { dealId, role } });
    return { dealId, role };
  }

  private async ensureExists(id: string): Promise<void> {
    const deal = await this.prisma.deal.findUnique({ where: { id }, select: { id: true } });
    if (!deal) throw new NotFoundException('Deal not found');
  }
}
