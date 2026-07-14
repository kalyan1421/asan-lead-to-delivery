import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Auth admin wrapper (service-role). Passwords live in Supabase Auth,
 * not our DB — so provisioning a login or resetting a password both go through
 * the admin API here. Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
 */
@Injectable()
export class SupabaseAdminService {
  private readonly logger = new Logger(SupabaseAdminService.name);
  private readonly client: SupabaseClient | null;

  constructor(config: ConfigService) {
    const url = config.get<string>('supabase.url');
    const key = config.get<string>('supabase.serviceRoleKey');
    this.client =
      url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    if (!this.client) {
      this.logger.warn(
        'Supabase admin not configured — password management disabled.',
      );
    }
  }

  private assertClient(): SupabaseClient {
    if (!this.client) {
      throw new InternalServerErrorException(
        'Auth admin not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing)',
      );
    }
    return this.client;
  }

  /** Look up an existing Supabase Auth user by email (paginated scan). */
  private async findAuthUserByEmail(email: string): Promise<{ id: string } | null> {
    const client = this.assertClient();
    const target = email.toLowerCase();
    // Team is small; a few pages of 200 covers it comfortably.
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await client.auth.admin.listUsers({ page, perPage: 200 });
      if (error) {
        throw new InternalServerErrorException(`Auth lookup failed: ${error.message}`);
      }
      const match = data.users.find((u) => u.email?.toLowerCase() === target);
      if (match) return { id: match.id };
      if (data.users.length < 200) break; // last page
    }
    return null;
  }

  /**
   * Ensure a Supabase Auth user exists for `email` with `password` set, and
   * return its auth id. Idempotent: creates the login if missing, otherwise
   * resets the password on the existing one.
   */
  async ensureUserWithPassword(email: string, password: string): Promise<string> {
    const client = this.assertClient();
    const normalized = email.toLowerCase();

    const { data, error } = await client.auth.admin.createUser({
      email: normalized,
      password,
      email_confirm: true,
    });

    if (!error && data.user) {
      return data.user.id;
    }

    // Already registered — find and update the existing auth user instead.
    if (error && /already|registered|exists/i.test(error.message)) {
      const existing = await this.findAuthUserByEmail(normalized);
      if (!existing) {
        throw new InternalServerErrorException(
          'Auth user reported as existing but could not be found',
        );
      }
      await this.updatePassword(existing.id, password);
      return existing.id;
    }

    throw new BadRequestException(
      `Could not create login: ${error?.message ?? 'unknown error'}`,
    );
  }

  /** Reset the password on an existing Supabase Auth user by its auth id. */
  async updatePassword(authId: string, password: string): Promise<void> {
    const client = this.assertClient();
    const { error } = await client.auth.admin.updateUserById(authId, { password });
    if (error) {
      throw new BadRequestException(`Could not update password: ${error.message}`);
    }
  }
}
