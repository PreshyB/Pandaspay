import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { SellerDelivery } from '../api/types';
import { BackBar, Button, Card, ChoiceRow, Field, Row, SectionHead } from '../components/ui';
import { lineKey, removeLines, useCart } from '../lib/cart';
import { feeLabel, isSameCity, isWithinState, optionLabel } from '../lib/delivery';
import { formatMoney } from '../lib/money';
import { PAY_METHODS, type PaymentMethod } from '../lib/payment';
import { NIGERIAN_STATES } from '../lib/states';
import { useAccount } from '../lib/useDevIdentity';
import type { RootStackParamList } from '../navigation';
import { shadow, useTokens } from '../theme/tokens';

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
  const hint = !addressOk ? 'Fill in your delivery address to continue.' : !chosen && !sellerHasNoDelivery ? (zoneOptions.length ? 'Choose how you want it delivered.' : 'This seller can’t deliver to that state yet.') : null;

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
      <View style={{ flex: 1, backgroundColor: t.paper, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const showBar = !!user && lines.length > 0;
  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Checkout</Text>
        {lines.length > 0 && <Text style={{ color: t.muted, marginBottom: 18 }}>{itemCount} item{itemCount === 1 ? '' : 's'} · one seller</Text>}

        {lines.length === 0 && (
          <Card>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>Nothing to check out</Text>
            <Text style={{ color: t.inkSoft, marginTop: 6, marginBottom: 14, lineHeight: 21 }}>Go back to your cart and choose an order.</Text>
            <Button title="Back to cart" variant="soft" onPress={() => navigation.goBack()} />
          </Card>
        )}

        {!user && lines.length > 0 && (
          <Card>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>Log in to place this order</Text>
            <Text style={{ color: t.inkSoft, marginTop: 6, marginBottom: 14, lineHeight: 21 }}>Your cart is kept while you log in or create an account.</Text>
            <Button title="Log in or create account" onPress={() => navigation.navigate('SignIn')} />
          </Card>
        )}

        {user && lines.length > 0 && (
          <>
            <Card>
              {lines.map((l, i) => (
                <View key={lineKey(l)} style={[styles.itemRow, i < lines.length - 1 && { marginBottom: 10 }]}>
                  <View style={[styles.thumb, { backgroundColor: t.primarySoft }]}>
                    <Text style={{ color: t.primary, fontWeight: '800' }}>{l.title.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.ink, fontWeight: '700' }} numberOfLines={1}>{l.title}</Text>
                    <Text style={{ color: t.muted, fontSize: 13 }}>
                      Qty {l.quantity}
                      {Object.values(l.variant).filter(Boolean).length ? ` · ${Object.values(l.variant).filter(Boolean).join(' · ')}` : ''}
                    </Text>
                  </View>
                  <Text style={{ color: t.ink, fontWeight: '700' }}>{formatMoney((BigInt(l.priceMinor) * BigInt(l.quantity)).toString(), l.currency)}</Text>
                </View>
              ))}
            </Card>

            <SectionHead step={1} title="Delivery address" hint="Where the seller should send your order." />
            <Card>
              <Field label="Recipient name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
              <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" hint="The rider may call this number." />
              <Field label="Street address" value={street} onChangeText={setStreet} autoComplete="street-address" textContentType="fullStreetAddress" />
              <Field label="City" value={city} onChangeText={setCity} />
              <Field label="State" value={state} onChangeText={setState} autoCorrect={false} placeholder="Start typing, e.g. Lagos" error={!!state.trim() && !stateOk && stateMatches.length === 0 ? 'We don’t recognise that state.' : null} />
              {stateMatches.length > 0 && (
                <View style={styles.suggestRow}>
                  {stateMatches.map((s) => (
                    <TouchableOpacity key={s} style={[styles.suggest, { backgroundColor: t.primarySoft }]} onPress={() => setState(s)} accessibilityRole="button" accessibilityLabel={`Use ${s}`}>
                      <Text style={{ color: t.primary, fontWeight: '700' }}>{s}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Field label="Landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="Near the market gate" />
            </Card>

            <SectionHead step={2} title="Delivery" />
            <View accessibilityRole="radiogroup">
              {sellerHasNoDelivery ? (
                <Card tone="amber">
                  <Text style={{ color: t.ink, lineHeight: 21 }}>This seller hasn’t set delivery options yet. You can still order, then agree delivery with them.</Text>
                </Card>
              ) : !stateOk ? (
                <Card>
                  <Text style={{ color: t.muted, lineHeight: 21 }}>Enter your state above to see delivery options.</Text>
                </Card>
              ) : zoneOptions.length === 0 ? (
                <Card tone="alert">
                  <Text style={{ color: t.alert, fontWeight: '700' }}>This seller doesn’t deliver to {state} yet.</Text>
                </Card>
              ) : (
                zoneOptions.map((o) => <ChoiceRow key={o.id} title={optionLabel(o, delivery.storeState)} right={feeLabel(o.feeMinor, currency)} selected={optionId === o.id} onPress={() => setOptionId(o.id)} />)
              )}
            </View>

            <View style={{ height: 8 }} />
            <SectionHead step={3} title="Payment" />
            <View accessibilityRole="radiogroup">
              {PAY_METHODS.map((m) => (
                <ChoiceRow key={m.id} title={m.label} sub={m.hint} selected={method === m.id} onPress={() => setMethod(m.id)} />
              ))}
            </View>

            <View style={{ height: 8 }} />
            <SectionHead title="Order summary" />
            <Card>
              <Row label="Items" value={formatMoney(subtotal.toString(), currency)} />
              <Row label="Delivery" value={chosen ? feeLabel(chosen.feeMinor, currency) : sellerHasNoDelivery ? 'Agree with seller' : '—'} tone={chosen ? undefined : 'muted'} />
              <Row label={`PayTight protection (${buyerFeeBps / 100}%)`} value={formatMoney(protectionFee.toString(), currency)} />
              <View style={{ height: 1, backgroundColor: t.line, marginVertical: 8 }} />
              <Row label="Total" value={formatMoney(total.toString(), currency)} strong />
              <Text style={{ color: t.muted, fontSize: 12, lineHeight: 18 }}>PayTight confirms the final amount when you place the order.</Text>
            </Card>
            <Card tone="protected">
              <Text style={{ color: t.protected, fontWeight: '800', marginBottom: 4 }}>Your money stays protected</Text>
              <Text style={{ color: t.inkSoft, lineHeight: 20, fontSize: 14 }}>It’s held under PayTight’s protection terms until you confirm delivery. Protection doesn’t cover every case.</Text>
            </Card>
          </>
        )}
      </ScrollView>

      {showBar && (
        <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>
          {error && (
            <View style={[styles.err, { backgroundColor: t.alertSoft }]} accessibilityRole="alert">
              <Text style={{ color: t.alert, fontWeight: '600', lineHeight: 19 }}>{error}</Text>
            </View>
          )}
          {!error && hint && <Text style={{ color: t.muted, fontSize: 13, marginBottom: 10 }}>{hint}</Text>}
          <View style={styles.barRow}>
            <View>
              <Text style={{ color: t.muted, fontSize: 12 }}>Total</Text>
              <Text style={{ color: t.ink, fontWeight: '800', fontSize: 20 }}>{formatMoney(total.toString(), currency)}</Text>
            </View>
            <Button title="Place order" busy={busy} disabled={!ready} onPress={place} style={{ flex: 1, marginLeft: 16 }} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 28 },
  title: { fontSize: 30, fontWeight: '800', marginTop: 2 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4, marginBottom: 14 },
  suggest: { minHeight: 40, borderRadius: 999, paddingHorizontal: 14, justifyContent: 'center' },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  barRow: { flexDirection: 'row', alignItems: 'center' },
  err: { borderRadius: 12, padding: 10, marginBottom: 10 },
});
