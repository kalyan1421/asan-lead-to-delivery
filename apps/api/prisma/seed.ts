import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'ak@asaninnovators.com').toLowerCase();
  const adminName = process.env.ADMIN_NAME ?? 'Asan Admin';

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: UserRole.ADMIN, active: true },
    create: { email: adminEmail, fullName: adminName, role: UserRole.ADMIN },
  });
  console.log(`✓ ADMIN ready: ${admin.email}`);

  // Optional sample team — remove for production. Skipped if any already present.
  if (process.env.SEED_SAMPLE_TEAM === 'true') {
    const sample: Array<{ email: string; fullName: string; role: UserRole }> = [
      { email: 'lead.manager@asaninnovators.com', fullName: 'Lead Manager', role: UserRole.LEAD_MANAGER },
      { email: 'ad.manager@asaninnovators.com', fullName: 'Ad Manager', role: UserRole.AD_MANAGER },
      { email: 'social@asaninnovators.com', fullName: 'Social Handler', role: UserRole.SOCIAL_HANDLER },
      { email: 'creative@asaninnovators.com', fullName: 'Creative', role: UserRole.CREATIVE },
    ];
    for (const s of sample) {
      await prisma.user.upsert({
        where: { email: s.email },
        update: {},
        create: s,
      });
    }
    console.log(`✓ Seeded ${sample.length} sample team members`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
