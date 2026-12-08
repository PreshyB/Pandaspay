import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginWithPassword } from '../api/users';
import { CodeStep } from '../components/CodeStep';
import { signInWithToken, useAccount } from '../lib/account';

type Step = 'password' | 'code' | 'reset';

export default function SignInPage() {
  const navigate = useNavigate();
  const { user } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<Step>('password');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return (
      <div className="card empty">
        <h1>You're signed in</h1>
        <p>Signed in as {user.fullName}.</p>
        <Link className="btn" to="/get-started">
          Continue
        </Link>
      </div>
    );
  }

  const done = () => navigate('/get-started');
  if (step === 'code') return <CodeStep email={email.trim()} onDone={done} />;
  if (step === 'reset') return <CodeStep email={email.trim()} mode="reset" onDone={done} />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token } = await loginWithPassword(email.trim(), password);
      signInWithToken(token);
      done();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not sign you in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="gs__form" onSubmit={submit}>
      <h1>Sign in</h1>
      <div className="field">
        <label htmlFor="si-email">Email</label>
        <input id="si-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="si-pw">Password</label>
        <input id="si-pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        <p className="field__hint">
          <button type="button" className="linkbtn" onClick={() => setShow((v) => !v)}>
            {show ? 'Hide password' : 'Show password'}
          </button>
        </p>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn btn--lg btn--block" type="submit" disabled={busy || !email.trim() || !password}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="gs__fine">
        <button type="button" className="linkbtn" disabled={!email.trim()} onClick={() => setStep('reset')}>
          Forgot your password, or never set one?
        </button>{' '}
        (Enter your email first.) Or{' '}
        <button type="button" className="linkbtn" disabled={!email.trim()} onClick={() => setStep('code')}>
          sign in with an emailed code
        </button>
        .
      </p>
      <p className="gs__fine">
        New here? <Link to="/get-started">Create an account</Link>
      </p>
    </form>
  );
}
