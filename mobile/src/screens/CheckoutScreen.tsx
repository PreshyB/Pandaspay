import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { SellerDelivery } from '../api/types';
import { Button, Field } from '../components/ui';
import { lineKey, removeLines, useCart } from '../lib/cart';
import { feeLabel, isSameCity, isWithinState, optionLabel } from '../lib/delivery';
import { formatMoney } from '../lib/money';
import { PAY_METHODS, type PaymentMethod } from '../lib/payment';
import { NIGERIAN_STATES } from '../lib/states';
import { useAccount } from '../lib/useDevIdentity';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

/** Address, delivery, payment method and the full amount, then place the order. One order is always with one seller. */
export default function CheckoutScreen({ route, navigation }: Props) {
  const { sellerId, source, lines: given } = route.params;
  const t = useTokens();
  const { user, loading } = useAccount();
  const cart = useCart();
  const lines = source === 'cart' ? cart.lines.filter((l) => l.sellerId === sellerId) : given ?? [];

  const [delivery, setDelivery] = useState<SellerDelivery | null>(null);
  const [buyerFeeBps, setBuyerFeeBps] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [landmark, setLandmark] = useState('');
  const [optionId, setOptionId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getSellerDelivery(sellerId).then(setDelivery).catch(() => setDelivery({ storeState: null, storeCity: null, options: [] }));
    api.getPublicConfig().then((c) => setBuyerFeeBps(c.buyerFeeBps)).catch(() => undefined);
  }, [sellerId]);
  useEffect(() => {
    if (user) setName((n) => n || user.fullName);
  }, [user]);

  const stateMatches = useMemo(() => {
    const q = state.trim().toLowerCase();
    if (!q || NIGERIAN_STATES.some((s) => s.toLowerCase() === q)) return [];
    return NIGERIAN_STATES.filter((s) => s.toLowerCase().includes(q)).slice(0, 5);
  }, [state]);
  const stateOk = NIGERIAN_STATES.some((s) => s.toLowerCase() === state.trim().toLowerCase());

  const active = delivery?.options.filter((o) => o.isActive) ?? [];
  const inZone = (z: string) => active.filter((o) => o.zone === z);
  const within = stateOk ? isWithinState(state, delivery?.storeState ?? null) : false;
  const sameCity = stateOk && city.trim() ? isSameCity(state, city, delivery?.storeState ?? null, delivery?.storeCity ?? null) : false;
  const zoneOptions = !stateOk ? [] : sameCity && inZone('SAME_CITY').length > 0 ? inZone('SAME_CITY') : inZone(within ? 'WITHIN_STATE' : 'OUTSIDE_STATE');
  const chosen = zoneOptions.find((o) => o.id === optionId) ?? null;
  const sellerHasNoDelivery = delivery !== null && active.length === 0;

  const currency = lines[0]?.currency ?? 'NGN';
  const subtotal = lines.reduce((n, l) => n + BigInt(l.priceMinor) * BigInt(l.quantity), BigInt(0));
  const deliveryFee = chosen ? BigInt(chosen.feeMinor) : BigInt(0);
  // An estimate; the server works out the real fee when the order is placed.
  const protectionFee = (subtotal * BigInt(buyerFeeBps) + BigInt(5000)) / BigInt(10000);
  const total = subtotal + deliveryFee + protectionFee;

  const addressOk = name.trim().length >= 2 && phone.trim().length >= 7 && street.trim().length >= 3 && city.trim().length >= 2 && stateOk;
  const ready = lines.length > 0 && addressOk && (!!chosen || sellerHasNoDelivery);

  async function place() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const { order } = await api.createOrder({
        buyerId: user.id,
        sellerId,
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, variant: Object.keys(l.variant).length ? l.variant : undefined })),
        deliveryOptionId: chosen?.id,
        deliveryAddress: { recipientName: name.trim(), phone: phone.trim(), street: street.trim(), city: city.trim(), state: state.trim(), landmark: landmark.trim() },
        paymentMethod: method,
      });
      if (source === 'cart') removeLines(lines.map((l) => lineKey(l)));
      navigation.replace('Payment', { orderId: order.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place the order. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading || delivery === null) {
    return (
      <View style={[styles.page, { backgroundColor: t.paper, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  const card = { backgroundColor: t.surface, borderColor: t.line };
  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={{ color: t.primary, marginBottom: 12 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={[styles.title, { color: t.ink }]}>Checkout</Text>

      {lines.length === 0 && (
        <View style={[styles.card, card]}>
          <Text style={{ color: t.inkSoft }}>There is nothing to check out here. Go back to your cart.</Text>
        </View>
      )}

      {!user && lines.length > 0 && (
        <View style={[styles.card, card]}>
          <Text style={{ color: t.inkSoft, marginBottom: 12, lineHeight: 21 }}>Sign in or create an account to place this order. Your cart is kept.</Text>
          <Button title="Sign in" onPress={() => navigation.navigate('SignIn')} />
        </View>
      )}

      {user && lines.length > 0 && (
        <>
          <View style={[styles.card, card]}>
            <Text style={[styles.h, { color: t.ink }]}>Your items</Text>
            {lines.map((l) => (
              <View key={lineKey(l)} style={styles.row}>
                <Text style={{ color: t.inkSoft, flex: 1 }}>
                  {l.quantity} × {l.title}
                  {Object.keys(l.variant).length ? ` (${Object.values(l.variant).join(' / ')})` : ''}
                </Text>
                <Text style={{ color: t.ink }}>{formatMoney((BigInt(l.priceMinor) * BigInt(l.quantity)).toString(), l.currency)}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.card, card]}>
            <Text style={[styles.h, { color: t.ink }]}>Where should it go?</Text>
            <Field label="Recipient name" value={name} onChangeText={setName} />
            <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Field label="Street address" value={street} onChangeText={setStreet} />
            <Field label="City" value={city} onChangeText={setCity} />
            <Field label="State" value={state} onChangeText={setState} autoCorrect={false} placeholder="Start typing, e.g. Lagos" />
            {stateMatches.length > 0 && (
              <View style={{ marginTop: -6, marginBottom: 10 }}>
                {stateMatches.map((s) => (
                  <TouchableOpacity key={s} style={[styles.suggest, { borderColor: t.line }]} onPress={() => setState(s)}>
                    <Text style={{ color: t.primary }}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <Field label="Landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="Near the market gate" />
          </View>

          <View style={[styles.card, card]}>
            <Text style={[styles.h, { color: t.ink }]}>Delivery</Text>
            {sellerHasNoDelivery ? (
              <Text style={{ color: t.muted, lineHeight: 20 }}>This seller has not set delivery options yet. You can still order, then agree delivery with them.</Text>
            ) : !stateOk ? (
              <Text style={{ color: t.muted }}>Choose your state to see delivery options.</Text>
            ) : zoneOptions.length === 0 ? (
              <Text style={{ color: t.alert }}>This seller does not deliver to {state} yet.</Text>
            ) : (
              zoneOptions.map((o) => (
                <TouchableOpacity key={o.id} onPress={() => setOptionId(o.id)} style={[styles.opt, { borderColor: optionId === o.id ? t.primary : t.lineStrong, backgroundColor: optionId === o.id ? t.primarySoft : 'transparent' }]}>
                  <Text style={{ color: t.ink, fontWeight: '600' }}>{optionLabel(o, delivery.storeState)}</Text>
                  <Text style={{ color: t.muted, fontSize: 13 }}>{feeLabel(o.feeMinor, currency)}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          <View style={[styles.card, card]}>
            <Text style={[styles.h, { color: t.ink }]}>How would you like to pay?</Text>
            {PAY_METHODS.map((m) => (
              <TouchableOpacity key={m.id} onPress={() => setMethod(m.id)} style={[styles.opt, { borderColor: method === m.id ? t.primary : t.lineStrong, backgroundColor: method === m.id ? t.primarySoft : 'transparent' }]}>
                <Text style={{ color: t.ink, fontWeight: '600' }}>{m.label}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>{m.hint}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.card, card]}>
            <View style={styles.row}><Text style={{ color: t.inkSoft }}>Items</Text><Text style={{ color: t.ink }}>{formatMoney(subtotal.toString(), currency)}</Text></View>
            <View style={styles.row}><Text style={{ color: t.inkSoft }}>Delivery</Text><Text style={{ color: t.ink }}>{chosen ? feeLabel(chosen.feeMinor, currency) : sellerHasNoDelivery ? 'Agree with seller' : 'Choose above'}</Text></View>
            <View style={styles.row}><Text style={{ color: t.inkSoft }}>PayTight protection ({buyerFeeBps / 100}%)</Text><Text style={{ color: t.ink }}>{formatMoney(protectionFee.toString(), currency)}</Text></View>
            <View style={[styles.row, { marginTop: 6 }]}><Text style={{ color: t.ink, fontWeight: '700' }}>Total</Text><Text style={{ color: t.ink, fontWeight: '700', fontSize: 18 }}>{formatMoney(total.toString(), currency)}</Text></View>
            <Text style={{ color: t.muted, fontSize: 12, marginTop: 6 }}>The final amount is worked out by PayTight when you place the order.</Text>
            {error && <Text style={{ color: t.alert, marginTop: 10 }}>{error}</Text>}
            <View style={{ marginTop: 12 }}>
              <Button title="Place order and pay" busy={busy} disabled={!ready} onPress={place} />
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 },
  h: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 6 },
  opt: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  suggest: { borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 4 },
});
