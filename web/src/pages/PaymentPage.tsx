import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Order, Payment } from '../api/types';
import { formatMoney } from '../lib/money';

type OrderWithPayment = Order & { payment: Payment };

const METHOD: Record<string, string> = { BANK_TRANSFER: 'Bank transfer', CARD: 'Card', MOBILE_MONEY: 'Mobile money' };
const PAID = ['PROTECTED', 'RELEASABLE', 'RELEASED', 'DISPUTED', 'PARTIALLY_RESOLVED'];

/** Between "Pay securely" and the order page: the payment is processed, then confirmed. */
export default function PaymentPage() {
  const { orderId = '' } = useParams();
  const [order, setOrder] = useState<OrderWithPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .getOrder(orderId)
      .then(setOrder)
      .catch(() => setError('Could not load this order.'));
  }, [orderId]);

  useEffect(() => {
    load();
    // Check every few seconds until the payment is confirmed or declined.
    const t = window.setInterval(load, 3000);
    return () => window.clearInterval(t);
  }, [load]);

  if (error) return <p className="error">{error}</p>;
  if (!order) return <p className="muted">Loading…</p>;

  const status = order.payment.protectionStatus;
  const paid = PAID.includes(status);
  const declined = status === 'PAYMENT_DECLINED' || order.status === 'CANCELLED';
  const method = order.payment.paymentMethod ? METHOD[order.payment.paymentMethod] ?? order.payment.paymentMethod : null;

  async function simulate() {
    setBusy(true);
    setError(null);
    try {
      await api.simulatePaymentConfirmed(order!.payment.providerTransactionRef!);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  if (paid) {
    return (
      <div className="gs gs--done paydone">
        <div className="paydone__tick" aria-hidden="true">✓</div>
        <h1>Payment successful</h1>
        <p className="gs__lede">Your payment is now held under PayTight's protection terms until delivery is confirmed.</p>
        <p className="muted">
          Order <strong className="mono">{order.id.slice(0, 8)}</strong> · {formatMoney(order.totalMinor, order.currency)}
          {method && <> · {method}</>}
        </p>
        <p className="muted">You'll see updates on your order page as the seller prepares and ships it.</p>
        <div className="gs__ctas">
          <Link className="btn btn--lg" to={`/orders/${order.id}`}>
            View order
          </Link>
          <Link className="btn btn--lg btn--outline" to={`/orders/${order.id}`}>
            Track delivery
          </Link>
          <Link className="btn btn--lg btn--outline" to="/refund-account">
            Add a refund account
          </Link>
        </div>
        <p className="gs__fine">A refund account lets us send money back to you quickly if a refund is ever approved.</p>
      </div>
    );
  }

  if (declined) {
    return (
      <div className="gs gs--done">
        <h1>Payment not completed</h1>
        <p className="gs__lede">The payment didn't go through, so nothing was taken. You can go to the order to try again.</p>
        <div className="gs__ctas">
          <Link className="btn btn--lg" to={`/orders/${order.id}`}>
            Go to order
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="gs gs--done payproc">
      <div className="payproc__spin" aria-hidden="true" />
      <h1>Payment is being processed…</h1>
      <p className="gs__lede">Please don't close this page.</p>
      <ol className="payproc__steps">
        <li className="is-done">Payment provider</li>
        <li className="is-now">Transaction verification</li>
        <li>Order created</li>
      </ol>
      <p className="muted">
        {formatMoney(order.totalMinor, order.currency)}
        {method && <> · {method}</>}
      </p>
      {order.buyerFeeMinor && order.buyerFeeMinor !== '0' && (
        <p className="muted">Includes a {formatMoney(order.buyerFeeMinor, order.currency)} PayTight protection fee.</p>
      )}
      {order.payment.providerTransactionRef && (
        <div className="testbar">
          <span>Test mode: the payment provider is simulated.</span>
          <button className="btn btn--secondary" disabled={busy} onClick={simulate}>
            {busy ? 'Confirming…' : 'Simulate payment confirmation'}
          </button>
        </div>
      )}
      <p className="gs__fine">
        <Link className="link" to={`/orders/${order.id}`}>
          Skip to the order page
        </Link>
      </p>
    </div>
  );
}
