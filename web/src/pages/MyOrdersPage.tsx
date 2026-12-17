import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Order, Payment } from '../api/types';
import { StatusBadges } from '../components/StatusBadges';
import { useAccount } from '../lib/account';
import { formatMoney } from '../lib/money';

type OrderWithPayment = Order & { payment: Payment };

export default function MyOrdersPage() {
  const { user, loading } = useAccount();
  const [orders, setOrders] = useState<OrderWithPayment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api
      .listOrdersForBuyer(user.id)
      .then(setOrders)
      .catch(() => setError('Could not load your orders.'));
  }, [user]);

  if (loading) return <p className="muted">Loading…</p>;

  if (!user) {
    return (
      <div className="card empty">
        <h1>Your orders</h1>
        <p>Create a free account to see the orders you've paid for and track each one.</p>
        <Link className="btn" to="/get-started?role=buyer">
          Get started
        </Link>
      </div>
    );
  }

  const list = orders ? [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : null;

  return (
    <div className="myorders">
      <div className="page-head">
        <div>
          <h1>My orders</h1>
          <p className="muted">Follow every order you've paid for, from payment to delivery.</p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--outline" to="/#find">
            Enter a product code
          </Link>
        </div>
      </div>

      {error && <p className="notice notice--alert">{error}</p>}
      {!list && !error && (
        <div aria-hidden="true">
          <span className="skel" style={{ height: 84, marginBottom: 12 }} />
          <span className="skel" style={{ height: 84 }} />
        </div>
      )}

      {list && list.length === 0 && (
        <div className="card empty empty--icon">
          <h2>No orders yet</h2>
          <p>When you pay for a product from a seller's link, it shows up here so you can follow it.</p>
          <Link className="btn" to="/#find">
            Enter a product code
          </Link>
        </div>
      )}

      {list && list.length > 0 && (
        <div>
          {list.map((order) => {
            const next = nextStep(order);
            return (
              <Link key={order.id} to={`/orders/${order.id}`} className="ordercard">
                <div>
                  <div className="ordercard__top">
                    <span className="ordercard__total">{formatMoney(order.totalMinor, order.currency)}</span>
                    <span className="mono">#{order.id.slice(0, 8)}</span>
                    <span className="muted">
                      {new Date(order.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })} · {order.items.reduce((n, i) => n + i.quantity, 0)} item
                      {order.items.reduce((n, i) => n + i.quantity, 0) === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div style={{ marginTop: '0.6rem' }}>
                    <StatusBadges orderStatus={order.status} paymentStatus={order.payment.protectionStatus} />
                  </div>
                </div>
                <span className="ordercard__go" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
                {next && <p className={`ordercard__next${next.tone ? ` ordercard__next--${next.tone}` : ''}`}>{next.text}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function nextStep(o: { status: string; payment: { protectionStatus: string } }): { text: string; tone?: 'amber' | 'alert' } | null {
  const p = o.payment.protectionStatus;
  if (p === 'AWAITING_PAYMENT') return { text: 'Waiting for your payment. Open the order to finish paying.', tone: 'amber' };
  if (p === 'DISPUTED') return { text: 'Your payment is on hold while we review your report.', tone: 'alert' };
  if (o.status === 'SHIPPED' || o.status === 'IN_TRANSIT') return { text: 'On its way. Confirm here once it arrives.' };
  if (o.status === 'DELIVERED' && p !== 'RELEASED') return { text: 'Delivered. Check it now and report any problem before the protection window ends.' };
  if (o.status === 'CREATED') return { text: 'Waiting for the seller to accept your order.' };
  if (o.status === 'PREPARING') return { text: 'The seller is preparing your order.' };
  return null;
}
