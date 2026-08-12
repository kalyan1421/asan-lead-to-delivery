// Mirrors the API's UserRole. The API is the enforcement boundary; this only
// controls which nav items a role sees (TDD §7).

export type UserRole =
  | 'ADMIN'
  | 'LEAD_MANAGER'
  | 'AD_MANAGER'
  | 'SOCIAL_HANDLER'
  | 'TELECALLER'
  | 'CREATIVE'
  | 'CLIENT';

export interface NavItem {
  label: string;
  href: string;
  roles: UserRole[]; // roles that can see this item
}

export const NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER', 'TELECALLER', 'CREATIVE'] },
  { label: 'Leads', href: '/leads', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER', 'TELECALLER'] },
  { label: 'Activity', href: '/activity', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER', 'TELECALLER'] },
  { label: 'Clients', href: '/clients', roles: ['ADMIN', 'LEAD_MANAGER'] },
  { label: 'Delivery', href: '/delivery', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER'] },
  { label: 'Calendar', href: '/calendar', roles: ['ADMIN', 'SOCIAL_HANDLER', 'CREATIVE'] },
  { label: 'Reports', href: '/reports', roles: ['ADMIN', 'LEAD_MANAGER', 'AD_MANAGER', 'SOCIAL_HANDLER', 'TELECALLER'] },
  { label: 'Team', href: '/team', roles: ['ADMIN'] },
  { label: 'Packages', href: '/packages', roles: ['ADMIN'] },
  { label: 'My Portal', href: '/portal', roles: ['CLIENT'] },
];

export function navForRole(role: UserRole): NavItem[] {
  return NAV.filter((n) => n.roles.includes(role));
}

export const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Admin',
  LEAD_MANAGER: 'Lead Manager',
  AD_MANAGER: 'Ad Manager',
  SOCIAL_HANDLER: 'Social Handler',
  TELECALLER: 'Telecaller',
  CREATIVE: 'Creative',
  CLIENT: 'Client',
};
