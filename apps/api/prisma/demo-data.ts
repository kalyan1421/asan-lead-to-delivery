/**
 * Local-dev demo data — leads across the pipeline, two converted clients with
 * deals/delivery records, and a couple of reminders. Safe to re-run: skips if
 * leads already exist unless FORCE=true.
 */
import {
  PrismaClient,
  UserRole,
  LeadTrack,
  LeadStatus,
  LeadTemperature,
  FollowupChannel,
  DealType,
  DealStatus,
  QuotationStatus,
  CalendarStatus,
  ReminderEntityType,
  ReminderStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

async function main(): Promise<void> {
  if (process.env.FORCE !== 'true') {
    const existing = await prisma.lead.count();
    if (existing > 0) {
      console.log(`✗ Skipped: ${existing} lead(s) already present. Re-run with FORCE=true to add more anyway.`);
      return;
    }
  }

  const admin = await prisma.user.upsert({
    where: { email: (process.env.ADMIN_EMAIL ?? 'ak@asaninnovators.com').toLowerCase() },
    update: {},
    create: { email: 'ak@asaninnovators.com', fullName: 'Kalyan Kumar Bedugam', role: UserRole.ADMIN },
  });

  const leadManager = await prisma.user.upsert({
    where: { email: 'priya.manager@asaninnovators.com' },
    update: {},
    create: { email: 'priya.manager@asaninnovators.com', fullName: 'Priya Manager', role: UserRole.LEAD_MANAGER },
  });

  const adManager = await prisma.user.upsert({
    where: { email: 'rahul.ads@asaninnovators.com' },
    update: {},
    create: { email: 'rahul.ads@asaninnovators.com', fullName: 'Rahul Ads', role: UserRole.AD_MANAGER },
  });

  const socialHandler = await prisma.user.upsert({
    where: { email: 'sneha.social@asaninnovators.com' },
    update: {},
    create: { email: 'sneha.social@asaninnovators.com', fullName: 'Sneha Social', role: UserRole.SOCIAL_HANDLER },
  });

  console.log(`✓ Team ready: ${[admin, leadManager, adManager, socialHandler].map((u) => u.fullName).join(', ')}`);

  // ── Open pipeline leads (no client yet) ──
  const pipelineLeads: Array<{
    name: string;
    contactPhone: string;
    contactEmail: string;
    source: string;
    requirementNote: string;
    track: LeadTrack;
    status: LeadStatus;
    temperature: LeadTemperature;
    ownerId: string;
    nextActionDate: Date | null;
    lostReason?: string;
  }> = [
    {
      name: 'Ganesh Traders',
      contactPhone: '+91 98765 43210',
      contactEmail: 'ganesh@ganeshtraders.in',
      source: 'Referral',
      requirementNote: 'Wants a POS + inventory app for their hardware store chain.',
      track: LeadTrack.TECH,
      status: LeadStatus.NEW,
      temperature: LeadTemperature.HOT,
      ownerId: leadManager.id,
      nextActionDate: daysFromNow(1),
    },
    {
      name: 'Coastal Bites Restaurant',
      contactPhone: '+91 90000 11223',
      contactEmail: 'owner@coastalbites.in',
      source: 'Instagram DM',
      requirementNote: 'Needs Instagram + Meta Ads to drive weekend footfall.',
      track: LeadTrack.DIGITAL_MARKETING,
      status: LeadStatus.CONTACTED,
      temperature: LeadTemperature.WARM,
      ownerId: adManager.id,
      nextActionDate: daysFromNow(2),
    },
    {
      name: 'Bright Future Academy',
      contactPhone: '+91 88990 22334',
      contactEmail: 'admin@brightfutureacademy.edu',
      source: 'Google Ads landing page',
      requirementNote: 'Admissions season push — Google + Meta ads, lead gen forms.',
      track: LeadTrack.DIGITAL_MARKETING,
      status: LeadStatus.FOLLOW_UP,
      temperature: LeadTemperature.WARM,
      ownerId: adManager.id,
      nextActionDate: daysFromNow(3),
    },
    {
      name: 'Vertex Logistics',
      contactPhone: '+91 91234 56780',
      contactEmail: 'ops@vertexlogistics.co.in',
      source: 'LinkedIn outreach',
      requirementNote: 'Fleet tracking dashboard, Flutter driver app.',
      track: LeadTrack.TECH,
      status: LeadStatus.POSITIVE,
      temperature: LeadTemperature.HOT,
      ownerId: leadManager.id,
      nextActionDate: daysFromNow(1),
    },
    {
      name: 'Sunrise Dental Clinic',
      contactPhone: '+91 99887 65544',
      contactEmail: 'contact@sunrisedental.in',
      source: 'Walk-in enquiry',
      requirementNote: 'Wanted a booking site, went cold after quote.',
      track: LeadTrack.TECH,
      status: LeadStatus.LOST,
      temperature: LeadTemperature.COLD,
      ownerId: leadManager.id,
      nextActionDate: null,
      lostReason: 'Budget mismatch — chose a cheaper freelancer',
    },
  ];

  for (const l of pipelineLeads) {
    const lead = await prisma.lead.create({
      data: {
        name: l.name,
        contactPhone: l.contactPhone,
        contactEmail: l.contactEmail,
        source: l.source,
        requirementNote: l.requirementNote,
        track: l.track,
        status: l.status,
        temperature: l.temperature,
        ownerId: l.ownerId,
        nextActionDate: l.nextActionDate,
        lostReason: l.lostReason ?? null,
      },
    });
    await prisma.followup.create({
      data: {
        leadId: lead.id,
        channel: FollowupChannel.CALL,
        note: 'Initial discovery call completed.',
        outcome: l.status === LeadStatus.LOST ? 'Not interested at this price point' : 'Interested, sending proposal',
        loggedById: l.ownerId,
        nextActionDate: l.nextActionDate,
      },
    });
    await prisma.leadStatusHistory.create({
      data: {
        leadId: lead.id,
        fromStatus: null,
        toStatus: l.status,
        changedById: l.ownerId,
        changedAt: lead.createdAt,
      },
    });
  }
  console.log(`✓ Created ${pipelineLeads.length} pipeline leads with follow-ups`);

  // ── Converted lead #1: Tech deal ──
  const techLead = await prisma.lead.create({
    data: {
      name: 'Orbit Retail Pvt Ltd',
      contactPhone: '+91 98111 22334',
      contactEmail: 'founder@orbitretail.in',
      source: 'Referral',
      requirementNote: 'Multi-store retail management platform.',
      track: LeadTrack.TECH,
      status: LeadStatus.CONVERTED,
      temperature: LeadTemperature.HOT,
      ownerId: leadManager.id,
    },
  });
  await prisma.leadStatusHistory.create({
    data: {
      leadId: techLead.id,
      fromStatus: null,
      toStatus: LeadStatus.CONVERTED,
      changedById: leadManager.id,
      changedAt: techLead.createdAt,
    },
  });
  const orbitClient = await prisma.client.create({
    data: {
      leadId: techLead.id,
      companyName: 'Orbit Retail Pvt Ltd',
      industry: 'Retail',
      pocName: 'Arjun Mehta',
      pocPhone: '+91 98111 22334',
      pocEmail: 'founder@orbitretail.in',
      address: 'HSR Layout, Bengaluru',
      driveUrl: 'https://drive.google.com/drive/folders/demo-orbit-retail',
    },
  });
  const orbitDeal = await prisma.deal.create({
    data: {
      clientId: orbitClient.id,
      type: DealType.TECH,
      title: 'Orbit Retail — Store Management Platform',
      package: 'GROWTH',
      services: { web_app: true, mobile_app: true, admin_dashboard: true },
      sowAmount: 85000,
      quotationStatus: QuotationStatus.APPROVED,
      status: DealStatus.WON,
      ownerId: leadManager.id,
    },
  });
  await prisma.techProject.create({
    data: {
      dealId: orbitDeal.id,
      stack: ['Flutter', 'NestJS', 'Supabase'],
      milestones: [
        { name: 'Discovery & wireframes', done: true },
        { name: 'Backend API', done: true },
        { name: 'Mobile app beta', done: false },
      ],
      status: 'in_progress',
    },
  });
  await prisma.sowDoc.create({
    data: {
      dealId: orbitDeal.id,
      version: 1,
      fileUrl: 'https://drive.google.com/file/d/demo-orbit-sow-v1',
      amount: 85000,
      generatedById: leadManager.id,
    },
  });
  console.log('✓ Created converted TECH client Orbit Retail with deal + project + SOW');

  // ── Converted lead #2: Digital Marketing deal ──
  const dmLead = await prisma.lead.create({
    data: {
      name: 'Zenith Fitness Studio',
      contactPhone: '+91 97000 88112',
      contactEmail: 'hello@zenithfitness.in',
      source: 'Instagram DM',
      requirementNote: 'Full social + ads management for 2 gym branches.',
      track: LeadTrack.DIGITAL_MARKETING,
      status: LeadStatus.CONVERTED,
      temperature: LeadTemperature.HOT,
      ownerId: adManager.id,
    },
  });
  await prisma.leadStatusHistory.create({
    data: {
      leadId: dmLead.id,
      fromStatus: null,
      toStatus: LeadStatus.CONVERTED,
      changedById: adManager.id,
      changedAt: dmLead.createdAt,
    },
  });
  const zenithClient = await prisma.client.create({
    data: {
      leadId: dmLead.id,
      companyName: 'Zenith Fitness Studio',
      industry: 'Fitness',
      pocName: 'Kavya Rao',
      pocPhone: '+91 97000 88112',
      pocEmail: 'hello@zenithfitness.in',
      address: 'Indiranagar, Bengaluru',
      driveUrl: 'https://drive.google.com/drive/folders/demo-zenith-fitness',
    },
  });
  const zenithDeal = await prisma.deal.create({
    data: {
      clientId: zenithClient.id,
      type: DealType.DIGITAL_MARKETING,
      title: 'Zenith Fitness — Growth Retainer',
      package: 'DOMINATOR',
      services: { meta_ads: true, social_handling: true, creatives_shoots: true, seo: false },
      sowAmount: 45000,
      quotationStatus: QuotationStatus.SENT,
      status: DealStatus.WON,
      ownerId: adManager.id,
    },
  });
  const zenithEngagement = await prisma.dmEngagement.create({
    data: {
      dealId: zenithDeal.id,
      services: { meta_ads: true, social_handling: true, creatives_shoots: true },
      budgets: { meta_ads: 20000 },
      adAccountIds: { meta: 'act_demo_zenith_123' },
    },
  });
  await prisma.socialAccount.createMany({
    data: [
      { engagementId: zenithEngagement.id, platform: 'Instagram', handle: '@zenithfitness', industry: 'Fitness' },
      { engagementId: zenithEngagement.id, platform: 'Facebook', handle: 'ZenithFitnessStudio', industry: 'Fitness' },
    ],
  });
  await prisma.calendarEntry.createMany({
    data: [
      {
        engagementId: zenithEngagement.id,
        date: daysFromNow(1),
        platform: 'Instagram',
        postType: 'Reel',
        status: CalendarStatus.SCHEDULED,
        assignedToId: socialHandler.id,
      },
      {
        engagementId: zenithEngagement.id,
        date: daysFromNow(3),
        platform: 'Instagram',
        postType: 'Carousel',
        status: CalendarStatus.PLANNED,
        assignedToId: socialHandler.id,
      },
    ],
  });
  console.log('✓ Created converted DM client Zenith Fitness with deal + engagement + calendar');

  // ── Reminders ──
  await prisma.reminder.createMany({
    data: [
      {
        entityType: ReminderEntityType.LEAD,
        entityId: pipelineLeads.length ? (await prisma.lead.findFirstOrThrow({ where: { name: 'Ganesh Traders' } })).id : techLead.id,
        dueDate: daysFromNow(1),
        status: ReminderStatus.PENDING,
        assignedToId: leadManager.id,
      },
      {
        entityType: ReminderEntityType.CALENDAR_ENTRY,
        entityId: (await prisma.calendarEntry.findFirstOrThrow({ where: { engagementId: zenithEngagement.id } })).id,
        dueDate: daysFromNow(1),
        status: ReminderStatus.PENDING,
        assignedToId: socialHandler.id,
      },
    ],
  });
  console.log('✓ Created 2 reminders');

  await prisma.notification.createMany({
    data: [
      { userId: admin.id, title: 'New hot lead: Ganesh Traders', body: 'Assigned to Priya Manager', link: '/leads' },
      { userId: leadManager.id, title: 'Follow-up due tomorrow', body: 'Ganesh Traders — next action', link: '/leads' },
    ],
  });
  console.log('✓ Created 2 notifications');

  console.log('\nDemo data pushed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
