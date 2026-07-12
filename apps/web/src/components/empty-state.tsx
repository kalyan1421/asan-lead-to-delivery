import type { ReactNode } from 'react';

/**
 * One consistent way to say "there's nothing here (yet)". Renders calm,
 * centered guidance with an optional call-to-action, so every empty screen
 * reads in the same voice and points the user at their first step.
 *
 * Use `variant="inline"` for the compact placeholder that sits inside a board
 * or calendar column; the default `variant="block"` is for screen- and
 * panel-level emptiness.
 */
export function EmptyState({
  message,
  hint,
  action,
  variant = 'block',
}: {
  message: string;
  hint?: string;
  action?: ReactNode;
  variant?: 'block' | 'inline';
}) {
  if (variant === 'inline') {
    return (
      <p className="rounded-lg border border-dashed border-line p-3 text-center text-xs text-ink-faint">
        {message}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <p className="text-sm font-medium text-ink-soft">{message}</p>
      {hint && <p className="max-w-xs text-xs text-ink-faint">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
