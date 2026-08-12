/**
 * Timezone helpers. The business runs on IST, so a "day" in any report means a
 * day in `TZ` (default Asia/Kolkata) — not a UTC day. Getting this wrong shifts
 * work logged before ~05:30 IST onto the previous day's report.
 */

export function appTimeZone(): string {
  return process.env.TZ ?? 'Asia/Kolkata';
}

/**
 * How far `tz` is ahead of UTC at the given instant, in milliseconds.
 * Derived from Intl rather than hardcoded so a non-IST TZ still behaves.
 */
function offsetMsAt(instant: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const at = Object.fromEntries(parts.map((p) => [p.type, p.value])) as Record<string, string>;
  const asIfUtc = Date.UTC(
    Number(at.year),
    Number(at.month) - 1,
    Number(at.day),
    Number(at.hour) % 24, // some locales render midnight as "24"
    Number(at.minute),
    Number(at.second),
  );
  return asIfUtc - instant.getTime();
}

/**
 * The instant at which `YYYY-MM-DD` begins in the app's timezone.
 * Always evaluated on a millisecond-zero instant — formatToParts has no
 * millisecond field, so offsets measured at other instants lose precision.
 */
export function startOfDayInTz(date: string, tz = appTimeZone()): Date {
  const naive = new Date(`${date}T00:00:00.000Z`);
  return new Date(naive.getTime() - offsetMsAt(naive, tz));
}

/**
 * The last instant of `YYYY-MM-DD` in the app's timezone (inclusive).
 * Derived as "the millisecond before the next day starts" so the two ends of a
 * range can never overlap or leave a gap.
 */
export function endOfDayInTz(date: string, tz = appTimeZone()): Date {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return new Date(startOfDayInTz(next.toISOString().slice(0, 10), tz).getTime() - 1);
}
