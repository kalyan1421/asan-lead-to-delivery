// Mirrors the API's UserRole. The API is the enforcement boundary; this only
// controls which nav items a role sees (TDD §7).

export type UserRole =
  | 'ADMIN'
  | 'LEAD_MANAGER'
  | 'AD_MANAGER'
  | 'SOCIAL_HANDLER'
  | 'CREATIVE'
  | 'CLIENT';

export interface NavItem {
  label: string;
  href: string;
  roles: UserRole[]; // roles that can see this item
  phase: number; // which build phase delivers it
}

export const NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER', 'CREATIVE'], phase: 0 },
  { label: 'Leads', href: '/leads', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER'], phase: 1 },
  { label: 'Clients', href: '/clients', roles: ['ADMIN', 'LEAD_MANAGER'], phase: 2 },
  { label: 'Deals', href: '/deals', roles: ['ADMIN', 'LEAD_MANAGER'], phase: 2 },
  { label: 'Delivery', href: '/delivery', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER'], phase: 3 },
  { label: 'Calendar', href: '/calendar', roles: ['ADMIN', 'SOCIAL_HANDLER', 'CREATIVE'], phase: 3 },
  { label: 'Reports', href: '/reports', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER'], phase: 1 },
  { label: 'Team', href: '/team', roles: ['ADMIN'], phase: 0 },
  { label: 'My Portal', href: '/portal', roles: ['CLIENT'], phase: 4 },
];

export function navForRole(role: UserRole): NavItem[] {
  return NAV.filter((n) => n.roles.includes(role));
}

export const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Admin',
  LEAD_MANAGER: 'Lead Manager',
  AD_MANAGER: 'Ad Manager',
  SOCIAL_HANDLER: 'Social Handler',
  CREATIVE: 'Creative',
  CLIENT: 'Client',
};
