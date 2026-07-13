-- AlterTable
-- Additive: existing leads default to an empty service list.
ALTER TABLE "leads" ADD COLUMN "services" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
