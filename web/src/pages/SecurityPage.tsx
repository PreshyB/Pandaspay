import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { changePassword, endMySession, listMySessions, type MySession } from '../api/users';
import { useAccount } from '../lib/account';

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

/** Your sign-ins and password. */
export default function SecurityPage() {
  const { user, loading } = useAccount();
  const [sessions, setSessions] = useState<MySession[] | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listMySessions()
      .then(setSessions)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load your sign-ins.'));
  }, []);
  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (loading) return <p className="muted">Loading…</p>;
  if (!user) {
    return (
      <div className="card empty">
        <h1>Sign in to see this</h1>
        <Link className="btn" to="/sign-in">
          Sign in
        </Link>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setMsg('Password changed. Your other devices have been signed out.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not change your password.');
    } finally {
      setBusy(false);
    }
  }

  async function end(id: string) {
    setError(null);
    try {
      await endMySession(id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not end that sign-in.');
    }
  }

  return (
    <div className="gs">
      <div className="gs__intro">
        <p className="eyebrow">Account</p>
        <h1>Security</h1>
        <p className="gs__lede">Where you are signed in, and your password.</p>
      </div>
      <div className="gs__form">
        <h2>Your password</h2>
        {user.hasPassword ? (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="cur">Current password</label>
              <input id="cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="new">New password</label>
              <input id="new" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
              <p className="field__hint">At least 8 characters. Changing it signs out your other devices.</p>
            </div>
            {error && <p className="error">{error}</p>}
            {msg && <p className="notice">{msg}</p>}
            <button className="btn" disabled={busy || !current || next.length < 8}>
              {busy ? 'Saving…' : 'Change password'}
            </button>
          </form>
        ) : (
          <p>
            This account has no password yet. <Link to="/sign-in">Sign out and use "Forgot your password, or never set one?"</Link> to set one with an emailed code.
          </p>
        )}

        <h2 style={{ marginTop: '1.5rem' }}>Where you are signed in</h2>
        {!user.hasPassword && error && <p className="error">{error}</p>}
        {!sessions && <p className="muted">Loading…</p>}
        {sessions?.map((s) => (
          <div key={s.id} className="panel" style={{ marginBottom: '0.6rem', padding: '0.8rem 1rem' }}>
            <strong>{s.current ? 'This device' : 'Another device'}</strong>
            <p className="muted" style={{ margin: '0.2rem 0' }}>
              {s.method === 'PASSWORD' ? 'Password' : 'Emailed code'} · signed in {when(s.createdAt)} · last active {when(s.lastSeenAt)}
            </p>
            {s.device && <p className="mono muted" style={{ margin: 0, fontSize: '0.75rem', wordBreak: 'break-word' }}>{s.device}</p>}
            {!s.current && (
              <button className="btn btn--sm btn--outline" style={{ marginTop: '0.5rem' }} onClick={() => end(s.id)}>
                Sign this device out
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
