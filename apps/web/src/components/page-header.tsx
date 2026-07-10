import type { ReactNode } from 'react';

/**
 * The one true screen header: a display-serif title, an optional subtitle or
 * record count beneath it, and optional actions pinned to the right. Every
 * top-level screen uses this so titles, subtitle spacing, and action alignment
 * sit on the same baseline everywhere.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  className = '',
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-6 flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle != null && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
