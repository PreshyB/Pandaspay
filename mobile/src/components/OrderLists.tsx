import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { OrderWithPayment } from '../api/types';
import { StatusBadges } from './StatusBadges';
import { formatMoney } from '../lib/money';
import { useTokens } from '../theme/tokens';

export const needsAccept = (o: OrderWithPayment) => o.status === 'CREATED' && o.payment.protectionStatus !== 'AWAITING_PAYMENT';
export const needsShipping = (o: OrderWithPayment) => o.status === 'PREPARING';
export const isDisputed = (o: OrderWithPayment) => o.payment.protectionStatus === 'DISPUTED';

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

export function BuyerOrders({ buyerId, onOpen }: { buyerId: string; onOpen: (orderId: string) => void }) {
  const t = useTokens();
  const { orders, error } = useOrders(() => api.listOrdersForBuyer(buyerId), [buyerId]);
  if (error) return <Text style={{ color: t.alert }}>{error}</Text>;
  if (!orders) return <Text style={{ color: t.muted }}>Loading…</Text>;
  if (!orders.length) return <Text style={{ color: t.muted }}>No orders yet. Open a seller’s product code to place your first protected order.</Text>;
  return (
    <View>
      {orders.map((o) => (
        <TouchableOpacity key={o.id} style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]} onPress={() => onOpen(o.id)}>
          <View style={styles.row}>
            <Text style={[styles.mono, { color: t.primary }]}>{o.id.slice(0, 8)}</Text>
            <Text style={{ color: t.ink, fontWeight: '600' }}>{formatMoney(o.totalMinor, o.currency)}</Text>
          </View>
          <StatusBadges orderStatus={o.status} paymentStatus={o.payment.protectionStatus} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function SellerOrders({ sellerId, orders, error, refresh, onOpen }: {
  sellerId: string;
  orders: OrderWithPayment[] | null;
  error: string | null;
  refresh: () => void;
  onOpen: (orderId: string) => void;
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

  if (!orders) return <Text style={{ color: t.muted }}>{error ?? 'Loading…'}</Text>;
  if (!orders.length) return <Text style={{ color: t.muted }}>No orders yet. They appear here once a buyer pays from one of your product codes.</Text>;

  return (
    <View>
      {(actionError || error) && <Text style={{ color: t.alert, marginBottom: 10 }}>{actionError ?? error}</Text>}
      {orders.map((o) => {
        const busy = busyId === o.id;
        return (
          <View key={o.id} style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
            <View style={styles.row}>
              <TouchableOpacity onPress={() => onOpen(o.id)}>
                <Text style={[styles.mono, { color: t.primary }]}>{o.id.slice(0, 8)} ›</Text>
              </TouchableOpacity>
              <Text style={{ color: t.ink, fontWeight: '600' }}>{formatMoney(o.totalMinor, o.currency)}</Text>
            </View>
            <StatusBadges orderStatus={o.status} paymentStatus={o.payment.protectionStatus} />
            <View style={styles.actions}>
              {needsAccept(o) && (
                <TouchableOpacity style={[styles.small, { backgroundColor: t.primarySoft }]} disabled={busy} onPress={() => run(o.id, () => api.acceptOrder(o.id))}>
                  <Text style={{ color: t.primary, fontWeight: '600' }}>Accept</Text>
                </TouchableOpacity>
              )}
              {o.status === 'CREATED' && (
                <TouchableOpacity style={[styles.small, { borderWidth: 1, borderColor: t.lineStrong }]} disabled={busy} onPress={() => run(o.id, () => api.declineOrder(o.id, sellerId))}>
                  <Text style={{ color: t.ink, fontWeight: '600' }}>Decline</Text>
                </TouchableOpacity>
              )}
              {isDisputed(o) && (
                <TouchableOpacity style={[styles.small, { backgroundColor: t.alertSoft }]} onPress={() => onOpen(o.id)}>
                  <Text style={{ color: t.alert, fontWeight: '600' }}>Respond to dispute</Text>
                </TouchableOpacity>
              )}
            </View>
            {needsShipping(o) && (
              <View style={{ marginTop: 10 }}>
                <TextInput
                  style={[styles.input, { borderColor: t.lineStrong, color: t.ink }]}
                  placeholder="Waybill reference"
                  placeholderTextColor={t.muted}
                  value={waybills[o.id] ?? ''}
                  onChangeText={(v) => setWaybills((d) => ({ ...d, [o.id]: v }))}
                />
                <TouchableOpacity style={[styles.small, { backgroundColor: t.primary, opacity: busy || !waybills[o.id] ? 0.5 : 1, alignSelf: 'flex-start' }]} disabled={busy || !waybills[o.id]} onPress={() => run(o.id, () => api.shipOrder(o.id, waybills[o.id]))}>
                  <Text style={{ color: '#fff', fontWeight: '600' }}>Mark shipped</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mono: { fontFamily: 'Courier', fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  small: { borderRadius: 8, paddingVertical: 9, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, fontSize: 15, marginBottom: 8 },
});
