import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { BackBar } from '../components/ui';
import { useTokens } from '../theme/tokens';
import { api, imageUrl } from '../api/client';
import type { Product } from '../api/types';
import { formatMoney } from '../lib/money';
import { addToCart, useCart, type CartLine } from '../lib/cart';

type Props = NativeStackScreenProps<RootStackParamList, 'Product'>;

export default function ProductScreen({ route, navigation }: Props) {
  const { slug } = route.params;
  const t = useTokens();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const cart = useCart();

  const [variant, setVariant] = useState<Record<string, string>>({});

  useEffect(() => {
    api
      .getProductBySlug(slug)
      .then(setProduct)
      .catch(() => setError('Product not found — check the code and try again.'));
  }, [slug]);

  /** Checks the choices and builds the cart line for what is on screen. */
  function buildLine(): CartLine | null {
    if (!product) return null;
    const missing = (product.options ?? []).filter((o) => !variant[o.name]);
    if (missing.length) {
      setError(`Choose: ${missing.map((m) => m.name).join(', ')}`);
      return null;
    }
    const chosen = product.options?.length ? variant : {};
    const sku = product.skus?.find((k) => (product.options ?? []).every((o) => k.attributes?.[o.name] === chosen[o.name]));
    const available = sku ? sku.stockQuantity : product.skus?.length ? 0 : product.stockQuantity;
    const wanted = Math.max(1, Number(quantity) || 1);
    if (available < 1) {
      setError('That choice is out of stock.');
      return null;
    }
    if (wanted > available) {
      setError(`Only ${available} left of that choice.`);
      return null;
    }
    return {
      productId: product.id,
      slug: product.slug,
      title: product.title,
      priceMinor: product.priceMinor,
      currency: product.currency,
      quantity: wanted,
      variant: chosen,
      sellerId: product.sellerId,
      maxQty: available,
    };
  }

  function handleAddToCart() {
    setError(null);
    const line = buildLine();
    if (!line) return;
    addToCart(line);
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  function handleBuyNow() {
    setError(null);
    const line = buildLine();
    if (!line) return;
    navigation.navigate('Checkout', { sellerId: line.sellerId, source: 'now', lines: [line] });
  }

  if (error && !product) {
    return (
      <View style={[styles.container, { backgroundColor: t.paper }]}>
        <Text style={{ color: t.alert }}>{error}</Text>
      </View>
    );
  }
  if (!product) {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: t.paper }]}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <BackBar />
      {product.images?.length ? (
        <Image
          source={{ uri: imageUrl([...product.images].sort((a, b) => a.position - b.position)[0].id) }}
          style={styles.photo}
          resizeMode="cover"
          accessibilityLabel={product.title}
        />
      ) : null}
      <Text style={[styles.title, { color: t.ink }]}>{product.title}</Text>
      <Text style={[styles.body, { color: t.inkSoft }]}>{product.description || 'No description provided.'}</Text>

      <View style={[styles.protection, { backgroundColor: t.protectedSoft }]}>
        <Text style={[styles.protectionTitle, { color: t.protected }]}>Payment protection</Text>
        <Text style={[styles.protectionBody, { color: t.inkSoft }]}>
          Your payment stays protected under the order terms while you wait for delivery.
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: t.ink }]}>{formatMoney(product.priceMinor, product.currency)}</Text>
          <Text style={{ color: t.muted }}>{product.skus?.length ? product.skus.reduce((n, k) => n + k.stockQuantity, 0) : product.stockQuantity} in stock</Text>
        </View>

        <Text style={[styles.label, { color: t.muted }]}>Quantity</Text>
        <TextInput
          style={[styles.input, { borderColor: t.lineStrong, color: t.ink }]}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
        />

        {(product.options ?? []).map((o) => (
          <View key={o.name} style={{ marginBottom: 8 }}>
            <Text style={[styles.label, { color: t.muted }]}>{o.name}</Text>
            <View style={styles.chips}>
              {o.values.map((v) => {
                const on = variant[o.name] === v;
                return (
                  <TouchableOpacity key={v} onPress={() => setVariant((c) => ({ ...c, [o.name]: v }))} style={[styles.chip, { borderColor: on ? t.primary : t.lineStrong, backgroundColor: on ? t.primarySoft : 'transparent' }]}>
                    <Text style={{ color: on ? t.primary : t.ink }}>{v}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}

        <TouchableOpacity style={[styles.button, { backgroundColor: t.primary }]} onPress={handleBuyNow}>
          <Text style={styles.buttonText}>Buy now — payment protected</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, { borderWidth: 1.5, borderColor: t.primary, marginTop: 10 }]} onPress={handleAddToCart}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>{added ? '✓ Added to your cart' : 'Add to cart'}</Text>
        </TouchableOpacity>
        {cart.count > 0 && (
          <TouchableOpacity onPress={() => navigation.navigate('Cart')} style={{ marginTop: 10 }}>
            <Text style={{ color: t.primary, textAlign: 'center' }}>View cart ({cart.count})</Text>
          </TouchableOpacity>
        )}
        <Text style={[styles.muted, { color: t.muted }]}>
          Your payment is protected until delivery is confirmed.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 8 },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  method: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  photo: { width: '100%', height: 240, borderRadius: 16, marginBottom: 16, backgroundColor: '#ddd' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  center: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 21, marginBottom: 18 },
  protection: { borderRadius: 12, padding: 14, marginBottom: 14 },
  protectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  protectionBody: { fontSize: 13, lineHeight: 19 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 },
  price: { fontSize: 20, fontWeight: '600' },
  label: { fontSize: 13, marginBottom: 6, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 12 },
  button: { borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 15 },
  muted: { fontSize: 13, marginTop: 10 },
});
