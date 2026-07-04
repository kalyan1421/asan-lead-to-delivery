/**
 * Asan Lead-to-Delivery — Worker service.
 *
 * Two responsibilities (TDD §2, §6.3):
 *  1. reminders queue — a daily repeatable cron that runs the reminder scan.
 *  2. notifications queue — sends emails enqueued by the API (and the scan).
 */
import 'dotenv/config';
import { Job, Queue, Worker } from 'bullmq';
import {
  DAILY_SCAN_JOB,
  EMAIL_JOB,
  EmailJobData,
  NOTIFICATIONS_QUEUE,
  REMINDERS_QUEUE,
  redisConnection,
} from './queues';
import { runReminderScan } from './reminder-engine';
import { sendEmail } from './email';
import { prisma } from './prisma';

async function bootstrap(): Promise<void> {
  const connection = redisConnection();

  // ── reminders: schedule the daily scan and process it ──────────────────
  const remindersQueue = new Queue(REMINDERS_QUEUE, { connection });
  await remindersQueue.add(
    DAILY_SCAN_JOB,
    {},
    {
      repeat: { pattern: process.env.REMINDER_CRON ?? '0 8 * * *' },
      jobId: 'daily-reminder-scan',
    },
  );

  const remindersWorker = new Worker(
    REMINDERS_QUEUE,
    async (job: Job) => {
      if (job.name === DAILY_SCAN_JOB) return runReminderScan();
      return { skipped: job.name };
    },
    { connection },
  );

  // ── notifications: send emails ─────────────────────────────────────────
  const emailWorker = new Worker<EmailJobData>(
    NOTIFICATIONS_QUEUE,
    async (job: Job<EmailJobData>) => {
      if (job.name === EMAIL_JOB) {
        await sendEmail(job.data);
        return { sent: job.data.to };
      }
      return { skipped: job.name };
    },
    { connection },
  );

  for (const [name, w] of [
    ['reminders', remindersWorker],
    ['notifications', emailWorker],
  ] as const) {
    w.on('ready', () => console.log(`[worker] ${name} ready`));
    w.on('failed', (job, err) =>
      console.error(`[worker] ${name} job ${job?.id} failed:`, err.message),
    );
  }

  console.log('[worker] online');

  const shutdown = async (): Promise<void> => {
    console.log('[worker] shutting down…');
    await remindersWorker.close();
    await emailWorker.close();
    await remindersQueue.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[worker] failed to start:', err);
  process.exit(1);
});
