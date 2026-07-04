-- AlterTable
ALTER TABLE "deals" ADD COLUMN "package" TEXT;
ALTER TABLE "deals" ADD COLUMN "services" JSONB NOT NULL DEFAULT '{}';
