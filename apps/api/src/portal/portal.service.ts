import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { StorageService } from '../common/storage.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Read-only buyer portal (Phase 4). A CLIENT-role user is linked to one Client
 * (users.clientId) and may only read that client's own data.
 */
@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private clientId(user: AuthUser): string {
    if (!user.clientId) {
      throw new ForbiddenException('No client is linked to this account');
    }
    return user.clientId;
  }

  /** The client's own record with deals + SOW documents (client-visible). */
  async me(user: AuthUser) {
    const client = await this.prisma.client.findUnique({
      where: { id: this.clientId(user) },
      include: {
        deals: {
          orderBy: { createdAt: 'desc' },
          include: {
            sowDocs: {
              orderBy: { version: 'desc' },
              select: { id: true, version: true, createdAt: true },
            },
          },
        },
      },
    });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  /** Signed download URL, only if the SOW belongs to the caller's client. */
  async downloadSow(user: AuthUser, sowId: string): Promise<{ downloadUrl: string }> {
    const sow = await this.prisma.sowDoc.findUnique({
      where: { id: sowId },
      include: { deal: { select: { clientId: true } } },
    });
    if (!sow || sow.deal.clientId !== this.clientId(user)) {
      throw new NotFoundException('SOW not found');
    }
    return { downloadUrl: await this.storage.signedUrl(sow.fileUrl) };
  }
}
