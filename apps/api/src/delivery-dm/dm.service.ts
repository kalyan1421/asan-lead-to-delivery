import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DmEngagement, Prisma, SocialAccount } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateDmEngagementDto,
  CreateSocialAccountDto,
  UpdateDmEngagementDto,
  UpdateSocialAccountDto,
} from './dm.dto';

const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

@Injectable()
export class DmService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDmEngagementDto): Promise<DmEngagement> {
    const deal = await this.prisma.deal.findUnique({ where: { id: dto.dealId } });
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.type !== 'DIGITAL_MARKETING') {
      throw new BadRequestException('Deal is not a DIGITAL_MARKETING deal');
    }
    const existing = await this.prisma.dmEngagement.findUnique({
      where: { dealId: dto.dealId },
    });
    if (existing) throw new BadRequestException('Engagement already exists for this deal');

    return this.prisma.dmEngagement.create({
      data: {
        dealId: dto.dealId,
        services: asJson(dto.services ?? {}),
        budgets: asJson(dto.budgets ?? {}),
        adAccountIds: asJson(dto.adAccountIds ?? {}),
      },
    });
  }

  list(clientId?: string) {
    return this.prisma.dmEngagement.findMany({
      where: clientId ? { deal: { clientId } } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        deal: {
          select: {
            id: true,
            title: true,
            status: true,
            client: { select: { id: true, companyName: true } },
          },
        },
        _count: { select: { socialAccounts: true, calendarEntries: true } },
      },
    });
  }

  findByDeal(dealId: string): Promise<DmEngagement | null> {
    return this.prisma.dmEngagement.findUnique({ where: { dealId } });
  }

  async findOne(id: string) {
    const engagement = await this.prisma.dmEngagement.findUnique({
      where: { id },
      include: {
        socialAccounts: { orderBy: { createdAt: 'asc' } },
        deal: { select: { id: true, title: true, client: { select: { companyName: true } } } },
      },
    });
    if (!engagement) throw new NotFoundException('Engagement not found');
    return engagement;
  }

  async update(id: string, dto: UpdateDmEngagementDto): Promise<DmEngagement> {
    await this.ensureEngagement(id);
    const data: Prisma.DmEngagementUpdateInput = {};
    if (dto.services !== undefined) data.services = asJson(dto.services);
    if (dto.budgets !== undefined) data.budgets = asJson(dto.budgets);
    if (dto.adAccountIds !== undefined) data.adAccountIds = asJson(dto.adAccountIds);
    if (dto.status !== undefined) data.status = dto.status;
    return this.prisma.dmEngagement.update({ where: { id }, data });
  }

  // ── social accounts ──────────────────────────────────────────────
  async addSocialAccount(
    engagementId: string,
    dto: CreateSocialAccountDto,
  ): Promise<SocialAccount> {
    await this.ensureEngagement(engagementId);
    return this.prisma.socialAccount.create({ data: { engagementId, ...dto } });
  }

  listSocialAccounts(engagementId: string): Promise<SocialAccount[]> {
    return this.prisma.socialAccount.findMany({
      where: { engagementId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateSocialAccount(
    id: string,
    dto: UpdateSocialAccountDto,
  ): Promise<SocialAccount> {
    const acc = await this.prisma.socialAccount.findUnique({ where: { id } });
    if (!acc) throw new NotFoundException('Social account not found');
    return this.prisma.socialAccount.update({ where: { id }, data: dto });
  }

  async removeSocialAccount(id: string): Promise<{ id: string }> {
    const acc = await this.prisma.socialAccount.findUnique({ where: { id } });
    if (!acc) throw new NotFoundException('Social account not found');
    await this.prisma.socialAccount.delete({ where: { id } });
    return { id };
  }

  private async ensureEngagement(id: string): Promise<void> {
    const e = await this.prisma.dmEngagement.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!e) throw new NotFoundException('Engagement not found');
  }
}
