'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ROLE_LABEL, type NavItem, type UserRole } from '@/lib/roles';
import { SignOutButton } from './sign-out-button';
import { NotificationBell } from './notification-bell';

export function AppShell({
  nav,
  me,
  children,
}: {
  nav: NavItem[];
  me: { fullName: string; role: UserRole };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      {open && (
        <div
          className="fixed inset-0 z-40 bg-ink/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-line bg-surface transition-transform duration-200 md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="font-display text-base font-semibold tracking-tight text-ink">
              Asan Innovators
            </p>
            <p className="text-xs text-ink-soft">Lead-to-Delivery</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-surface-sunken md:hidden"
            aria-label="Close menu"
          >
            <CloseIcon />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-4">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-rust-light/40 hover:text-rust-dark"
            >
              <span>{item.label}</span>
              {item.phase > 0 && (
                <span className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
                  P{item.phase}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-4">
          <p className="text-sm font-medium text-ink">{me.fullName}</p>
          <p className="mb-2 text-xs text-ink-soft">{ROLE_LABEL[me.role]}</p>
          <SignOutButton />
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 md:px-6">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-ink-soft hover:bg-surface-sunken md:hidden"
            aria-label="Open menu"
          >
            <MenuIcon />
          </button>
          <div className="flex-1" />
          <NotificationBell />
        </header>
        <main className="flex-1 overflow-auto bg-paper">{children}</main>
      </div>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
