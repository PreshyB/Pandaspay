import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, type Overview } from '../api/admin';
import { formatMoney } from '../lib/money';
import { DISPUTE_LABEL } from './AdminDisputesPage';

const STATUS_LABEL: Record<string, string> = {
  PROTECTED: 'Protected',
  DISPUTED: 'Disputed',
  RELEASABLE: 'Ready to release',
  RELEASED: 'Paid to seller',
  REFUND_APPROVED: 'Refund approved',
  REFUNDED: 'Refunded',
  PARTIALLY_RESOLVED: 'Split',
  AWAITING_PAYMENT: 'Awaiting payment',
  PAYMENT_DECLINED: 'Declined',
};

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-NG', { weekday: 'short' });

/** Admin home: money held, what is waiting for a person, and a week of activity. */
export default function AdminOverviewPage() {
  const [o, setO] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .overview()
      .then(setO)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load the overview.'));
  }, []);

  const money = (v?: string) => formatMoney(v ?? '0', o?.currency ?? 'NGN');
  const peak = Math.max(1, ...(o?.week.map((d) => d.count) ?? [1]));

  const queues: Array<{ label: string; n: number; to: string; hint: string; warn?: boolean }> = o
    ? [
        { label: 'Open disputes', n: o.queues.openDisputes, to: '/admin/disputes', hint: 'Waiting for a decision' },
        { label: 'Refunds awaiting a second approver', n: o.queues.awaitingSecondApprover, to: '/admin/disputes', hint: 'Nothing is sent until approved', warn: o.queues.awaitingSecondApprover > 0 },
        { label: 'Seller applications', n: o.queues.sellerApplications, to: '/admin/sellers', hint: 'Review and approve' },
        { label: 'Payout requests', n: o.queues.payoutRequests, to: '/admin/payouts', hint: money(o.queues.payoutRequestsMinor) },
        { label: 'Webhooks that failed', n: o.queues.failedWebhooks, to: '/admin/webhooks', hint: 'Payment partner events not applied', warn: o.queues.failedWebhooks > 0 },
      ]
    : [];

  return (
    <div>
      <div className="page-head">
        <h1>Overview</h1>
        <p className="muted" style={{ margin: 0 }}>What PayTight is holding, what needs a person, and how the week is going.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {!o && !error && <p className="muted">Loading…</p>}
      {o && (
        <>
          <section className="kpis" aria-label="Key numbers">
            <div className="kpi kpi--lead">
              <span className="kpi__l">Held for buyers and sellers</span>
              <strong className="kpi__v">{money(o.totals.heldMinor)}</strong>
              <span className="kpi__s" style={{ color: 'rgba(255,255,255,0.8)' }}>With the payment partner</span>
            </div>
            <div className="kpi">
              <span className="kpi__l">Total paid in (GMV)</span>
              <strong className="kpi__v">{money(o.totals.gmvMinor)}</strong>
              <span className="kpi__s">{o.totals.paidPayments} payments</span>
            </div>
            <div className="kpi">
              <span className="kpi__l">Fees earned</span>
              <strong className="kpi__v">{money(o.totals.feesEarnedMinor)}</strong>
              <span className="kpi__s">On payments already paid out</span>
            </div>
            <div className="kpi">
              <span className="kpi__l">Refunded</span>
              <strong className="kpi__v">{money(o.totals.refundedMinor)}</strong>
              <span className="kpi__s">{o.totals.users} accounts</span>
            </div>
          </section>

          <div className="sd__cols">
            <section className="panel" aria-labelledby="q-h">
              <div className="panel__head">
                <h2 id="q-h">Needs a person</h2>
              </div>
              <ul className="queue">
                {queues.map((q) => (
                  <li key={q.label} className="queue__row">
                    <span className={`dot dot--${q.warn ? 'alert' : q.n > 0 ? 'amber' : 'ok'}`} aria-hidden="true" />
                    <div className="queue__main">
                      <strong>
                        {q.n} · {q.label}
                      </strong>
                      <span className="muted">{q.hint}</span>
                    </div>
                    <Link className="btn btn--sm btn--outline" to={q.to}>
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel" aria-labelledby="w-h">
              <div className="panel__head">
                <h2 id="w-h">Paid orders this week</h2>
                <span className="count">{o.week.reduce((n, d) => n + d.count, 0)}</span>
              </div>
              <div className="bars" role="img" aria-label={`Paid orders per day: ${o.week.map((d) => `${dayLabel(d.day)} ${d.count}`).join(', ')}`}>
                {o.week.map((d) => (
                  <div key={d.day} className="bars__col">
                    <span className="bars__n">{d.count || ''}</span>
                    <span className="bars__bar" style={{ height: `${(d.count / peak) * 100}%` }} />
                    <span className="bars__l">{dayLabel(d.day)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="sd__cols">
            <section className="panel" aria-labelledby="s-h">
              <div className="panel__head">
                <h2 id="s-h">Payments by status</h2>
              </div>
              <ul className="queue">
                {o.byStatus.length === 0 && <li className="muted panel__pad">No payments yet.</li>}
                {o.byStatus.map((s) => (
                  <li key={s.status} className="queue__row">
                    <div className="queue__main">
                      <strong>{STATUS_LABEL[s.status] ?? s.status}</strong>
                      <span className="muted">{s.count} payment{s.count === 1 ? '' : 's'}</span>
                    </div>
                    <strong>{money(s.totalMinor)}</strong>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel" aria-labelledby="d-h">
              <div className="panel__head">
                <h2 id="d-h">Latest disputes</h2>
                <Link className="link" to="/admin/disputes">View all</Link>
              </div>
              <ul className="queue">
                {o.recentDisputes.length === 0 && <li className="muted panel__pad">No disputes.</li>}
                {o.recentDisputes.map((d) => (
                  <li key={d.id} className="queue__row">
                    <div className="queue__main">
                      <strong>{d.reason}</strong>
                      <span className="muted">{DISPUTE_LABEL[d.status as keyof typeof DISPUTE_LABEL] ?? d.status}</span>
                    </div>
                    <Link className="btn btn--sm btn--outline" to={`/admin/disputes/${d.id}`}>
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
