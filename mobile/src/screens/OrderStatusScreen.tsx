import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { BackBar, Button, Card, Field, LinkButton, Row } from '../components/ui';
import { shadow, useTokens } from '../theme/tokens';
import { api } from '../api/client';
import type { OrderStatus, OrderWithPayment, PaymentProtectionStatus } from '../api/types';
import { StatusBadges } from '../components/StatusBadges';
import { formatMoney } from '../lib/money';
import { useDevIdentity } from '../lib/useDevIdentity';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderStatus'>;
type Tone = 'plain' | 'protected' | 'amber' | 'alert' | 'primary';

/** A plain-language sentence for where the order is right now, and what (if anything) the buyer should do. */
function whatsHappening(status: OrderStatus, pay: PaymentProtectionStatus): { tone: Tone; title: string; body: string } {
  if (pay === 'PAYMENT_DECLINED') return { tone: 'alert', title: 'Payment didn’t go through', body: 'Nothing was taken. You can cancel this order and try again.' };
  if (status === 'CANCELLED') return { tone: 'plain', title: 'This order was cancelled', body: 'No further action is needed.' };
  if (pay === 'AWAITING_PAYMENT') return { tone: 'amber', title: 'Waiting for your payment', body: 'We’ll update this page as soon as the payment is confirmed.' };
  if (pay === 'DISPUTED') return { tone: 'alert', title: 'Payment on hold', body: 'You reported a problem. The payment is frozen while PayTight reviews it with both sides.' };
  if (pay === 'REFUND_APPROVED') return { tone: 'amber', title: 'Refund on its way', body: 'Your refund was approved and is being sent to your refund account.' };
  if (pay === 'REFUNDED') return { tone: 'plain', title: 'Refunded', body: 'Your money has been returned.' };
  if (pay === 'PARTIALLY_RESOLVED') return { tone: 'amber', title: 'Partly refunded', body: 'PayTight resolved the dispute with a partial refund.' };
  if (pay === 'RELEASED') return { tone: 'protected', title: 'All done', body: 'Your order is complete and the seller has been paid. Thank you for using PayTight.' };
  if (status === 'DELIVERY_FAILED') return { tone: 'amber', title: 'Delivery didn’t work out', body: 'The delivery attempt failed. Check back for an update, or report a problem if it takes too long.' };
  if (status === 'RETURNED') return { tone: 'amber', title: 'Order returning to the seller', body: 'If you were charged, report a problem and PayTight will help.' };
  if (status === 'DELIVERED') return { tone: 'primary', title: 'Delivered. Check it now', body: 'The protection window is running. If something is wrong, report it before it ends. Otherwise the seller is paid when it does.' };
  if (status === 'SHIPPED' || status === 'IN_TRANSIT') return { tone: 'primary', title: 'On its way to you', body: 'When it arrives, tap “I’ve received this order” so we can start the protection window.' };
  if (status === 'PREPARING') return { tone: 'protected', title: 'The seller is preparing your order', body: 'Your payment is protected and waiting safely.' };
  return { tone: 'protected', title: 'Order placed', body: 'The seller has been notified and will start preparing it.' };
}

const STEPS = ['Order placed', 'Preparing', 'Shipped', 'Delivered'];

