import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  EMAIL_JOB,
  EmailJobData,
  NOTIFICATIONS_QUEUE,
  redisConnection,
} from './redis';

/**
 * Producer side. The API enqueues email jobs; the worker service consumes them.
 * Fails soft: if Redis is unavailable, enqueue errors are logged, not thrown,
 * so an in-app notification still succeeds even when email delivery is down.
 */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly notifications = new Queue(NOTIFICATIONS_QUEUE, {
    connection: redisConnection(),
  });

  async enqueueEmail(data: EmailJobData): Promise<void> {
    try {
      await this.notifications.add(EMAIL_JOB, data, {
        removeOnComplete: 100,
        removeOnFail: 500,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      });
    } catch (err) {
      this.logger.warn(`Failed to enqueue email to ${data.to}: ${String(err)}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.notifications.close();
  }
}
