import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

export interface EmailPayload {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

/**
 * Sends transactional email directly via Resend.
 *
 * This replaces the old BullMQ producer/worker split: on the free-tier stack
 * there is no Redis and no background worker, so the API sends synchronously.
 * Fails soft — a delivery error is logged, never thrown, so an in-app
 * notification still succeeds even when email is down.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly from =
    process.env.EMAIL_FROM ?? 'Asan Innovators <noreply@asaninnovators.com>';
  private readonly resend = process.env.RESEND_API_KEY
    ? new Resend(process.env.RESEND_API_KEY)
    : null;

  async send(payload: EmailPayload): Promise<void> {
    if (!this.resend) {
      this.logger.log(`[dev] → ${payload.to} :: ${payload.subject}`);
      return;
    }
    try {
      await this.resend.emails.send({
        from: this.from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html ?? `<p>${payload.text ?? ''}</p>`,
        text: payload.text ?? '',
      });
    } catch (err) {
      this.logger.warn(`Failed to send email to ${payload.to}: ${String(err)}`);
    }
  }
}
