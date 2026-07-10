/**
 * PM2 process definitions for the Asan Lead-to-Delivery stack.
 *
 * Two long-running Node processes on one droplet:
 *   api    — NestJS REST on :4000 (localhost only; reached via the web proxy)
 *   web    — Next.js on 127.0.0.1:1212 (Caddy terminates TLS and proxies to it)
 *
 * Reminders run in-database via pg_cron (see prisma/rls) — no separate worker.
 *
 * Each app loads its OWN env file from its cwd (apps/api/.env, apps/web/.env.local)
 * — PM2 does not inject env, so keep those files populated on the host.
 *
 * Usage (from repo root, after `pnpm build`):
 *   pm2 start ecosystem.config.cjs
 *   pm2 save && pm2 startup      # survive reboots
 *   pm2 restart ecosystem.config.cjs   # after a deploy
 *   pm2 logs                     # tail all three
 */
module.exports = {
  apps: [
    {
      name: 'api',
      cwd: './apps/api',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '400M',
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'web',
      cwd: './apps/web',
      script: 'node_modules/next/dist/bin/next',
      // Bind to loopback only — public traffic arrives through Caddy, never direct.
      args: 'start -p 1212 -H 127.0.0.1',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '500M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
