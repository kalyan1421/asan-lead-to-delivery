'use client';

import { createClient } from './supabase/client';

// Static export has no server, so the browser calls the API's origin directly
// (no same-origin /api/* rewrite proxy). The API must allow this origin via CORS_ORIGINS.
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/**
 * An error the API actually answered with. Carries the status so callers can
 * tell "the server said no" from "the server never answered" — a distinction
 * that matters while the free-tier API is cold-starting.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Nudges the API awake without waiting for it, and without caring if it fails.
 *
 * The free Render instance spins down after 15 minutes idle and takes ~30-60s
 * to boot. Firing this the moment someone lands on the login page means the
 * container is usually already up by the time they finish typing a password,
 * so the cold start overlaps with something they were doing anyway instead of
 * being a wait they sit through afterwards.
 */
export function warmApi(): void {
  void fetch(`${API_BASE}/api/health`, { cache: 'no-store' }).catch(() => {
    /* the point is the request, not the answer */
  });
}

/** Browser fetch to the NestJS API, attaching the Supabase access token. */
export async function apiClient<T>(path: string, init?: RequestInit): Promise<T> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    // fetch only rejects when the request never got an answer. "Failed to
    // fetch" is meaningless to a user; on the free tier this is nearly always
    // the API still waking up. Stays a plain Error (no status) so callers can
    // tell it apart from a real rejection.
    throw new Error("Couldn't reach the server — it may still be starting up.");
  }

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.message ?? message;
    } catch {
      /* ignore */
    }
    throw new ApiError(
      Array.isArray(message) ? message.join(', ') : message,
      res.status,
    );
  }
  if (res.status === 204) return undefined as T;
  // Nest sends an empty body (not the literal `null`) for handlers that
  // legitimately return null — e.g. "no engagement started for this deal yet".
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** POST a FormData body (e.g. file upload) — no Content-Type override, so the
 * browser sets the multipart boundary itself. */
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch(`${API_BASE}/api${path}`, {
    method: 'POST',
    headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
    body: formData,
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.message ?? message;
    } catch {
      /* ignore */
    }
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }
  return res.json();
}

/** Fetch a file from the API (with auth) and trigger a browser download. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : {},
  });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
