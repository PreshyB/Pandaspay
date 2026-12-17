import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { refundAccountApi, type RefundAccountInfo } from '../api/users';
import { useAccount } from '../lib/account';

/** Where a refund would be sent if one is approved. Optional, but it makes a refund faster. */
export default function RefundAccountPage() {
  const { user, loading } = useAccount();
  const [acct, setAcct] = useState<RefundAccountInfo | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState('');
  const [name, setName] = useState('');
  const [num, setNum] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    refundAccountApi
      .get(user.id)
      .then(setAcct)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load your refund account.'));
  }, [user]);

  if (loading) return <p className="muted">Loading…</p>;
  if (!user) {
    return (
      <div className="card empty">
        <h1>Refund account</h1>
        <p>Sign in to add the account refunds should be sent to.</p>
        <Link className="btn" to="/sign-in">
          Sign in
        </Link>
      </div>
    );
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setAcct(await refundAccountApi.save(user!.id, { bankName: bank.trim(), accountName: name.trim(), accountNumber: num }));
      setEditing(false);
      setNum('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <p className="eyebrow">Your account</p>
        <h1>Refund account</h1>
        <p className="muted">If a refund is ever approved, this is where we'd send it. Use a bank account in your own name. It's optional, but it makes a refund faster.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {acct === undefined && !error && <p className="muted">Loading…</p>}

      {acct && !editing && (
        <section className="panel panel__body">
          <div className="bank">
            <span className="bank__mark" aria-hidden="true">{acct.bankName.charAt(0).toUpperCase()}</span>
            <div>
              <strong>{acct.accountName}</strong>
              <span>{acct.bankName} · {acct.accountNumberMasked}</span>
            </div>
          </div>
          <p className={`notice ${acct.nameVerified ? 'notice--protected' : 'notice--amber'}`}>
            {acct.nameVerified
              ? 'Account name confirmed with the bank.'
              : "Not confirmed with the bank yet. Bank name checks aren't switched on in this test version, so check the name above carefully."}
          </p>
          <button className="btn btn--outline" onClick={() => setEditing(true)}>
            Change account
          </button>
        </section>
      )}

      {acct === null && !editing && (
        <div className="panel panel__body empty">
          <p className="muted">You haven't added one yet.</p>
          <button className="btn" onClick={() => setEditing(true)}>
            Add refund account
          </button>
        </div>
      )}

      {editing && (
        <form className="panel panel__body" onSubmit={save}>
          <div className="field">
            <label htmlFor="ra-bank">Bank</label>
            <input id="ra-bank" value={bank} onChange={(e) => setBank(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="ra-name">Name on the account</label>
            <input id="ra-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="ra-num">Account number</label>
            <input id="ra-num" inputMode="numeric" maxLength={10} value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div className="row">
            <button className="btn" type="submit" disabled={busy || num.length !== 10}>
              {busy ? 'Saving…' : 'Save account'}
            </button>
            <button className="btn btn--outline" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
