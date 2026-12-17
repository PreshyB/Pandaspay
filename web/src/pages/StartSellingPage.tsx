import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { applyToSell } from '../api/users';
import { NIGERIAN_STATES } from '../lib/states';
import { useAccount } from '../lib/account';

const ID_TYPES: Array<[string, string]> = [
  ['NIN', 'National ID number (NIN)'],
  ['BVN', 'Bank verification number (BVN)'],
  ['DRIVERS_LICENCE', "Driver's licence"],
  ['INTERNATIONAL_PASSPORT', 'International passport'],
  ['VOTERS_CARD', "Voter's card"],
];

const STEPS: Array<[string, string]> = [
  ['Tell us about your store', 'Your store name, where you sell, and where you ship from.'],
  ['PayTight reviews it', 'An admin checks your details before selling goes live.'],
  ['Identity details', 'The type of ID you hold and its last 4 digits. Full ID and bank checks come before real payouts.'],
  ['List products and share links', 'Once approved, seller tools switch on for this same account.'],
];

export default function StartSellingPage() {
  const { user, isSeller, sellerStatus, loading, refresh } = useAccount();
  const [businessName, setBusinessName] = useState('');
  const [socialLink, setSocialLink] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [idType, setIdType] = useState('');
  const [idLast4, setIdLast4] = useState('');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <p className="muted">Loading…</p>;

  if (!user) {
    return (
      <div className="card empty">
        <h1>Start selling on PayTight</h1>
        <p>Selling is a part of your one PayTight account. Create your account or sign in first, then come back here.</p>
        <div className="row">
          <Link className="btn" to="/get-started">
            Create your account
          </Link>
          <Link className="btn btn--outline" to="/sign-in">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step !== 2) return; // Enter on an earlier step must not send the application
    setBusy(true);
    setError(null);
    try {
      await applyToSell({
        businessName: businessName.trim(),
        socialLink: socialLink.trim() || undefined,
        note: note.trim() || undefined,
        storeState: state,
        storeCity: city.trim() || undefined,
        idType,
        idLast4,
        userId: user!.id,
      });
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not send your application.');
    } finally {
      setBusy(false);
    }
  }

  if (isSeller) {
    return (
      <div className="gs gs--done">
        <p className="eyebrow">Start selling</p>
        <h1>You're approved to sell.</h1>
        <p className="gs__lede">Seller tools are on for your account.</p>
        <div className="gs__ctas">
          <Link className="btn btn--lg" to="/seller/delivery">
            Set up delivery
          </Link>
          <Link className="btn btn--lg btn--outline" to="/seller/new-product">
            List a product
          </Link>
          <Link className="btn btn--lg btn--outline" to="/seller">
            Seller dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (sellerStatus === 'PENDING') {
    return (
      <div className="gs gs--done">
        <p className="eyebrow">Start selling</p>
        <h1>Your application is being reviewed.</h1>
        <p className="gs__lede">
          We'll switch on seller tools on this account once it's approved. Check back here; you don't need to apply again.
        </p>
        {user.sellerApplication && (
          <p className="muted">
            Submitted for <strong>{user.sellerApplication.businessName}</strong>.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="gs">
      <div className="gs__intro">
        <p className="eyebrow">Start selling</p>
        <h1>Apply to sell</h1>
        <p className="gs__lede">Selling is added to your existing account, so there's no second login.</p>
        <ol className="next">
          {STEPS.map(([t, d]) => (
            <li key={t}>
              <strong>{t}</strong>
              <span>{d}</span>
            </li>
          ))}
        </ol>
      </div>

      <form className="gs__form" onSubmit={submit}>
        {sellerStatus === 'REJECTED' && (
          <div className="notice notice--amber">
            <strong>Your last application wasn't approved.</strong> {user.sellerReviewNote} You can update your details and apply again.
          </div>
        )}
        <ol className="stepper" aria-label="Application steps">
          {['Business', 'Identity', 'Review'].map((label, i) => (
            <li key={label} className={i < step ? 'is-done' : i === step ? 'is-now' : ''} aria-current={i === step ? 'step' : undefined}>
              <span className="stepper__n">{i < step ? '✓' : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <div className="field">
              <label htmlFor="ss-name">Store or business name</label>
              <input id="ss-name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ss-social">
                Instagram, WhatsApp or other page <span className="field__hint">(optional)</span>
              </label>
              <input id="ss-social" value={socialLink} onChange={(e) => setSocialLink(e.target.value)} placeholder="@yourstore or a link" />
            </div>
            <div className="field">
              <label htmlFor="ss-state">State you ship from</label>
              <select id="ss-state" value={state} onChange={(e) => setState(e.target.value)}>
                <option value="">Choose a state</option>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ss-city">
                City or town <span className="field__hint">(optional)</span>
              </label>
              <input id="ss-city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ss-note">
                What do you sell? <span className="field__hint">(optional)</span>
              </label>
              <textarea id="ss-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <button className="btn btn--lg btn--block" type="button" disabled={businessName.trim().length < 2 || !state} onClick={() => setStep(1)}>
              Continue
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <p className="muted">We ask who is behind the store. Only the type and the last 4 digits are kept. Never type the full number here.</p>
            <div className="field">
              <label htmlFor="ss-idtype">ID you hold</label>
              <select id="ss-idtype" value={idType} onChange={(e) => setIdType(e.target.value)}>
                <option value="">Choose one</option>
                {ID_TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ss-id4">Last 4 digits of that ID</label>
              <input id="ss-id4" inputMode="numeric" maxLength={4} value={idLast4} onChange={(e) => setIdLast4(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="row">
              <button className="btn btn--outline" type="button" onClick={() => setStep(0)}>
                Back
              </button>
              <button className="btn" type="button" disabled={!idType || idLast4.length !== 4} onClick={() => setStep(2)}>
                Continue
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2>Check your details</h2>
            <dl className="review">
              <dt>Store</dt>
              <dd>{businessName.trim()}</dd>
              <dt>Ships from</dt>
              <dd>{[city.trim(), state].filter(Boolean).join(', ')}</dd>
              {socialLink.trim() && (
                <>
                  <dt>Page</dt>
                  <dd>{socialLink.trim()}</dd>
                </>
              )}
              <dt>Identity</dt>
              <dd>
                {ID_TYPES.find(([v]) => v === idType)?.[1]} ending {idLast4}
              </dd>
            </dl>
            {error && <p className="error">{error}</p>}
            <div className="row">
              <button className="btn btn--outline" type="button" disabled={busy} onClick={() => setStep(1)}>
                Back
              </button>
              <button className="btn btn--lg" type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'Send application'}
              </button>
            </div>
            <p className="gs__fine">Test version: IDs and bank accounts aren't checked with a provider yet. You add your payout bank account after approval, under Sales & payouts.</p>
          </>
        )}
      </form>
    </div>
  );
}
