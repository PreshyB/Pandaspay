import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { lineKey, removeLines, setQuantity, useCart, type CartLine } from '../lib/cart';
import { formatMoney } from '../lib/money';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Cart'>;

/** Items waiting to be bought. An order is always with one seller, so the cart is grouped by seller. */
export default function CartScreen({ navigation }: Props) {
  const t = useTokens();
  const { lines } = useCart();
  const bySeller = lines.reduce<Record<string, CartLine[]>>((acc, l) => ({ ...acc, [l.sellerId]: [...(acc[l.sellerId] ?? []), l] }), {});
  const groups = Object.entries(bySeller);

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page}>
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={{ color: t.primary, marginBottom: 12 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={[styles.title, { color: t.ink }]}>Your cart</Text>

      {groups.length === 0 && (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Text style={{ color: t.inkSoft, lineHeight: 21 }}>Your cart is empty. Open a seller's product code and tap "Add to cart".</Text>
        </View>
      )}

      {groups.map(([sellerId, items], gi) => {
        const subtotal = items.reduce((n, l) => n + BigInt(l.priceMinor) * BigInt(l.quantity), BigInt(0));
        return (
          <View key={sellerId} style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
            {groups.length > 1 && <Text style={{ color: t.muted, fontSize: 12, marginBottom: 8 }}>ORDER {gi + 1} · ONE SELLER</Text>}
            {items.map((l) => {
              const key = lineKey(l);
              const variantText = Object.values(l.variant).join(' / ');
              return (
                <View key={key} style={[styles.line, { borderColor: t.line }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.ink, fontWeight: '600' }}>{l.title}</Text>
                    {variantText ? <Text style={{ color: t.muted, fontSize: 13 }}>{variantText}</Text> : null}
                    <Text style={{ color: t.inkSoft, marginTop: 2 }}>{formatMoney((BigInt(l.priceMinor) * BigInt(l.quantity)).toString(), l.currency)}</Text>
                    <TouchableOpacity onPress={() => removeLines([key])}>
                      <Text style={{ color: t.alert, fontSize: 13, marginTop: 4 }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.qty}>
                    <TouchableOpacity style={[styles.qBtn, { borderColor: t.lineStrong }]} onPress={() => setQuantity(key, l.quantity - 1)} accessibilityLabel="One fewer">
                      <Text style={{ color: t.ink }}>−</Text>
                    </TouchableOpacity>
                    <Text style={{ color: t.ink, minWidth: 22, textAlign: 'center' }}>{l.quantity}</Text>
                    <TouchableOpacity style={[styles.qBtn, { borderColor: t.lineStrong }]} onPress={() => setQuantity(key, l.quantity + 1)} accessibilityLabel="One more">
                      <Text style={{ color: t.ink }}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            <View style={styles.sumRow}>
              <Text style={{ color: t.inkSoft }}>Items</Text>
              <Text style={{ color: t.ink, fontWeight: '700' }}>{formatMoney(subtotal.toString(), items[0].currency)}</Text>
            </View>
            <Text style={{ color: t.muted, fontSize: 12, marginBottom: 10 }}>Delivery and PayTight's protection fee are added at checkout.</Text>
            <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary }]} onPress={() => navigation.navigate('Checkout', { sellerId, source: 'cart' })}>
              <Text style={styles.btnText}>Checkout</Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 },
  line: { flexDirection: 'row', gap: 12, paddingBottom: 12, marginBottom: 12, borderBottomWidth: 1 },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qBtn: { width: 32, height: 32, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  btn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
