import { authHeaders } from '../lib/session';

const BASE = `${import.meta.env.VITE_API_BASE_URL ?? ''}/api`;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(init?.headers ?? {}) } });
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const parsed = JSON.parse(text) as { message?: string | string[] };
      if (parsed.message) message = Array.isArray(parsed.message) ? parsed.message.join(', ') : parsed.message;
    } catch {
      /* keep the raw text */
    }
    throw new Error(message || `${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export interface Overview {
  currency: string;
  totals: { users: number; paidPayments: number; gmvMinor: string; heldMinor: string; refundedMinor: string; feesEarnedMinor: string };
  byStatus: Array<{ status: string; count: number; totalMinor: string }>;
  week: Array<{ day: string; count: number; totalMinor: string }>;
  queues: {
    openDisputes: number;
    awaitingSecondApprover: number;
    sellerApplications: number;
    payoutRequests: number;
    payoutRequestsMinor: string;
    failedWebhooks: number;
  };
  recentDisputes: Array<{ id: string; reason: string; status: string; createdAt: string }>;
}

export interface WebhookRow {
  id: string;
  providerName: string;
  providerEventRef: string;
  eventType: string;
  processed: boolean;
  attempts: number;
  lastError?: string | null;
  receivedAt: string;
  processedAt?: string | null;
}

export interface AuditRow {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
}

export interface SessionRow {
  id: string;
  userId: string;
  email: string | null;
  fullName: string | null;
  roles: string[];
  method: string;
  device: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

export const adminApi = {
  sessions: (adminsOnly: boolean) => call<SessionRow[]>(`/admin/sessions${adminsOnly ? '?admins=true' : ''}`),
  revokeSession: (id: string) => call<{ ok: boolean }>(`/admin/sessions/${id}/revoke`, { method: 'POST' }),
  signOutEverywhere: (userId: string) => call<{ ok: boolean; ended: number }>(`/admin/users/${userId}/revoke-sessions`, { method: 'POST' }),
  overview: () => call<Overview>('/admin/overview'),
  webhooks: (view: 'failed' | 'all') => call<WebhookRow[]>(`/admin/webhooks?view=${view}`),
  replayWebhook: (id: string) => call<WebhookRow>(`/admin/webhooks/${id}/replay`, { method: 'POST' }),
  audit: (filter: { action?: string; actorId?: string }) => {
    const q = new URLSearchParams();
    if (filter.action) q.set('action', filter.action);
    if (filter.actorId) q.set('actorId', filter.actorId);
    return call<AuditRow[]>(`/admin/audit${q.toString() ? `?${q}` : ''}`);
  },
};
