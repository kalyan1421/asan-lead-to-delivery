import { UserRole } from '@prisma/client';

/**
 * Permission matrix — TDD §7. Server-side source of truth.
 *
 * Route-level access is enforced with `@Roles(...)` + RolesGuard (coarse).
 * Row-level scoping (`assigned` / `own`) is applied inside services in later
 * phases (e.g. an AD_MANAGER only sees leads where ownerId === self).
 * `Scope` documents that intent so services stay consistent.
 */
export type Permission =
  | 'leads:read'
  | 'leads:write'
  | 'followups:read'
  | 'followups:write'
  | 'convert:write' // convert lead → client + open deal
  | 'sow:write'
  | 'deals:read'
  | 'deals:write'
  | 'delivery.tech:read'
  | 'delivery.tech:write'
  | 'delivery.dm:read'
  | 'delivery.dm:write'
  | 'calendar:read'
  | 'calendar:write'
  | 'calendar:status' // creative can only move status
  | 'reports:read'
  | 'users:manage'
  | 'admin';

export type Scope = 'all' | 'assigned' | 'own' | 'none';

/** Which rows a role may touch for a given domain (used by services). */
export const DATA_SCOPE: Record<UserRole, { leads: Scope; reports: Scope }> = {
  ADMIN: { leads: 'all', reports: 'all' },
  LEAD_MANAGER: { leads: 'all', reports: 'all' },
  AD_MANAGER: { leads: 'assigned', reports: 'own' },
  SOCIAL_HANDLER: { leads: 'assigned', reports: 'own' },
  TELECALLER: { leads: 'assigned', reports: 'own' },
  CREATIVE: { leads: 'none', reports: 'none' },
  CLIENT: { leads: 'none', reports: 'none' },
};

const P = (...perms: Permission[]) => new Set<Permission>(perms);

export const ROLE_PERMISSIONS: Record<UserRole, Set<Permission>> = {
  ADMIN: P(
    'leads:read', 'leads:write',
    'followups:read', 'followups:write',
    'convert:write', 'sow:write',
    'deals:read', 'deals:write',
    'delivery.tech:read', 'delivery.tech:write',
    'delivery.dm:read', 'delivery.dm:write',
    'calendar:read', 'calendar:write', 'calendar:status',
    'reports:read', 'users:manage', 'admin',
  ),
  LEAD_MANAGER: P(
    'leads:read', 'leads:write',
    'followups:read', 'followups:write',
    'convert:write', 'sow:write',
    'deals:read', 'deals:write',
    'delivery.tech:read', 'delivery.dm:read',
    'reports:read',
  ),
  AD_MANAGER: P(
    'leads:read', 'leads:write',
    'followups:read', 'followups:write',
    'delivery.dm:read', 'delivery.dm:write',
    'calendar:read',
    'reports:read',
  ),
  SOCIAL_HANDLER: P(
    'leads:read', 'leads:write',
    'followups:read', 'followups:write',
    'delivery.dm:read', 'delivery.dm:write',
    'calendar:read', 'calendar:write', 'calendar:status',
    'reports:read',
  ),
  // Works a call list: reads and works its own leads, logs touches, nothing else.
  TELECALLER: P(
    'leads:read', 'leads:write',
    'followups:read', 'followups:write',
    'reports:read',
  ),
  CREATIVE: P(
    'delivery.dm:read', // view briefs
    'calendar:read', 'calendar:status',
  ),
  // Buyer portal only — no internal permissions (Phase 4).
  CLIENT: P(),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}
