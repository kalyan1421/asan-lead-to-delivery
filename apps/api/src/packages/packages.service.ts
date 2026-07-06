import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Package, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePackageDto, UpdatePackageDto } from './packages.dto';

@Injectable()
export class PackagesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Package[]> {
    return this.prisma.package.findMany({ orderBy: { monthlyAmount: 'asc' } });
  }

  async findOne(id: string): Promise<Package> {
    const pkg = await this.prisma.package.findUnique({ where: { id } });
    if (!pkg) throw new NotFoundException('Package not found');
    return pkg;
  }

  async create(dto: CreatePackageDto): Promise<Package> {
    try {
      return await this.prisma.package.create({
        data: {
          key: dto.key.toUpperCase(),
          label: dto.label,
          monthlyAmount: dto.monthlyAmount,
          tagline: dto.tagline,
          services: dto.services ?? [],
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('A package with this key already exists');
      }
      throw err;
    }
  }

  async update(id: string, dto: UpdatePackageDto): Promise<Package> {
    await this.findOne(id);
    return this.prisma.package.update({
      where: { id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.monthlyAmount !== undefined ? { monthlyAmount: dto.monthlyAmount } : {}),
        ...(dto.tagline !== undefined ? { tagline: dto.tagline } : {}),
        ...(dto.services !== undefined ? { services: dto.services } : {}),
      },
    });
  }

  async setActive(id: string, active: boolean): Promise<Package> {
    await this.findOne(id);
    return this.prisma.package.update({ where: { id }, data: { active } });
  }
}
