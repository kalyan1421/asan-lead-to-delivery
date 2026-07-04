export const REMINDERS_QUEUE = 'reminders';
export const NOTIFICATIONS_QUEUE = 'notifications';

export const DAILY_SCAN_JOB = 'daily-scan';
export const EMAIL_JOB = 'email';

export interface EmailJobData {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

export interface RedisConnection {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
}

/**
 * Parse REDIS_URL into a BullMQ connection-options object. We pass options
 * (not an IORedis instance) so BullMQ creates its own bundled ioredis client
 * and sets `maxRetriesPerRequest: null` itself.
 */
export function redisConnection(): RedisConnection {
  const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
  const conn: RedisConnection = {
    host: url.hostname,
    port: Number(url.port || 6379),
  };
  if (url.username) conn.username = decodeURIComponent(url.username);
  if (url.password) conn.password = decodeURIComponent(url.password);
  const db = url.pathname.replace('/', '');
  if (db) conn.db = Number(db);
  if (url.protocol === 'rediss:') conn.tls = {};
  return conn;
}
