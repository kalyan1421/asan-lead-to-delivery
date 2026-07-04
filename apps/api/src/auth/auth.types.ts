import { UserRole } from '@prisma/client';

/** Verified Supabase JWT claims we rely on. */
export interface SupabaseJwtPayload {
  sub: string; // Supabase auth user id
  email?: string;
  aud?: string | string[];
  exp?: number;
  [key: string]: unknown;
}

/** The resolved application user attached to `req.user`. */
export interface AuthUser {
  id: string; // our users.id
  authId: string; // Supabase auth uid
  email: string;
  fullName: string;
  role: UserRole;
  clientId: string | null; // set for CLIENT-role portal users
}
