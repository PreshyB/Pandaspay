import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { OrderWithPayment } from '../api/types';
import { formatMoney } from '../lib/money';
import { METHOD_LABEL } from '../lib/payment';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Payment'>;
const PAID = ['PROTECTED', 'RELEASABLE', 'RELEASED', 'DISPUTED', 'PARTIALLY_RESOLVED'];

/** After "Buy now": the payment is processed, then confirmed. */
export default function PaymentScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const t = useTokens();
  const [order, setOrder] = useState<OrderWithPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.getOrder(orderId).then(setOrder).catch((e) => setError(e instanceof Error ? e.message : 'Could not load this order.'));
  }, [orderId]);

  useEffect(() => {
    load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, [load]);

  if (!order) {
    return (
      <View style={[styles.center, { backgroundColor: t.paper }]}>
        {error ? <Text style={{ color: t.alert, padding: 20 }}>{error}</Text> : <ActivityIndicator color={t.primary} />}
      </View>
    );
  }

  const status = order.payment.protectionStatus;
  const paid = PAID.includes(status);
  const declined = status === 'PAYMENT_DECLINED' || order.status === 'CANCELLED';
  const method = order.payment.paymentMethod ? METHOD_LABEL[order.payment.paymentMethod] ?? order.payment.paymentMethod : null;
  const toOrder = () => navigation.replace('OrderStatus', { orderId });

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

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page}>
      {paid ? (
        <>
          <View style={[styles.tick, { backgroundColor: t.protectedSoft }]}>
            <Text style={{ color: t.protected, fontSize: 34, fontWeight: '700' }}>✓</Text>
          </View>
          <Text style={[styles.title, { color: t.ink }]}>Payment successful</Text>
          <Text style={[styles.body, { color: t.inkSoft }]}>Your payment is now held under PayTight’s protection terms until delivery is confirmed.</Text>
          <Text style={{ color: t.muted, textAlign: 'center', marginBottom: 20 }}>
            Order {order.id.slice(0, 8)} · {formatMoney(order.totalMinor, order.currency)}
            {method ? ` · ${method}` : ''}
          </Text>
          <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary }]} onPress={toOrder}>
            <Text style={styles.btnText}>View order and track delivery</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong, marginTop: 10 }]} onPress={() => navigation.navigate('RefundAccount')}>
            <Text style={{ color: t.primary, fontWeight: '600' }}>Add a refund account</Text>
          </TouchableOpacity>
        </>
      ) : declined ? (
        <>
          <Text style={[styles.title, { color: t.ink }]}>Payment not completed</Text>
          <Text style={[styles.body, { color: t.inkSoft }]}>The payment didn’t go through, so nothing was taken. Open the order to try again.</Text>
          <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary }]} onPress={toOrder}>
            <Text style={styles.btnText}>Go to order</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={t.primary} style={{ marginBottom: 20 }} />
          <Text style={[styles.title, { color: t.ink }]}>Payment is being processed…</Text>
          <Text style={[styles.body, { color: t.inkSoft }]}>Please don’t close this screen.</Text>
          <View style={styles.steps}>
            <Text style={{ color: t.protected }}>✓ Payment provider</Text>
            <Text style={{ color: t.ink, fontWeight: '600' }}>• Transaction verification</Text>
            <Text style={{ color: t.muted }}>• Order created</Text>
          </View>
          <Text style={{ color: t.muted, textAlign: 'center', marginBottom: 16 }}>
            {formatMoney(order.totalMinor, order.currency)}
            {method ? ` · ${method}` : ''}
            {order.buyerFeeMinor && order.buyerFeeMinor !== '0' ? `\nIncludes a ${formatMoney(order.buyerFeeMinor, order.currency)} PayTight protection fee.` : ''}
          </Text>
          {order.payment.providerTransactionRef && (
            <View style={[styles.testbar, { backgroundColor: t.amberSoft }]}>
              <Text style={{ color: t.ink, marginBottom: 8 }}>Test mode: the payment provider is simulated.</Text>
              <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary, opacity: busy ? 0.5 : 1 }]} disabled={busy} onPress={simulate}>
                <Text style={styles.btnText}>{busy ? 'Confirming…' : 'Simulate payment confirmation'}</Text>
              </TouchableOpacity>
            </View>
          )}
          <TouchableOpacity onPress={toOrder} style={{ marginTop: 16, alignItems: 'center' }}>
            <Text style={{ color: t.primary }}>Skip to the order page</Text>
          </TouchableOpacity>
        </>
      )}
      {error && <Text style={{ color: t.alert, marginTop: 12, textAlign: 'center' }}>{error}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 24, paddingTop: 96, paddingBottom: 48 },
  tick: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 18 },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 16 },
  steps: { alignSelf: 'center', gap: 8, marginBottom: 18 },
  btn: { borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  testbar: { borderRadius: 12, padding: 14 },
});
