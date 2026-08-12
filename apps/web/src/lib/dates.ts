/**
 * Date helpers for `<input type="date">` values and range presets.
 *
 * These deliberately read the local calendar fields rather than going through
 * toISOString(): in IST that would shift the day backwards for anything before
 * 05:30, so "tomorrow" would sometimes render as today.
 */

/** Local YYYY-MM-DD for a Date. */
export function ymd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local YYYY-MM-DD for `offsetDays` from now (negative for the past). */
export function dateInput(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return ymd(d);
}
