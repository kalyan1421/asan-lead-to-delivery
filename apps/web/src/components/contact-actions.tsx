'use client';

/** Strips everything but digits — what tel:/wa.me/sms: links need. */
function digitsOnly(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

/**
 * One-tap outreach: Call / WhatsApp / Message(SMS) / Email. Each link stops
 * propagation so it can sit inside a clickable table row without triggering
 * the row's own navigation.
 */
export function ContactActions({
  phone,
  email,
  className = '',
}: {
  phone?: string | null;
  email?: string | null;
  className?: string;
}) {
  if (!phone && !email) return <span className="text-ink-faint">—</span>;

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      {phone && (
        <>
          <a
            href={`tel:${phone}`}
            onClick={(e) => e.stopPropagation()}
            title={`Call ${phone}`}
            className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
          >
            <PhoneIcon />
          </a>
          <a
            href={`https://wa.me/${digitsOnly(phone)}`}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={`WhatsApp ${phone}`}
            className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-moss/40 hover:text-moss"
          >
            <WhatsAppIcon />
          </a>
          <a
            href={`sms:${phone}`}
            onClick={(e) => e.stopPropagation()}
            title={`Message ${phone}`}
            className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
          >
            <MessageIcon />
          </a>
        </>
      )}
      {email && (
        <a
          href={`mailto:${email}`}
          onClick={(e) => e.stopPropagation()}
          title={email}
          className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
        >
          <MailIcon />
        </a>
      )}
    </div>
  );
}

function PhoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91C21.96 6.45 17.5 2 12.04 2zm5.8 14.16c-.24.68-1.4 1.3-1.93 1.36-.5.06-1.03.13-3.5-.73-2.94-1.03-4.83-3.98-4.98-4.17-.15-.2-1.2-1.6-1.2-3.04 0-1.45.76-2.16 1.03-2.46.27-.3.6-.37.8-.37.2 0 .4 0 .58.01.19.01.44-.07.68.53.25.6.86 2.07.94 2.22.08.15.13.32.02.52-.1.2-.15.32-.3.5-.15.18-.31.4-.44.53-.15.15-.3.31-.13.6.16.3.72 1.2 1.56 1.94 1.07.95 1.97 1.25 2.27 1.39.3.15.47.13.65-.07.18-.2.76-.87.97-1.17.2-.3.4-.25.68-.15.27.1 1.75.83 2.05.98.3.15.5.23.57.35.08.13.08.7-.16 1.38z" />
    </svg>
  );
}