export default function OrderStatusScreen({ route }: Props) {
  const { orderId } = route.params;
  const t = useTokens();
  const [order, setOrder] = useState<OrderWithPayment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const { user: buyer } = useDevIdentity('buyer');

  const refresh = useCallback(() => {
    api.getOrder(orderId).then(setOrder).catch(() => setError('Could not load this order.'));
  }, [orderId]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 10000); // keep the page current while it is open
    return () => clearInterval(id);
  }, [refresh]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That action failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <View style={{ flex: 1, backgroundColor: t.paper, padding: 20 }}>
        <BackBar />
        {error ? (
          <Card tone="alert" style={{ marginTop: 12 }}>
            <Text style={{ color: t.alert, fontWeight: '700' }}>{error}</Text>
          </Card>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={t.primary} />
          </View>
        )}
      </View>
    );
  }

  const { payment } = order;
  const canSimulatePayment = payment.protectionStatus === 'AWAITING_PAYMENT' && payment.providerTransactionRef;
  const canConfirmDelivered = order.status === 'SHIPPED' || order.status === 'IN_TRANSIT';
  const canCancel = order.status === 'CREATED' && !!buyer;
  const canDispute = payment.protectionStatus === 'PROTECTED' || payment.protectionStatus === 'RELEASABLE';
  const now = whatsHappening(order.status, payment.protectionStatus);
  const fee = order.buyerFeeMinor && order.buyerFeeMinor !== '0' ? formatMoney(order.buyerFeeMinor, order.currency) : null;
  const placed = new Date(order.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
  const hasBar = canConfirmDelivered || canSimulatePayment;

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Order #{order.id.slice(0, 8).toUpperCase()}</Text>
        <Text style={{ color: t.muted, marginBottom: 16 }}>
          Placed {placed} · {itemCount} item{itemCount === 1 ? '' : 's'}
        </Text>

        <Card tone={now.tone === 'plain' ? undefined : now.tone}>
          <Text style={{ color: t.ink, fontWeight: '800', fontSize: 18 }}>{now.title}</Text>
          <Text style={{ color: t.inkSoft, lineHeight: 22, marginTop: 6, fontSize: 15 }}>{now.body}</Text>
        </Card>

        {error && (
          <Card tone="alert">
            <Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text>
          </Card>
        )}

        <Card>
          <StatusBadges orderStatus={order.status} paymentStatus={payment.protectionStatus} />
          <Text style={[styles.amount, { color: t.ink }]}>{formatMoney(order.totalMinor, order.currency)}</Text>
          {fee && <Text style={{ color: t.muted, fontSize: 13 }}>Includes a {fee} PayTight protection fee</Text>}
        </Card>

        {order.status !== 'CANCELLED' && payment.protectionStatus !== 'PAYMENT_DECLINED' && <Timeline status={order.status} />}

        {(canCancel || canDispute) && (
          <Card>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>Need help?</Text>
            {canDispute && !showDisputeForm && (
              <>
                <Text style={{ color: t.inkSoft, lineHeight: 21, marginBottom: 12 }}>Wrong item, damaged, or it never came? Report it and your payment is frozen while we look into it.</Text>
                <Button title="Report a problem" variant="secondary" onPress={() => setShowDisputeForm(true)} />
              </>
            )}
            {canDispute && showDisputeForm && (
              <View style={{ marginTop: 10 }}>
                <Field label="What went wrong?" value={disputeReason} onChangeText={setDisputeReason} multiline placeholder="Tell us what happened" hint="Opening a dispute freezes the payment until PayTight reviews it." />
                <Button title="Open dispute and freeze payment" busy={busy} disabled={!disputeReason.trim() || !buyer} onPress={() =>
                  run(async () => {
                    await api.openDispute(payment.id, buyer!.id, disputeReason.trim());
                    setShowDisputeForm(false);
                    setDisputeReason('');
                  })
                } />
                <LinkButton title="Cancel" muted onPress={() => setShowDisputeForm(false)} />
              </View>
            )}
            {canCancel && (
              <View style={canDispute ? { marginTop: 8 } : { marginTop: 8 }}>
                <Button title="Cancel order" variant="secondary" busy={busy} onPress={() => run(() => api.cancelOrder(order.id, buyer!.id))} />
              </View>
            )}
          </Card>
        )}

        <Card>
          <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17, marginBottom: 12 }}>Payment</Text>
          <Row label="Total" value={formatMoney(order.totalMinor, order.currency)} />
          <Row label="Protection" value={payment.protectionStatus === 'PROTECTED' ? 'Held safely' : payment.protectionStatus === 'AWAITING_PAYMENT' ? 'Waiting for payment' : payment.protectionStatus === 'RELEASED' ? 'Seller paid' : 'See status above'} tone={payment.protectionStatus === 'PROTECTED' ? 'protected' : 'muted'} />
          {payment.protectionStatus === 'PROTECTED' && (
            <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
              Your payment is protected under PayTight’s terms until delivery is confirmed, then a short protection window runs before the seller is paid.
            </Text>
          )}
        </Card>
      </ScrollView>

      {hasBar && (
        <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>
          {canConfirmDelivered && <Button title="I’ve received this order" busy={busy} onPress={() => run(() => api.confirmDelivered(order.id, 'BUYER'))} />}
          {canSimulatePayment && <Button title="Simulate payment confirmation (test)" variant="soft" busy={busy} onPress={() => run(() => api.simulatePaymentConfirmed(payment.providerTransactionRef!))} />}
        </View>
      )}
    </View>
  );
}

function Timeline({ status }: { status: OrderStatus }) {
  const t = useTokens();
  const at = status === 'PREPARING' ? 1 : status === 'SHIPPED' || status === 'IN_TRANSIT' || status === 'DELIVERY_FAILED' || status === 'RETURNED' ? 2 : status === 'DELIVERED' ? 3 : 0;
  const finished = status === 'DELIVERED';
  const notes = ['The seller has your order', 'Getting it ready to send', 'On its way to you', 'In your hands'];
  return (
    <Card>
      <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17, marginBottom: 14 }}>Delivery progress</Text>
      {STEPS.map((label, i) => {
        const done = i < at || (finished && i === at);
        const current = i === at && !done;
        return (
          <View key={label} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={[styles.dot, { backgroundColor: done ? t.protected : current ? t.primary : t.surface, borderColor: done || current ? 'transparent' : t.lineStrong, borderWidth: done || current ? 0 : 2 }]}>
                {done && <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>✓</Text>}
                {current && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.onPrimary }} />}
              </View>
              {i < STEPS.length - 1 && <View style={{ width: 3, flex: 1, minHeight: 22, backgroundColor: i < at ? t.protected : t.line, borderRadius: 2, marginVertical: 2 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: i < STEPS.length - 1 ? 14 : 0, paddingTop: 2 }}>
              <Text style={{ color: done || current ? t.ink : t.muted, fontWeight: current ? '800' : '700', fontSize: 15 }}>{label}</Text>
              {(done || current) && <Text style={{ color: t.muted, fontSize: 13, marginTop: 1 }}>{notes[i]}</Text>}
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 28 },
  title: { fontSize: 26, fontWeight: '800', marginTop: 2, marginBottom: 2 },
  amount: { fontSize: 32, fontWeight: '800', marginTop: 14 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12, gap: 8 },
});
