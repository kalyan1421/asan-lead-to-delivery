#!/usr/bin/env bash
#
# Zero-drama deploy for the Asan Lead-to-Delivery droplet.
# Order matters: migrate the DB BEFORE restarting the API/worker that read the new schema.
# Idempotent — safe to re-run. Run from the repo root on the host.
#
#   ./scripts/deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."
echo "▶ Deploying from $(pwd)"

echo "▶ 1/5  Pulling latest code"
git pull --ff-only

echo "▶ 2/5  Installing dependencies (frozen lockfile)"
pnpm install --frozen-lockfile

echo "▶ 3/5  Database: generate client, apply migrations, re-apply RLS"
pnpm db:generate
pnpm db:deploy          # prisma migrate deploy — forward-only, applies pending migrations
pnpm db:rls             # idempotent re-apply of prisma/rls/*.sql

echo "▶ 4/5  Building api + web + worker"
pnpm build

echo "▶ 5/5  Restarting services (api → worker → web)"
if pm2 describe api > /dev/null 2>&1; then
  pm2 restart ecosystem.config.cjs --update-env
else
  pm2 start ecosystem.config.cjs
  pm2 save
fi

echo "✅ Deploy complete. Verify: curl -fsS http://localhost:4000/api/health/ready"
pm2 status
