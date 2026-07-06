import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Client, DealType, LeadStatus, Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConvertLeadDto, UpdateClientDto } from './clients.dto';

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Convert a lead → client (+ optional first deal), flip lead to CONVERTED (TDD §6.1). */
  async convert(user: AuthUser, leadId: string, dto: ConvertLeadDto): Promise<Client> {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: { client: { select: { id: true } } },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    if (lead.client) throw new BadRequestException('Lead already converted');

    const client = await this.prisma.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          leadId,
          companyName: dto.companyName,
          industry: dto.industry,
          pocName: dto.pocName ?? lead.name,
          pocPhone: dto.pocPhone ?? lead.contactPhone,
          pocEmail: dto.pocEmail ?? lead.contactEmail,
          address: dto.address,
        },
      });

      if (dto.deal) {
        const deal = await tx.deal.create({
          data: {
            clientId: created.id,
            type: dto.deal.type,
            title: dto.deal.title,
            sowAmount: dto.deal.sowAmount,
            package: dto.deal.package,
            services: dto.deal.services ?? {},
            ownerId: lead.ownerId ?? user.id,
          },
        });

        // Start the delivery record so the sold services/tier flow straight into
        // the client's Delivery & Calendar tabs (instead of an empty "Start" button).
        if (dto.deal.type === DealType.DIGITAL_MARKETING) {
          await tx.dmEngagement.create({
            data: {
              dealId: deal.id,
              services: (dto.deal.services ?? {}) as Prisma.InputJsonValue,
            },
          });
        } else {
          await tx.techProject.create({ data: { dealId: deal.id, stack: [] } });
        }
      }

      await tx.lead.update({
        where: { id: leadId },
        data: { status: LeadStatus.CONVERTED },
      });

      await tx.leadStatusHistory.create({
        data: {
          leadId,
          fromStatus: lead.status,
          toStatus: LeadStatus.CONVERTED,
          changedById: user.id,
        },
      });

      return created;
    });

    if (lead.ownerId && lead.ownerId !== user.id) {
      await this.notifications.create({
        userId: lead.ownerId,
        title: `Lead converted: ${dto.companyName}`,
        link: `/clients/${client.id}`,
        email: true,
      });
    }

    return client;
  }

  list() {
    return this.prisma.client.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        lead: { select: { id: true, name: true, track: true } },
        _count: { select: { deals: true } },
        deals: { select: { sowAmount: true, status: true } },
      },
    });
  }

  async findOne(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        lead: { select: { id: true, name: true, source: true } },
        deals: {
          orderBy: { createdAt: 'desc' },
          include: { _count: { select: { sowDocs: true } } },
        },
      },
    });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async update(id: string, dto: UpdateClientDto): Promise<Client> {
    await this.findOne(id);
    return this.prisma.client.update({ where: { id }, data: dto });
  }
}
