'use client';

import { useEffect, type ReactNode } from 'react';

/**
 * Shared modal shell: closes on Escape and backdrop click, and is announced to
 * assistive tech (role="dialog" + aria-modal). Pass the panel classes via
 * `className`; children are the panel contents.
 */
export function Modal({
  onClose,
  children,
  className = 'w-full max-w-lg rounded-xl bg-surface p-6 shadow-xl',
}: {
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4 py-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className={className} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
