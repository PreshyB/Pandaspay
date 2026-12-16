import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { lineKey, removeLines, setQuantity, useCart, type CartLine } from '../lib/cart';
import { formatMoney } from '../lib/money';
import type { RootStackParamList } from '../navigation';
import { BackBar, Button, Card, Row, Stepper } from '../components/ui';
import { shadow, useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Cart'>;

/** Items waiting to be bought. An order is always with one seller, so the cart is grouped by seller. */
export default function CartScreen({ navigation }: Props) {
  const t = useTokens();
  const { lines, count } = useCart();
  const bySeller = lines.reduce<Record<string, CartLine[]>>((acc, l) => ({ ...acc, [l.sellerId]: [...(acc[l.sellerId] ?? []), l] }), {});
  const groups = Object.entries(bySeller);
  const single = groups.length === 1;
  const sum = (items: CartLine[]) => items.reduce((n, l) => n + BigInt(l.priceMinor) * BigInt(l.quantity), BigInt(0));
  const checkout = (sellerId: string) => navigation.navigate('Checkout', { sellerId, source: 'cart' });

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Your cart</Text>
        <Text style={{ color: t.muted, marginBottom: 18 }}>{count === 0 ? 'Nothing here yet' : `${count} item${count === 1 ? '' : 's'}`}</Text>

        {groups.length === 0 && (
          <View style={styles.empty}>
            <View style={[styles.emptyArt, { backgroundColor: t.primarySoft }]}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 28, height: 24, borderWidth: 4, borderColor: t.primary, borderBottomWidth: 0, borderTopLeftRadius: 14, borderTopRightRadius: 14, marginBottom: -8 }} />
                <View style={{ width: 58, height: 46, borderRadius: 13, backgroundColor: t.primary }} />
              </View>
            </View>
            <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', marginTop: 18 }}>Your cart is empty</Text>
            <Text style={{ color: t.inkSoft, textAlign: 'center', lineHeight: 22, marginTop: 8, marginBottom: 22, paddingHorizontal: 12 }}>
              Open a seller’s product code or link, then tap “Add to cart”.
            </Text>
            <Button title="Keep shopping" variant="soft" onPress={() => navigation.goBack()} style={{ alignSelf: 'stretch' }} />
          </View>
        )}

        {groups.map(([sellerId, items], gi) => (
          <Card key={sellerId}>
            {!single && (
              <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 12 }}>
                ORDER {gi + 1} · ONE SELLER
              </Text>
            )}
            {items.map((l, i) => {
              const key = lineKey(l);
              const variantText = Object.values(l.variant).filter(Boolean).join(' · ');
              return (
                <View key={key} style={[styles.line, i < items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}>
                  <View style={[styles.thumb, { backgroundColor: t.primarySoft }]}>
                    <Text style={{ color: t.primary, fontWeight: '800', fontSize: 20 }}>{l.title.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16, lineHeight: 21 }} numberOfLines={2}>{l.title}</Text>
                    {variantText ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{variantText}</Text> : null}
                    <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16, marginTop: 4 }}>{formatMoney((BigInt(l.priceMinor) * BigInt(l.quantity)).toString(), l.currency)}</Text>
                    <View style={styles.lineFoot}>
                      <Stepper value={l.quantity} onChange={(n) => setQuantity(key, n)} min={1} max={l.maxQty ?? 99} />
                      <TouchableOpacity onPress={() => removeLines([key])} style={styles.remove} accessibilityRole="button" accessibilityLabel={`Remove ${l.title}`}>
                        <Text style={{ color: t.alert, fontWeight: '700', fontSize: 14 }}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}

            <View style={[styles.sum, { borderColor: t.line }]}>
              <Row label="Items" value={formatMoney(sum(items).toString(), items[0].currency)} />
              <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Delivery and PayTight’s protection fee are added at checkout.</Text>
              {!single && <Button title="Checkout this order" onPress={() => checkout(sellerId)} style={{ marginTop: 14 }} />}
            </View>
          </Card>
        ))}
      </ScrollView>

      {single && (
        <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>
          <View style={styles.barRow}>
            <Text style={{ color: t.inkSoft }}>Items subtotal</Text>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 20 }}>{formatMoney(sum(groups[0][1]).toString(), groups[0][1][0].currency)}</Text>
          </View>
          <Button title="Checkout" onPress={() => checkout(groups[0][0])} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 28 },
  title: { fontSize: 30, fontWeight: '800', marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 36 },
  emptyArt: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', gap: 14, paddingBottom: 16, marginBottom: 16 },
  thumb: { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  lineFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  remove: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  sum: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14, marginTop: 2 },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  barRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
});
