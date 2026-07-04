export type LeadTrack = 'TECH' | 'DIGITAL_MARKETING';
export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'FOLLOW_UP'
  | 'POSITIVE'
  | 'CONVERTED'
  | 'LOST';
export type LeadTemperature = 'HOT' | 'WARM' | 'COLD';
export type FollowupChannel = 'CALL' | 'MESSAGE' | 'EMAIL' | 'VISIT';

export interface UserRef {
  id: string;
  fullName: string;
  email?: string;
}

export type TeamRole =
  | 'ADMIN'
  | 'LEAD_MANAGER'
  | 'AD_MANAGER'
  | 'SOCIAL_HANDLER'
  | 'CREATIVE'
  | 'CLIENT';

export interface TeamMember {
  id: string;
  fullName: string;
  email: string;
  role: TeamRole;
  active: boolean;
  authId?: string | null;
  createdAt: string;
}

export interface Lead {
  id: string;
  name: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  source?: string | null;
  requirementNote?: string | null;
  track: LeadTrack;
  status: LeadStatus;
  temperature: LeadTemperature;
  ownerId?: string | null;
  owner?: UserRef | null;
  nextActionDate?: string | null;
  lostReason?: string | null;
  createdAt: string;
  updatedAt: string;
  followups?: Followup[];
  client?: { id: string } | null;
}

export interface Followup {
  id: string;
  leadId: string;
  channel: FollowupChannel;
  note?: string | null;
  outcome?: string | null;
  loggedBy?: UserRef | null;
  nextActionDate?: string | null;
  createdAt: string;
}

export interface LeadStats {
  dueToday: number;
  overdue: number;
  newThisWeek: number;
  converted30d: number;
  noNextAction: number;
  byStatus: Record<string, number>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string | null;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  entityId: string;
  dueDate: string;
  lead?: { id: string; name: string; status: LeadStatus } | null;
}

export interface LeadsReport {
  total: number;
  converted: number;
  lost: number;
  conversionRate: number;
  followupsLast7: number;
  byStatus: Record<string, number>;
  byTrack: Record<string, number>;
  bySource: Record<string, number>;
  series: { weekStart: string; newLeads: number; conversions: number }[];
}

export type DealType = 'TECH' | 'DIGITAL_MARKETING';
export type QuotationStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';
export type DealStatus = 'OPEN' | 'WON' | 'LOST';

export interface SowDoc {
  id: string;
  version: number;
  fileUrl: string;
  amount?: string | number | null;
  createdAt: string;
  generatedBy?: UserRef | null;
}

export interface Deal {
  id: string;
  clientId: string;
  type: DealType;
  title: string;
  sowAmount?: string | number | null;
  package?: string | null;
  services?: Record<string, boolean> | null;
  quotationStatus: QuotationStatus;
  status: DealStatus;
  owner?: UserRef | null;
  client?: { id: string; companyName: string } | null;
  createdAt: string;
  sowDocs?: SowDoc[];
  _count?: { sowDocs: number };
}

export interface Client {
  id: string;
  companyName: string;
  industry?: string | null;
  pocName?: string | null;
  pocPhone?: string | null;
  pocEmail?: string | null;
  address?: string | null;
  driveUrl?: string | null;
  createdAt: string;
  lead?: { id: string; name: string; track?: LeadTrack; source?: string | null } | null;
  deals?: Deal[];
  _count?: { deals: number };
}

export const QUOTATION_STATUSES: QuotationStatus[] = ['DRAFT', 'SENT', 'APPROVED', 'REJECTED'];
export const DEAL_STATUSES: DealStatus[] = ['OPEN', 'WON', 'LOST'];

// ── Phase 3: Delivery ──────────────────────────────────────────────
export interface Milestone {
  id: string;
  title: string;
  done: boolean;
  dueDate?: string;
}

export interface DealRef {
  id: string;
  title: string;
  status?: DealStatus;
  client?: { id?: string; companyName: string } | null;
}

export interface TechProject {
  id: string;
  dealId: string;
  stack: string[];
  milestones: Milestone[];
  status: string;
  deal?: DealRef | null;
}

export interface SocialAccount {
  id: string;
  engagementId: string;
  platform: string;
  industry?: string | null;
  handle?: string | null;
  loginRef?: string | null;
}

export interface DmEngagement {
  id: string;
  dealId: string;
  services: Record<string, boolean>;
  budgets: Record<string, number>;
  adAccountIds: Record<string, string>;
  socialAccounts?: SocialAccount[];
  deal?: DealRef | null;
  _count?: { socialAccounts: number; calendarEntries: number };
}

export type CalendarStatus = 'PLANNED' | 'DESIGNED' | 'SCHEDULED' | 'POSTED';

