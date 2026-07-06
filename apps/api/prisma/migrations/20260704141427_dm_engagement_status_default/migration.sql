-- AlterTable
ALTER TABLE "dm_engagements" ALTER COLUMN "status" SET DEFAULT 'planned';

-- Backfill rows created under the old default before any real client engaged
-- with this status vocabulary — safe to move existing 'active' engagements to
-- 'in_progress', the closest equivalent in the TechProject vocabulary.
UPDATE "dm_engagements" SET "status" = 'in_progress' WHERE "status" = 'active';
