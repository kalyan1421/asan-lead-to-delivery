import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, SupabaseJwtPayload } from './auth.types';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolve the application user for a verified Supabase token.
   * - Match by authId (fast path).
   * - Otherwise JIT-link by email: an ADMIN pre-creates the team member row,
   *   and the first Supabase login stamps the authId onto it.
   * - Reject deactivated users.
   */
  async resolveUser(payload: SupabaseJwtPayload): Promise<AuthUser> {
    const authId = payload.sub;
    const email = payload.email?.toLowerCase();

    let user = await this.prisma.user.findUnique({ where: { authId } });

    if (!user && email) {
      const byEmail = await this.prisma.user.findUnique({ where: { email } });
      if (byEmail && !byEmail.authId) {
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { authId },
        });
      } else if (byEmail && byEmail.authId && byEmail.authId !== authId) {
        throw new UnauthorizedException('Email already linked to another account');
      }
    }

    if (!user) {
      throw new ForbiddenException('No team account provisioned for this login');
    }
    if (!user.active) {
      throw new ForbiddenException('Account is deactivated');
    }

    return {
      id: user.id,
      authId: user.authId ?? authId,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      clientId: user.clientId,
    };
  }
}
