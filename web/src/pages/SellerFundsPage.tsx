import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { payoutsApi, type FundsSummary, type PayoutAccountInfo, type PayoutRequestRow } from '../api/users';
import { useDevIdentity } from '../lib/useDevIdentity';
import { formatMoney } from '../lib/money';

const BUCKET: Record<string, string> = {
  PENDING_SETTLEMENT: 'Pending settlement',
  ON_HOLD: 'On hold (dispute)',
  ELIGIBLE: 'Eligible for payout',
  PAYOUT_REQUESTED: 'Payout requested',
  PAID_OUT: 'Paid out',
  REFUNDED: 'Refunded to buyer',
};

export default function SellerFundsPage() {
  const { user: seller, loading } = useDevIdentity('seller');
  const [sum, setSum] = useState<FundsSummary | null>(null);
  const [acct, setAcct] = useState<PayoutAccountInfo | null | undefined>(undefined);
  const [reqs, setReqs] = useState<PayoutRequestRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState('');
  const [name, setName] = useState('');
  const [num, setNum] = useState('');

  const load = useCallback(() => {
    if (!seller) return;
    Promise.all([payoutsApi.summary(seller.id), payoutsApi.account(seller.id), payoutsApi.mine(seller.id)])
      .then(([s, a, r]) => {
        setSum(s);
        setAcct(a);
        setReqs(r);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load this page.'));
  }, [seller]);

  useEffect(load, [load]);

  if (loading) return <p className="muted">Loading…</p>;
  if (!seller) {
    return (
      <div className="card empty">
        <h1>Sales and payouts</h1>
        <p>Seller tools switch on once your seller application is approved.</p>
        <Link className="btn" to="/start-selling">
          Start selling
        </Link>
      </div>
    );
  }

  async function saveAccount(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setAcct(await payoutsApi.saveAccount(seller!.id, { bankName: bank, accountName: name, accountNumber: num }));
      setEditing(false);
      setNum('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the account.');
    } finally {
      setBusy(false);
    }
  }

  async function requestPayout() {
    setBusy(true);
    setError(null);
    try {
      await payoutsApi.request(seller!.id);
      setConfirming(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request a payout.');
    } finally {
      setBusy(false);
    }
  }

  const cur = sum?.currency ?? 'NGN';
  const money = (v: string) => formatMoney(v, cur);
  const eligible = sum ? BigInt(sum.eligibleMinor) > BigInt(0) : false;
  const tiles: Array<[string, string, string]> = sum
    ? [
        ['Pending settlement', sum.pendingSettlementMinor, 'Paid by buyers, not yet eligible. Released after delivery is confirmed or the protection window passes.'],
        ['Eligible for payout', sum.eligibleMinor, 'Ready for you to request.'],
        ['Payout requested', sum.payoutRequestedMinor, 'Waiting for PayTight to approve.'],
        ['Paid out', sum.paidOutMinor, 'Sent to your bank account.'],
        ['On hold', sum.onHoldMinor, 'A buyer opened a dispute on these.'],
      ]
    : [];

  const payoutStatus = (r: PayoutRequestRow) => (r.status === 'REQUESTED' ? ['Waiting for approval', 'amber'] : r.status === 'APPROVED' ? ['Approved and sent', 'ok'] : ['Not approved', 'alert']);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Sales and payouts</h1>
          <p className="muted">This is a view of your sales, not a wallet. Payments are held by PayTight's licensed payment partner until they're released.</p>
        </div>
      </div>
      {error && <p className="notice notice--alert">{error}</p>}
      {!sum && !error && <p className="muted">Loading…</p>}

      {sum && (
        <>
          <div className="fundhero">
            <div className="fundhero__main">
              <p>Ready to withdraw</p>
              <p className="fundhero__v">{money(sum.eligibleMinor)}</p>
              <p>{eligible ? 'Released to you and ready to request.' : 'Nothing to request yet. Money appears here once a buyer confirms delivery or the protection window ends.'}</p>
              {!confirming && (
                <button className="btn btn--on-dark btn--lg" disabled={busy || !acct || !eligible} onClick={() => setConfirming(true)}>
                  {eligible ? 'Request payout' : 'Nothing to request'}
                </button>
              )}
              {!acct && eligible && <p style={{ marginTop: '0.75rem' }}>Add your bank account below first.</p>}
            </div>
            <div className="fundhero__side">
              <h2>Where your money is</h2>
              <ul className="kv">
                {tiles.filter(([t]) => t !== 'Eligible for payout').map(([t, v]) => (
                  <li key={t}>
                    <span>{t}</span>
                    <strong>{money(v)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {confirming && (
            <div className="notice notice--amber" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
              <strong>Confirm:</strong> request {money(sum.eligibleMinor)} to {acct?.accountName}, {acct?.bankName} {acct?.accountNumberMasked}. PayTight reviews every payout request before money moves.
              <div className="row" style={{ marginTop: '0.75rem' }}>
                <button className="btn" disabled={busy} onClick={requestPayout}>
                  {busy ? 'Requesting…' : 'Confirm request'}
                </button>
                <button className="btn btn--outline" disabled={busy} onClick={() => setConfirming(false)}>
                  Go back
                </button>
              </div>
            </div>
          )}

          <p className="gs__fine" style={{ marginTop: 0, marginBottom: '1.25rem' }}>Amounts are what you receive after PayTight's 1% seller fee. The buyer's 1% protection fee is paid on top and is not taken from you.</p>

          <div className="fundcols">
            <div>
              <section className="panel">
                <div className="panel__head">
                  <h2>Payout account</h2>
                  {acct && !editing && (
                    <button type="button" className="linkbtn" onClick={() => setEditing(true)}>
                      Change
                    </button>
                  )}
                </div>
                <div className="panel__body">
                  {acct && !editing ? (
                    <div className="bank">
                      <span className="bank__mark" aria-hidden="true">{acct.bankName.charAt(0).toUpperCase()}</span>
                      <div>
                        <strong>{acct.accountName}</strong>
                        <span>{acct.bankName} · {acct.accountNumberMasked}</span>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={saveAccount}>
                      <p className="muted">Where should released money go? Use a bank account in your own name.</p>
                      <div className="field">
                        <label htmlFor="pa-bank">Bank</label>
                        <input id="pa-bank" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="e.g. GTBank" required />
                      </div>
                      <div className="field">
                        <label htmlFor="pa-name">Name on the account</label>
                        <input id="pa-name" value={name} onChange={(e) => setName(e.target.value)} required />
                      </div>
                      <div className="field">
                        <label htmlFor="pa-num">Account number</label>
                        <input id="pa-num" inputMode="numeric" maxLength={10} value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} placeholder="10 digits" required />
                      </div>
                      <div className="row">
                        <button className="btn" type="submit" disabled={busy || num.length !== 10}>
                          Save account
                        </button>
                        {editing && (
                          <button className="btn btn--outline" type="button" onClick={() => setEditing(false)}>
                            Cancel
                          </button>
                        )}
                      </div>
                      <p className="gs__fine">Test version: the account name isn't checked with the bank yet.</p>
                    </form>
                  )}
                  <p className="muted" style={{ marginTop: '1rem' }}>
                    Payout limits: <strong>to be confirmed.</strong> Any daily limit will be shown here before you ask, not after.
                  </p>
                </div>
              </section>

              {reqs.length > 0 && (
                <section className="panel">
                  <div className="panel__head">
                    <h2>Payout requests</h2>
                    <span className="count">{reqs.length}</span>
                  </div>
                  <ul className="queue">
                    {reqs.map((r) => {
                      const [label, tone] = payoutStatus(r);
                      return (
                        <li key={r.id} className="queue__row">
                          <div className="queue__main">
                            <strong>{money(r.amountMinor)}</strong>
                            <span className="muted">
                              {new Date(r.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
                              {r.reviewNote && <> · {r.reviewNote}</>}
                              {r.skippedPaymentIds && r.skippedPaymentIds.length > 0 && <> · {r.skippedPaymentIds.length} left out (on hold)</>}
                            </span>
                          </div>
                          <span className={`pill pill--${tone}`}>{label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </div>

            <section className="panel">
              <div className="panel__head">
                <h2>Sales</h2>
                <span className="count">{sum.items.length}</span>
              </div>
              {sum.items.length === 0 ? (
                <p className="muted panel__pad">Paid orders will appear here.</p>
              ) : (
                <div className="dtable-wrap">
                  <table className="dtable">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Status</th>
                        <th className="num">You receive</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sum.items.map((i) => (
                        <tr key={i.paymentId}>
                          <td data-label="Order">
                            <Link className="dtable__id" to={`/orders/${i.orderId}`}>#{i.orderId.slice(0, 8)}</Link>
                            <span className="dtable__sub">{new Date(i.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </td>
                          <td data-label="Status">{BUCKET[i.bucket] ?? i.bucket}</td>
                          <td data-label="You receive" className="num">
                            <strong>{money(i.amountMinor)}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
