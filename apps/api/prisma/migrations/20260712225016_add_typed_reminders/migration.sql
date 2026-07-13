-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('CALL', 'MESSAGE', 'MEETING', 'EMAIL', 'TASK');

-- AlterTable
-- All additive and nullable: existing rows (auto scan reminders) keep type = NULL.
ALTER TABLE "reminders" ADD COLUMN     "due_at" TIMESTAMP(3),
ADD COLUMN     "type" "ReminderType",
ADD COLUMN     "title" TEXT,
ADD COLUMN     "note" TEXT;

-- CreateIndex
CREATE INDEX "reminders_entity_type_entity_id_idx" ON "reminders"("entity_type", "entity_id");
