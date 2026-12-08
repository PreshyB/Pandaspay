import { useCallback, useEffect, useState } from 'react';
import { adminApi, type SessionRow } from '../api/admin';

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

/** Everyone signed in right now. Ending a session signs that device out immediately. */
export default function AdminSessionsPage() {
  const [adminsOnly, setAdminsOnly] = useState(true);
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    adminApi
      .sessions(adminsOnly)
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load sign-ins.'));
  }, [adminsOnly]);
  useEffect(load, [load]);

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That could not be done.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Active sign-ins</h1>
        <p className="muted" style={{ margin: 0 }}>
          Who is signed in right now and on what device. If an account may be compromised, end its sessions: the device is signed out at once.
          Admin sign-ins last 12 hours.
        </p>
      </div>
      <div className="row" style={{ margin: '0.75rem 0' }}>
        <button className={`btn btn--sm${adminsOnly ? '' : ' btn--outline'}`} onClick={() => setAdminsOnly(true)}>
          Admins
        </button>
        <button className={`btn btn--sm${adminsOnly ? ' btn--outline' : ''}`} onClick={() => setAdminsOnly(false)}>
          Everyone
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card empty">
          <h2>No active sign-ins</h2>
        </div>
      )}
      {rows?.map((r) => (
        <section key={r.id} className="panel" style={{ marginBottom: '0.7rem', padding: '0.9rem 1.2rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <strong>{r.fullName ?? 'Unknown'}</strong> <span className="muted">{r.email}</span>{' '}
              {r.roles.includes('ADMIN') && <span className="pill pill--amber">Admin</span>}
              <p className="muted" style={{ margin: '0.25rem 0' }}>
                {r.method === 'PASSWORD' ? 'Password' : 'Emailed code'} · signed in {when(r.createdAt)} · last active {when(r.lastSeenAt)} · expires {when(r.expiresAt)}
              </p>
              {r.device && <p className="mono muted" style={{ margin: 0, fontSize: '0.75rem', wordBreak: 'break-word' }}>{r.device}</p>}
            </div>
            <div className="row">
              <button className="btn btn--sm btn--outline" disabled={busy === r.id} onClick={() => run(r.id, () => adminApi.revokeSession(r.id))}>
                End this sign-in
              </button>
              <button className="btn btn--sm btn--danger" disabled={busy === r.userId} onClick={() => run(r.userId, () => adminApi.signOutEverywhere(r.userId))}>
                Sign out everywhere
              </button>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
