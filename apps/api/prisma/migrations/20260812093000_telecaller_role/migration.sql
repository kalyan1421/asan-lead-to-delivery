-- Telecallers are a distinct seat: they work a call list and see only their own
-- leads. Additive enum value — no existing user rows change.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'TELECALLER';
