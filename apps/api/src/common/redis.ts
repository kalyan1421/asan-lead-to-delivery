export const NOTIFICATIONS_QUEUE = 'notifications';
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
 * Parse REDIS_URL into a BullMQ connection-options object (not an IORedis
 * instance) so BullMQ manages its own bundled client.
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
