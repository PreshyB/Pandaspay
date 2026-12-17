import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, type AuditRow } from '../api/admin';

const NICE: Record<string, string> = {
  REFUND_PROPOSED: 'Refund proposed (needs a second admin)',
  REFUND_SECOND_APPROVED: 'Refund approved by a second admin',
  REFUND_PROPOSAL_REJECTED: 'Refund proposal turned down',
  DISPUTE_RESOLVED_SELLER: 'Dispute decided for the seller',
  DISPUTE_RESOLVED_BUYER: 'Dispute decided for the buyer (refund)',
  DISPUTE_RESOLVED_SPLIT: 'Dispute split',
  PAYOUT_APPROVED: 'Payout approved',
  PAYOUT_REJECTED: 'Payout rejected',
  PAYOUT_REQUESTED: 'Payout requested',
  SELLER_APPROVED: 'Seller approved',
  PAYOUT_ACCOUNT_CHANGED: 'Payout account changed',
  REFUND_ACCOUNT_CHANGED: 'Refund account changed',
};

/** The record of sensitive actions. It only ever grows; nothing here can be edited. */
export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');

  const load = useCallback(() => {
    setRows(null);
    setError(null);
    adminApi
      .audit({ action: action.trim() || undefined, actorId: actorId.trim() || undefined })
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load the log.'));
  }, [action, actorId]);
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(e: FormEvent) {
    e.preventDefault();
    load();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Audit log</h1>
        <p className="muted" style={{ margin: 0 }}>Who did what, newest first. Money decisions, account changes and approvals are all recorded.</p>
      </div>
      <form className="row" onSubmit={submit} style={{ margin: '0.75rem 0', gap: '0.5rem', flexWrap: 'wrap' }}>
        <input aria-label="Action" placeholder="Action, e.g. PAYOUT_APPROVED" value={action} onChange={(e) => setAction(e.target.value)} />
        <input aria-label="Person" placeholder="Person id" value={actorId} onChange={(e) => setActorId(e.target.value)} />
        <button className="btn btn--sm">Filter</button>
      </form>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card empty">
          <h2>Nothing recorded for that filter</h2>
        </div>
      )}
      {rows?.map((r) => (
        <section key={r.id} className="panel" style={{ marginBottom: '0.6rem', padding: '0.85rem 1.1rem' }}>
          <strong>{NICE[r.action] ?? r.action}</strong>
          <p className="muted" style={{ margin: '0.2rem 0' }}>
            {new Date(r.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })} · by <span className="mono">{r.actorId.slice(0, 12)}</span> · {r.targetType}{' '}
            <span className="mono">{r.targetId.slice(0, 8)}</span>
          </p>
          {r.details && Object.keys(r.details).length > 0 && <p className="mono muted" style={{ margin: 0, fontSize: '0.78rem', wordBreak: 'break-word' }}>{JSON.stringify(r.details)}</p>}
        </section>
      ))}
    </div>
  );
}
