export type LeadTrack = 'TECH' | 'DIGITAL_MARKETING' | 'BOTH';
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
  | 'TELECALLER'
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
  services?: string[];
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
  client?: { id: string; companyName: string } | null;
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

export interface ActivityPerPerson {
  userId: string;
  fullName: string;
  calls: number;
  updates: number;
  leadsTouched: number;
}

/** Counted server-side, so a capped feed never understates the day. */
export interface ActivitySummary {
  calls: number;
  connected: number;
  statusUpdates: number;
  leadsTouched: number;
  perPerson: ActivityPerPerson[];
}

/** GET /followups/activity */
export interface ActivityReport {
  items: ActivityItem[];
  truncated: boolean;
  summary: ActivitySummary;
}

/** One entry in the day-wise activity feed. */
export interface ActivityItem {
  id: string;
  kind: 'FOLLOWUP' | 'STATUS';
  at: string;
  lead: { id: string; name: string };
  by?: UserRef | null;
  channel?: FollowupChannel;
  note?: string | null;
  outcome?: string | null;
  nextActionDate?: string | null;
  fromStatus?: LeadStatus | null;
  toStatus?: LeadStatus;
}

/** Quick outcomes a telecaller picks from after a call. */
export const CALL_OUTCOMES = [
  'Connected',
  'No answer',
  'Busy — call back',
  'Switched off',
  'Wrong number',
  'Not interested',
] as const;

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

export type ReminderType = 'CALL' | 'MESSAGE' | 'MEETING' | 'EMAIL' | 'TASK';
export type ReminderStatus = 'PENDING' | 'SENT' | 'DONE';

/** A hand-scheduled reminder attached to a lead (GET /reminders?leadId=). */
export interface LeadReminder {
  id: string;
  type: ReminderType;
  title?: string | null;
  note?: string | null;
  dueDate: string;
  dueAt?: string | null;
  status: ReminderStatus;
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

export interface HeatmapDay {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface FunnelStage {
  stage: LeadStatus;
  count: number;
  conversionFromPrev: number; // %, 100 for the first stage
}

export interface LeadsFunnel {
  stages: FunnelStage[];
  lostCount: number;
  from: string | null;
  to: string | null;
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
  status: string;
  socialAccounts?: SocialAccount[];
  deal?: DealRef | null;
  _count?: { socialAccounts: number; calendarEntries: number };
}

/** Same vocabulary as TechProject.status, reused for consistency. */
export const DELIVERY_STATUSES = ['planned', 'in_progress', 'in_review', 'delivered', 'on_hold'] as const;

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

// Starter Tech services — edit freely as the offering firms up.
export const TECH_SERVICES: { key: string; label: string }[] = [
  { key: 'website', label: 'Website' },
  { key: 'web_app', label: 'Web App' },
  { key: 'mobile_app', label: 'Mobile App' },
  { key: 'ecommerce', label: 'E-commerce' },
  { key: 'ui_ux', label: 'UI/UX Design' },
  { key: 'custom_software', label: 'Custom Software' },
  { key: 'crm_erp', label: 'CRM / ERP' },
  { key: 'integrations', label: 'API / Integrations' },
  { key: 'maintenance', label: 'Maintenance / Support' },
  { key: 'devops', label: 'Hosting / DevOps' },
];

/** Services offered for a track — drives the selectable chips on a lead. */
export function servicesForTrack(track: LeadTrack): { key: string; label: string }[] {
  if (track === 'TECH') return TECH_SERVICES;
  if (track === 'BOTH') return [...TECH_SERVICES, ...DM_SERVICES];
  return DM_SERVICES;
}

export const TRACK_OPTIONS: { value: LeadTrack; label: string; short: string }[] = [
  { value: 'TECH', label: 'Tech', short: 'Tech' },
  { value: 'DIGITAL_MARKETING', label: 'Digital Marketing', short: 'Digital Mktg' },
  { value: 'BOTH', label: 'Tech + Digital Marketing', short: 'Tech + DM' },
];

/** Short label for a lead/client track (table cells, chips). */
export function trackLabel(track: LeadTrack, form: 'short' | 'long' = 'short'): string {
  const opt = TRACK_OPTIONS.find((t) => t.value === track);
  if (!opt) return track;
  return form === 'short' ? opt.short : opt.label;
}

const SERVICE_LABELS: Record<string, string> = Object.fromEntries(
  [...DM_SERVICES, ...TECH_SERVICES].map((s) => [s.key, s.label]),
);

/** Human label for a stored service key (falls back to the raw key). */
export function serviceLabel(key: string): string {
  return SERVICE_LABELS[key] ?? key;
}

// Preset lead sources for the Source dropdown; "Other" reveals a free-text box.
export const SOURCE_OPTIONS = [
  'Referral',
  'Walk-in',
  'Instagram',
  'Facebook',
  'Google / Search',
  'WhatsApp',
  'Website',
  'Cold call',
  'Event / Expo',
  'Handwritten notes',
];

// Digital marketing package tiers — admin-managed (see /packages), fetched
// from the API rather than hardcoded. Used as quick-fill templates on Deal
// creation — picking one prefills the SOW amount and pre-enables the matching
// DM_SERVICES on the engagement.
export interface Package {
  id: string;
  key: string;
  label: string;
  monthlyAmount: number | string;
  tagline?: string | null;
  services: string[];
  active: boolean;
}

/** GST is always computed from the pre-GST base — never hardcoded, so quotes can't drift. */
export const GST_RATE = 0.18;

export function gstBreakdown(base: number): { base: number; gst: number; total: number } {
  const safe = Number.isFinite(base) && base > 0 ? base : 0;
  const gst = Math.round(safe * GST_RATE);
  return { base: safe, gst, total: safe + gst };
}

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

// Temperature pills are outlined (not solid-filled like status pills) so the
// two never read as the same thing when they sit in adjacent columns — even
// where they share a hue with a status, the ring makes "temperature" its own
// visual family.
export const TEMP_COLOR: Record<LeadTemperature, string> = {
  HOT: 'border border-rust/40 bg-rust-light/40 text-rust-dark',
  WARM: 'border border-gold/40 bg-gold-bg/40 text-gold',
  COLD: 'border border-teal/40 bg-teal-bg/40 text-teal',
};

// ── Project team: 4 fixed role slots per deal ───────────────────────
export type ProjectRole = 'LEAD_MANAGER' | 'AD_MANAGER' | 'CREATIVE' | 'SEO';

export const PROJECT_ROLES: ProjectRole[] = ['LEAD_MANAGER', 'AD_MANAGER', 'CREATIVE', 'SEO'];

export const PROJECT_ROLE_LABEL: Record<ProjectRole, string> = {
  LEAD_MANAGER: 'Lead Manager',
  AD_MANAGER: 'Ad Manager',
  CREATIVE: 'Creative',
  SEO: 'SEO',
};

export interface ProjectMember {
  id: string;
  dealId: string;
  role: ProjectRole;
  user: UserRef;
}
