-- A lead can want both service lines. Additive enum value: no backfill, no
-- rewrite of existing rows. Postgres won't let the new value be *used* in the
-- same transaction that adds it, which is fine — nothing here writes it.
ALTER TYPE "LeadTrack" ADD VALUE IF NOT EXISTS 'BOTH';
