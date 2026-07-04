/**
 * PM2 process definitions for the Asan Lead-to-Delivery stack.
 *
 * Three long-running Node processes on one droplet:
 *   api    — NestJS REST on :4000 (localhost only; reached via the web proxy)
 *   web    — Next.js on 127.0.0.1:3000 (Caddy terminates TLS and proxies to it)
 *   worker — BullMQ processors + the daily 08:00 IST reminder cron (no port)
 *
 * Each app loads its OWN env file from its cwd (apps/api/.env, apps/web/.env.local,
 * apps/worker/.env) — PM2 does not inject env, so keep those files populated on the host.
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
      name: 'worker',
      cwd: './apps/worker',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      // TZ drives the reminder cron's "today"; keep it aligned with the DB/region.
      env: { NODE_ENV: 'production', TZ: 'Asia/Kolkata' },
    },
    {
      name: 'web',
      cwd: './apps/web',
      script: 'node_modules/next/dist/bin/next',
      // Bind to loopback only — public traffic arrives through Caddy, never direct.
      args: 'start -p 3000 -H 127.0.0.1',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '500M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