export interface CalendarEntry {
  id: string;
  engagementId: string;
  date: string;
  platform: string;
  postType?: string | null;
  status: CalendarStatus;
  creativeUrl?: string | null;
  assignedTo?: UserRef | null;
  engagement?: {
    id: string;
    deal?: { title: string; client?: { companyName: string } | null } | null;
  } | null;
}

export const CALENDAR_STATUSES: CalendarStatus[] = ['PLANNED', 'DESIGNED', 'SCHEDULED', 'POSTED'];

export const CALENDAR_STATUS_COLOR: Record<CalendarStatus, string> = {
  PLANNED: 'bg-stone-bg text-stone',
  DESIGNED: 'bg-plum-bg text-plum',
  SCHEDULED: 'bg-teal-bg text-teal',
  POSTED: 'bg-moss text-white',
};

export const DM_SERVICES: { key: string; label: string }[] = [
  { key: 'meta_ads', label: 'Meta Ads' },
  { key: 'google_ads', label: 'Google Ads' },
  { key: 'gmb', label: 'Google My Business' },
  { key: 'pmax', label: 'Performance Max' },
  { key: 'youtube_ads', label: 'YouTube Ads' },
  { key: 'whatsapp_sms', label: 'WhatsApp / SMS' },
  { key: 'social_handling', label: 'Social Handling' },
  { key: 'seo', label: 'SEO' },
  { key: 'geo', label: 'GEO' },
  { key: 'aeo', label: 'AEO' },
  { key: 'creatives_shoots', label: 'Creatives & Shoots' },
];

// Digital marketing package tiers (Asan Innovators pricing flyer). Used as
// quick-fill templates on Deal creation — picking one prefills the SOW amount
// and pre-enables the matching DM_SERVICES on the engagement.
export interface DmPackage {
  key: 'STARTER' | 'GROWTH' | 'DOMINATOR';
  label: string;
  monthlyAmount: number;
  tagline: string;
  popular?: boolean;
  services: string[];
  /** Advertised inclusions with no corresponding DM_SERVICES key yet. */
  unmodeled?: string[];
}

export const DM_PACKAGES: DmPackage[] = [
  {
    key: 'STARTER',
    label: 'Starter',
    monthlyAmount: 20000,
    tagline: 'New businesses, local shops & early-stage startups',
    services: ['social_handling', 'gmb', 'seo', 'google_ads'],
  },
  {
    key: 'GROWTH',
    label: 'Growth',
    monthlyAmount: 40000,
    tagline: 'Scaling brands, D2C businesses & growing sellers',
    popular: true,
    services: ['social_handling', 'seo', 'google_ads', 'meta_ads', 'creatives_shoots'],
    unmodeled: ['Influencer collabs (2–3/mo)', 'AI chatbot lead capture'],
  },
  {
    key: 'DOMINATOR',
    label: 'Dominator',
    monthlyAmount: 60000,
    tagline: 'Market leaders, enterprises & brands seeking national dominance',
    services: [
      'social_handling',
      'seo',
      'geo',
      'google_ads',
      'meta_ads',
      'youtube_ads',
      'creatives_shoots',
    ],
    unmodeled: ['LinkedIn Ads', 'Influencer campaigns (5–10/mo)', 'Dedicated account manager'],
  },
];

/** GST is always computed from the pre-GST base — never hardcoded, so quotes can't drift. */
export const GST_RATE = 0.18;

export function gstBreakdown(base: number): { base: number; gst: number; total: number } {
  const safe = Number.isFinite(base) && base > 0 ? base : 0;
  const gst = Math.round(safe * GST_RATE);
  return { base: safe, gst, total: safe + gst };
}

export const DM_PACKAGE_BY_KEY: Record<string, DmPackage> = Object.fromEntries(
  DM_PACKAGES.map((p) => [p.key, p]),
);

/** Canonical rupee formatter — the single source of truth for ₹ across the app. */
export function inr(v?: number | string | null): string {
  if (v == null || v === '') return '—';
  const n = typeof v === 'string' ? Number(v) : v;
  if (!Number.isFinite(n)) return '—';
  return `₹${n.toLocaleString('en-IN')}`;
}

export const LEAD_STATUSES: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'FOLLOW_UP',
  'POSITIVE',
  'CONVERTED',
  'LOST',
];

export const STATUS_COLOR: Record<LeadStatus, string> = {
  NEW: 'bg-stone-bg text-stone',
  CONTACTED: 'bg-teal-bg text-teal',
  FOLLOW_UP: 'bg-gold-bg text-gold',
  POSITIVE: 'bg-moss-bg text-moss',
  CONVERTED: 'bg-moss text-white',
  LOST: 'bg-brick-bg text-brick',
};

export const TEMP_COLOR: Record<LeadTemperature, string> = {
  HOT: 'bg-rust-light text-rust-dark',
  WARM: 'bg-gold-bg text-gold',
  COLD: 'bg-teal-bg text-teal',
};
