import { useCallback, useEffect, useState } from 'react';
import { adminApi, type WebhookRow } from '../api/admin';

/** Events from the payment partner. Failed ones are kept with their error and can be applied again. */
export default function AdminWebhooksPage() {
  const [view, setView] = useState<'failed' | 'all'>('failed');
  const [rows, setRows] = useState<WebhookRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    adminApi
      .webhooks(view)
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load events.'));
  }, [view]);
  useEffect(load, [load]);

  async function replay(id: string) {
    setBusy(id);
    setError(null);
    try {
      await adminApi.replayWebhook(id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That event could not be applied.');
      load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Webhook events</h1>
        <p className="muted" style={{ margin: 0 }}>
          Messages from the payment partner. If one could not be applied, fix the cause and apply it again here. An event that was already
          applied is never applied twice.
        </p>
      </div>
      <div className="row" style={{ margin: '0.75rem 0' }}>
        <button className={`btn btn--sm${view === 'failed' ? '' : ' btn--outline'}`} onClick={() => setView('failed')}>
          Failed
        </button>
        <button className={`btn btn--sm${view === 'all' ? '' : ' btn--outline'}`} onClick={() => setView('all')}>
          All events
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card empty">
          <h2>{view === 'failed' ? 'Nothing has failed' : 'No events yet'}</h2>
        </div>
      )}
      {rows?.map((r) => (
        <section key={r.id} className="panel" style={{ marginBottom: '0.8rem', padding: '1rem 1.2rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <strong>{r.eventType}</strong> <span className={`pill ${r.processed ? 'pill--ok' : 'pill--alert'}`}>{r.processed ? 'Applied' : 'Not applied'}</span>
              <p className="muted" style={{ margin: '0.25rem 0' }}>
                <span className="mono">{r.providerEventRef}</span> · received {new Date(r.receivedAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })} · tried {r.attempts} time{r.attempts === 1 ? '' : 's'}
              </p>
              {r.lastError && <p className="error" style={{ margin: 0 }}>{r.lastError}</p>}
            </div>
            {!r.processed && (
              <button className="btn btn--sm" disabled={busy === r.id} onClick={() => replay(r.id)}>
                {busy === r.id ? 'Applying…' : 'Apply again'}
              </button>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
