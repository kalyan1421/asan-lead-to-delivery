import { Injectable } from '@nestjs/common';
import { Notification } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../common/queue.service';

interface CreateNotification {
  userId: string;
  title: string;
  body?: string;
  link?: string;
  /** When true, also enqueue an email to the user's address. */
  email?: boolean;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  /** Create an in-app notification and optionally enqueue an email. */
  async create(input: CreateNotification): Promise<Notification> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        body: input.body,
        link: input.link,
      },
    });

    if (input.email) {
      const user = await this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true, active: true },
      });
      if (user?.active && user.email) {
        await this.queue.enqueueEmail({
          to: user.email,
          subject: input.title,
          text: [input.body, input.link].filter(Boolean).join('\n\n'),
        });
      }
    }

    return notification;
  }

  listForUser(userId: string, unreadOnly = false): Promise<Notification[]> {
    return this.prisma.notification.findMany({
      where: { userId, ...(unreadOnly ? { read: false } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, read: false } });
  }

  async markRead(userId: string, id: string): Promise<{ count: number }> {
    // Scoped by userId so a user can only mark their own notifications.
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true },
    });
  }

  async markAllRead(userId: string): Promise<{ count: number }> {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }
}
