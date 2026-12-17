import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { OrderWithPayment } from '../api/types';
import { StatusBadges } from './StatusBadges';
import { Button, Card, EmptyState, Field } from './ui';
import { formatMoney } from '../lib/money';
import { useTokens } from '../theme/tokens';

export const needsAccept = (o: OrderWithPayment) => o.status === 'CREATED' && o.payment.protectionStatus !== 'AWAITING_PAYMENT';
export const needsShipping = (o: OrderWithPayment) => o.status === 'PREPARING';
export const isDisputed = (o: OrderWithPayment) => o.payment.protectionStatus === 'DISPUTED';

/** An order that is finished, one way or another (nothing more for the person to do). */
export const isDone = (o: OrderWithPayment) =>
  o.status === 'CANCELLED' || ['RELEASED', 'REFUNDED', 'PARTIALLY_RESOLVED', 'PAYMENT_DECLINED'].includes(o.payment.protectionStatus);

/** Loads a list of orders, newest first. */
export function useOrders(load: () => Promise<OrderWithPayment[]>, deps: unknown[]) {
  const [orders, setOrders] = useState<OrderWithPayment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const refresh = useCallback(() => {
    load()
      .then((o) => {
        setOrders([...o].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load orders.'));
  }, deps);
  useEffect(refresh, [refresh]);
  return { orders, error, refresh };
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
const itemCount = (o: OrderWithPayment) => o.items.reduce((n, i) => n + i.quantity, 0);

/** One order as a tappable card: reference, amount, date, both status pills, and a hint when something is waiting on the person. */
function OrderCard({ o, hint, hintTone, onOpen, children }: { o: OrderWithPayment; hint?: string | null; hintTone?: 'amber' | 'alert' | 'primary'; onOpen: () => void; children?: ReactNode }) {
  const t = useTokens();
  const hintColor = hintTone === 'alert' ? t.alert : hintTone === 'amber' ? t.amber : t.primary;
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
      <TouchableOpacity onPress={onOpen} activeOpacity={0.7} style={{ padding: 16 }} accessibilityRole="button" accessibilityLabel={`Order ${o.id.slice(0, 8)}, ${formatMoney(o.totalMinor, o.currency)}`}>
        <View style={styles.top}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>Order #{o.id.slice(0, 8).toUpperCase()}</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
              {itemCount(o)} item{itemCount(o) === 1 ? '' : 's'} · {shortDate(o.createdAt)}
            </Text>
          </View>
          <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>{formatMoney(o.totalMinor, o.currency)}</Text>
          <Text style={{ color: t.muted, fontSize: 24, marginTop: -3 }}>›</Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <StatusBadges orderStatus={o.status} paymentStatus={o.payment.protectionStatus} />
        </View>
        {hint ? <Text style={{ color: hintColor, fontWeight: '700', fontSize: 14, marginTop: 12 }}>{hint}</Text> : null}
      </TouchableOpacity>
      {children}
    </View>
  );
}

function buyerHint(o: OrderWithPayment): { text: string; tone: 'amber' | 'alert' | 'primary' } | null {
  if (o.payment.protectionStatus === 'AWAITING_PAYMENT') return { text: 'Waiting for your payment', tone: 'amber' };
  if (isDisputed(o)) return { text: 'Payment on hold while we review', tone: 'alert' };
  if (o.status === 'SHIPPED' || o.status === 'IN_TRANSIT') return { text: 'Tap to confirm when it arrives', tone: 'primary' };
  if (o.status === 'DELIVERED' && o.payment.protectionStatus !== 'RELEASED') return { text: 'Check it now: report any problem in time', tone: 'primary' };
  return null;
}

export function BuyerOrderList({ orders, error, onOpen, limit, emptyTitle, emptyBody, onEmptyAction, emptyAction }: {
  orders: OrderWithPayment[] | null;
  error: string | null;
  onOpen: (orderId: string) => void;
  limit?: number;
  emptyTitle?: string;
  emptyBody?: string;
  emptyAction?: string;
  onEmptyAction?: () => void;
}) {
  const t = useTokens();
  if (error && !orders) return <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>;
  if (!orders) return <Text style={{ color: t.muted, paddingVertical: 12 }}>Loading your orders…</Text>;
  if (!orders.length) {
    return <EmptyState title={emptyTitle ?? 'No orders yet'} body={emptyBody ?? 'Open a seller’s product code to place your first protected order.'} actionTitle={emptyAction} onAction={onEmptyAction} />;
  }
  return (
    <View>
      {(limit ? orders.slice(0, limit) : orders).map((o) => {
        const h = buyerHint(o);
        return <OrderCard key={o.id} o={o} hint={h?.text} hintTone={h?.tone} onOpen={() => onOpen(o.id)} />;
      })}
    </View>
  );
}

export function SellerOrderList({ sellerId, orders, error, refresh, onOpen, emptyTitle, emptyBody }: {
  sellerId: string;
  orders: OrderWithPayment[] | null;
  error: string | null;
  refresh: () => void;
  onOpen: (orderId: string) => void;
  emptyTitle?: string;
  emptyBody?: string;
}) {
  const t = useTokens();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [waybills, setWaybills] = useState<Record<string, string>>({});

  async function run(id: string, action: () => Promise<unknown>) {
    setBusyId(id);
    setActionError(null);
    try {
      await action();
      refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'That action failed.');
    } finally {
      setBusyId(null);
    }
  }

  if (!orders) return <Text style={{ color: error ? t.alert : t.muted, paddingVertical: 12 }}>{error ?? 'Loading orders…'}</Text>;
  if (!orders.length) return <EmptyState title={emptyTitle ?? 'No orders yet'} body={emptyBody ?? 'They appear here once a buyer pays from one of your product codes.'} />;

  return (
    <View>
      {(actionError || error) && (
        <Card tone="alert">
          <Text style={{ color: t.alert, fontWeight: '600' }}>{actionError ?? error}</Text>
        </Card>
      )}
      {orders.map((o) => {
        const busy = busyId === o.id;
        const accept = needsAccept(o);
        const ship = needsShipping(o);
        const dispute = isDisputed(o);
        const hint = accept ? 'New order: accept or decline' : ship ? 'Ready to ship: add the waybill' : dispute ? 'Buyer opened a dispute' : o.payment.protectionStatus === 'AWAITING_PAYMENT' ? 'Waiting for the buyer to pay' : null;
        return (
          <OrderCard key={o.id} o={o} hint={hint} hintTone={dispute ? 'alert' : accept || ship ? 'primary' : 'amber'} onOpen={() => onOpen(o.id)}>
            {(accept || o.status === 'CREATED' || dispute || ship) && (
              <View style={[styles.actions, { borderColor: t.line }]}>
                {accept && <Button title="Accept order" busy={busy} onPress={() => run(o.id, () => api.acceptOrder(o.id))} />}
                {o.status === 'CREATED' && <Button title="Decline" variant="secondary" disabled={busy} onPress={() => run(o.id, () => api.declineOrder(o.id, sellerId))} />}
                {dispute && <Button title="Respond to dispute" variant="soft" onPress={() => onOpen(o.id)} />}
                {ship && (
                  <View>
                    <Field label="Waybill reference" value={waybills[o.id] ?? ''} onChangeText={(v) => setWaybills((d) => ({ ...d, [o.id]: v }))} placeholder="From the courier" autoCapitalize="characters" hint="The courier’s tracking number, so the buyer can follow it." />
                    <Button title="Mark as shipped" busy={busy} disabled={!waybills[o.id]?.trim()} onPress={() => run(o.id, () => api.shipOrder(o.id, waybills[o.id].trim()))} />
                  </View>
                )}
              </View>
            )}
          </OrderCard>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, marginBottom: 12, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, padding: 16, gap: 10 },
});
