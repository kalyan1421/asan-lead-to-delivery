import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createRemoteJWKSet,
  jwtVerify,
  JWTPayload,
  JWTVerifyGetKey,
} from 'jose';
import { SupabaseJwtPayload } from './auth.types';

/**
 * Verifies Supabase Auth JWTs.
 * - Prefers JWKS (asymmetric signing keys — the modern Supabase default).
 * - Falls back to the legacy HS256 shared secret when SUPABASE_JWT_SECRET is set.
 */
@Injectable()
export class SupabaseTokenService {
  private readonly logger = new Logger(SupabaseTokenService.name);
  private readonly jwks?: JWTVerifyGetKey;
  private readonly hs256Secret?: Uint8Array;
  private readonly audience: string;

  constructor(private readonly config: ConfigService) {
    const jwksUrl = this.config.get<string>('supabase.jwksUrl');
    const secret = this.config.get<string>('supabase.jwtSecret');
    this.audience = this.config.get<string>('supabase.jwtAud') ?? 'authenticated';

    if (jwksUrl) {
      this.jwks = createRemoteJWKSet(new URL(jwksUrl));
    }
    if (secret) {
      this.hs256Secret = new TextEncoder().encode(secret);
    }
    if (!this.jwks && !this.hs256Secret) {
      this.logger.warn(
        'No SUPABASE_JWKS_URL or SUPABASE_JWT_SECRET configured — auth will reject all tokens.',
      );
    }
  }

  async verify(token: string): Promise<SupabaseJwtPayload> {
    const payload = await this.tryVerify(token);
    if (!payload.sub) {
      throw new UnauthorizedException('Token missing subject');
    }
    return payload as SupabaseJwtPayload;
  }

  private async tryVerify(token: string): Promise<JWTPayload> {
    const opts = { audience: this.audience };

    if (this.jwks) {
      try {
        const { payload } = await jwtVerify(token, this.jwks, opts);
        return payload;
      } catch (err) {
        if (!this.hs256Secret) {
          throw new UnauthorizedException('Invalid token');
        }
        this.logger.debug(`JWKS verify failed, trying HS256: ${String(err)}`);
      }
    }

    if (this.hs256Secret) {
      try {
        const { payload } = await jwtVerify(token, this.hs256Secret, opts);
        return payload;
      } catch {
        throw new UnauthorizedException('Invalid token');
      }
    }

    throw new UnauthorizedException('Auth not configured');
  }
}
