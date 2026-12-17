import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { OrderWithPayment } from '../api/types';
import { Button, Card, LinkButton, Row } from '../components/ui';
import { formatMoney } from '../lib/money';
import { METHOD_LABEL } from '../lib/payment';
import type { RootStackParamList } from '../navigation';
import { shadow, useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Payment'>;
const PAID = ['PROTECTED', 'RELEASABLE', 'RELEASED', 'DISPUTED', 'PARTIALLY_RESOLVED'];

/** A big round mark with soft rings: tick, cross or spinner. */
function Mark({ tone, children }: { tone: 'protected' | 'alert' | 'primary'; children: ReactNode }) {
  const t = useTokens();
  const solid = tone === 'protected' ? t.protected : tone === 'alert' ? t.alert : t.primary;
  const soft = tone === 'protected' ? t.protectedSoft : tone === 'alert' ? t.alertSoft : t.primarySoft;
  return (
    <View style={{ alignSelf: 'center', marginTop: 12, marginBottom: 22 }}>
      <View style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: solid, alignItems: 'center', justifyContent: 'center', ...shadow.card }}>{children}</View>
      </View>
    </View>
  );
}

/** After "Place order": the payment is processed, then confirmed. */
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
      <View style={{ flex: 1, backgroundColor: t.paper, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        {error ? <Text style={{ color: t.alert, textAlign: 'center', lineHeight: 22 }}>{error}</Text> : <ActivityIndicator color={t.primary} />}
      </View>
    );
  }

  const status = order.payment.protectionStatus;
  const paid = PAID.includes(status);
  const declined = status === 'PAYMENT_DECLINED' || order.status === 'CANCELLED';
  const method = order.payment.paymentMethod ? METHOD_LABEL[order.payment.paymentMethod] ?? order.payment.paymentMethod : null;
  const toOrder = () => navigation.replace('OrderStatus', { orderId });
  const ref = order.id.slice(0, 8).toUpperCase();
  const fee = order.buyerFeeMinor && order.buyerFeeMinor !== '0' ? formatMoney(order.buyerFeeMinor, order.currency) : null;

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

  const stepRow = (state: 'done' | 'now' | 'next', label: string, note?: string) => (
    <View style={styles.step}>
      <View style={[styles.stepDot, { backgroundColor: state === 'done' ? t.protected : state === 'now' ? t.primary : t.surface, borderColor: state === 'next' ? t.lineStrong : 'transparent', borderWidth: state === 'next' ? 2 : 0 }]}>
        {state === 'done' && <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>✓</Text>}
        {state === 'now' && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.onPrimary }} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: state === 'next' ? t.muted : t.ink, fontWeight: state === 'now' ? '800' : '600', fontSize: 15 }}>{label}</Text>
        {note ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 1 }}>{note}</Text> : null}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {paid ? (
          <>
            <Mark tone="protected">
              <Text style={{ color: '#fff', fontSize: 54, fontWeight: '800', marginTop: -4 }}>✓</Text>
            </Mark>
            <Text style={[styles.title, { color: t.ink }]}>Payment received</Text>
            <Text style={[styles.body, { color: t.inkSoft }]}>Your money is now held under PayTight’s protection terms until you confirm delivery.</Text>

            <Card>
              <Row label="Order" value={`#${ref}`} />
              <Row label="Amount" value={formatMoney(order.totalMinor, order.currency)} />
              {method && <Row label="Paid with" value={method} />}
              {fee && <Row label="Includes protection fee" value={fee} tone="muted" />}
              <Row label="Status" value="Held under protection" tone="protected" />
            </Card>

            <Card>
              <Text style={[styles.h, { color: t.ink }]}>What happens next</Text>
              {stepRow('done', 'Payment received', 'Held safely, not sent to the seller')}
              {stepRow('now', 'The seller ships your order', 'You can follow every step')}
              {stepRow('next', 'You confirm delivery', 'Then the seller is paid')}
            </Card>
          </>
        ) : declined ? (
          <>
            <Mark tone="alert">
              <Text style={{ color: '#fff', fontSize: 50, fontWeight: '800', marginTop: -3 }}>×</Text>
            </Mark>
            <Text style={[styles.title, { color: t.ink }]}>Payment not completed</Text>
            <Text style={[styles.body, { color: t.inkSoft }]}>The payment didn’t go through, so nothing was taken. Open the order to try again.</Text>
          </>
        ) : (
          <>
            <Mark tone="primary">
              <ActivityIndicator size="large" color={t.onPrimary} />
            </Mark>
            <Text style={[styles.title, { color: t.ink }]}>Confirming your payment</Text>
            <Text style={[styles.body, { color: t.inkSoft }]}>This usually takes a few seconds. This screen updates by itself.</Text>

            <Card>
              {stepRow('done', 'Order placed')}
              {stepRow('now', 'Verifying your payment', 'Checking with the payment provider')}
              {stepRow('next', 'Held under protection')}
            </Card>

            <Card>
              <Row label="Order" value={`#${ref}`} />
              <Row label="Amount" value={formatMoney(order.totalMinor, order.currency)} />
              {method && <Row label="Paying with" value={method} />}
              {fee && <Row label="Includes protection fee" value={fee} tone="muted" />}
            </Card>

            {order.payment.providerTransactionRef && (
              <Card tone="amber">
                <Text style={{ color: t.ink, fontWeight: '700', marginBottom: 4 }}>Test version</Text>
                <Text style={{ color: t.inkSoft, lineHeight: 20, marginBottom: 12 }}>The payment provider is simulated here. Tap to confirm the payment yourself.</Text>
                <Button title={busy ? 'Confirming…' : 'Simulate payment confirmation'} busy={busy} onPress={simulate} />
              </Card>
            )}
          </>
        )}

        {error && <Text style={{ color: t.alert, marginTop: 4, textAlign: 'center', lineHeight: 20 }}>{error}</Text>}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>
        {paid ? (
          <>
            <Button title="Track my order" onPress={toOrder} />
            <LinkButton title="Add a refund account" onPress={() => navigation.navigate('RefundAccount')} />
          </>
        ) : declined ? (
          <Button title="Go to order" onPress={toOrder} />
        ) : (
          <LinkButton title="View the order while I wait" onPress={toOrder} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 24, paddingTop: 20, paddingBottom: 24 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  body: { fontSize: 16, lineHeight: 24, textAlign: 'center', marginBottom: 24, paddingHorizontal: 8 },
  h: { fontSize: 17, fontWeight: '800', marginBottom: 14 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  stepDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
});
