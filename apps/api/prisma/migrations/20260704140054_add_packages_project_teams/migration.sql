-- CreateEnum
CREATE TYPE "ProjectRole" AS ENUM ('LEAD_MANAGER', 'AD_MANAGER', 'CREATIVE', 'SEO');

-- AlterTable
ALTER TABLE "dm_engagements" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';

-- CreateTable
CREATE TABLE "packages" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "monthly_amount" DECIMAL(14,2) NOT NULL,
    "tagline" TEXT,
    "services" JSONB NOT NULL DEFAULT '[]',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_members" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "ProjectRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "packages_key_key" ON "packages"("key");

-- CreateIndex
CREATE UNIQUE INDEX "project_members_deal_id_role_key" ON "project_members"("deal_id", "role");

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed the pricing tiers that used to be hardcoded in the frontend (DM_PACKAGES
-- in apps/web/src/lib/types.ts) so existing deal-creation flows keep working.
INSERT INTO "packages" ("id", "key", "label", "monthly_amount", "tagline", "services", "updated_at")
VALUES
  (gen_random_uuid(), 'STARTER', 'Starter', 20000, 'New businesses, local shops & early-stage startups',
    '["social_handling","gmb","seo","google_ads"]', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'GROWTH', 'Growth', 40000, 'Scaling brands, D2C businesses & growing sellers',
    '["social_handling","seo","google_ads","meta_ads","creatives_shoots"]', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'DOMINATOR', 'Dominator', 60000, 'Market leaders, enterprises & brands seeking national dominance',
    '["social_handling","seo","geo","google_ads","meta_ads","youtube_ads","creatives_shoots"]', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
