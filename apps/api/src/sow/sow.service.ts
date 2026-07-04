import { Injectable, NotFoundException } from '@nestjs/common';
import { SowDoc } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { StorageService } from '../common/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { buildSowDocx } from './sow.docx';
import { GenerateSowDto } from './sow.dto';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

@Injectable()
export class SowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Generate a new versioned SOW .docx for a deal, store it, record it. */
  async generate(
    user: AuthUser,
    dealId: string,
    dto: GenerateSowDto,
  ): Promise<{ id: string; version: number; downloadUrl: string }> {
    const deal = await this.prisma.deal.findUnique({
      where: { id: dealId },
      include: { client: true },
    });
    if (!deal) throw new NotFoundException('Deal not found');

    const last = await this.prisma.sowDoc.findFirst({
      where: { dealId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (last?.version ?? 0) + 1;

    const buffer = await buildSowDocx({
      version,
      deal: {
        title: deal.title,
        type: deal.type,
        sowAmount: deal.sowAmount ? Number(deal.sowAmount) : null,
      },
      client: {
        companyName: deal.client.companyName,
        pocName: deal.client.pocName,
        pocEmail: deal.client.pocEmail,
        address: deal.client.address,
      },
      scopeItems: dto.scopeItems ?? [],
      timeline: dto.timeline,
      paymentTerms: dto.paymentTerms,
      notes: dto.notes,
    });

    const path = `sow/${dealId}/v${version}.docx`;
    await this.storage.upload(path, buffer, DOCX_MIME);

    const record = await this.prisma.sowDoc.create({
      data: {
        dealId,
        version,
        fileUrl: path,
        amount: deal.sowAmount,
        generatedById: user.id,
      },
    });

    // Mark the quotation as sent when a SOW is generated (first time).
    if (deal.quotationStatus === 'DRAFT') {
      await this.prisma.deal.update({
        where: { id: dealId },
        data: { quotationStatus: 'SENT' },
      });
    }

    const downloadUrl = await this.storage.signedUrl(path);
    return { id: record.id, version, downloadUrl };
  }

  listForDeal(dealId: string): Promise<SowDoc[]> {
    return this.prisma.sowDoc.findMany({
      where: { dealId },
      orderBy: { version: 'desc' },
      include: { generatedBy: { select: { id: true, fullName: true } } },
    });
  }

  async download(id: string): Promise<{ downloadUrl: string }> {
    const doc = await this.prisma.sowDoc.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('SOW not found');
    return { downloadUrl: await this.storage.signedUrl(doc.fileUrl) };
  }
}
