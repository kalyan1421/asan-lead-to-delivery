import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, TechProject } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTechProjectDto, MilestoneDto, UpdateTechProjectDto } from './tech.dto';

interface Milestone {
  id: string;
  title: string;
  done: boolean;
  dueDate?: string;
}

@Injectable()
export class TechService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTechProjectDto): Promise<TechProject> {
    const deal = await this.prisma.deal.findUnique({ where: { id: dto.dealId } });
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.type !== 'TECH') {
      throw new BadRequestException('Deal is not a TECH deal');
    }
    const existing = await this.prisma.techProject.findUnique({
      where: { dealId: dto.dealId },
    });
    if (existing) throw new BadRequestException('Tech project already exists for this deal');

    return this.prisma.techProject.create({
      data: {
        dealId: dto.dealId,
        stack: dto.stack ?? [],
        status: dto.status ?? 'planned',
        milestones: [],
      },
    });
  }

  list(clientId?: string) {
    return this.prisma.techProject.findMany({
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
      },
    });
  }

  async findByDeal(dealId: string): Promise<TechProject | null> {
    return this.prisma.techProject.findUnique({ where: { dealId } });
  }

  async findOne(id: string): Promise<TechProject> {
    const tp = await this.prisma.techProject.findUnique({ where: { id } });
    if (!tp) throw new NotFoundException('Tech project not found');
    return tp;
  }

  async update(id: string, dto: UpdateTechProjectDto): Promise<TechProject> {
    await this.findOne(id);
    const data: Prisma.TechProjectUpdateInput = {};
    if (dto.stack !== undefined) data.stack = dto.stack;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.milestones !== undefined) {
      data.milestones = this.normalizeMilestones(dto.milestones) as unknown as Prisma.InputJsonValue;
    }
    return this.prisma.techProject.update({ where: { id }, data });
  }

  private normalizeMilestones(input: MilestoneDto[]): Milestone[] {
    return input.map((m) => ({
      id: m.id ?? randomUUID(),
      title: m.title,
      done: m.done ?? false,
      ...(m.dueDate ? { dueDate: m.dueDate } : {}),
    }));
  }
}
