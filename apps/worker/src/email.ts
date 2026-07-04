import { Resend } from 'resend';

export interface EmailPayload {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM ?? 'Asan Innovators <noreply@asaninnovators.com>';
const resend = apiKey ? new Resend(apiKey) : null;

/** Sends via Resend when configured; otherwise logs (dev mode). Never throws. */
export async function sendEmail(payload: EmailPayload): Promise<void> {
  if (!resend) {
    console.log(`[email:dev] → ${payload.to} :: ${payload.subject}`);
    return;
  }
  try {
    await resend.emails.send({
      from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html ?? `<p>${payload.text ?? ''}</p>`,
      text: payload.text ?? '',
    });
  } catch (err) {
    console.error(`[email] failed to send to ${payload.to}:`, err);
    throw err; // let BullMQ retry
  }
}
