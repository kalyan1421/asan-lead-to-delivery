import { Injectable, NotFoundException } from '@nestjs/common';
import { Deal } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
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

  private async ensureExists(id: string): Promise<void> {
    const deal = await this.prisma.deal.findUnique({ where: { id }, select: { id: true } });
    if (!deal) throw new NotFoundException('Deal not found');
  }
}
