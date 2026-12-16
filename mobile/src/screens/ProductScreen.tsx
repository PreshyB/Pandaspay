import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { BackBar, Button, Card, Pill, Stepper } from '../components/ui';
import { shadow, useTokens } from '../theme/tokens';
import { api, imageUrl } from '../api/client';
import type { Product } from '../api/types';
import { formatMoney } from '../lib/money';
import { addToCart, useCart, type CartLine } from '../lib/cart';

type Props = NativeStackScreenProps<RootStackParamList, 'Product'>;

/** One product: photos, price, choices, and Buy now / Add to cart always within thumb reach. */
export default function ProductScreen({ route, navigation }: Props) {
  const { slug } = route.params;
  const t = useTokens();
  const { width } = useWindowDimensions();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [variant, setVariant] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [photo, setPhoto] = useState(0);
  const cart = useCart();

  useEffect(() => {
    api
      .getProductBySlug(slug)
      .then(setProduct)
      .catch(() => setError('Product not found. Check the code and try again.'));
  }, [slug]);

  const options = product?.options ?? [];
  const totalStock = product ? (product.skus?.length ? product.skus.reduce((n, k) => n + k.stockQuantity, 0) : product.stockQuantity) : 0;
  const allChosen = options.every((o) => !!variant[o.name]);
  const chosenSku = useMemo(
    () => (product && options.length && allChosen ? product.skus?.find((k) => options.every((o) => k.attributes?.[o.name] === variant[o.name])) : undefined),
    [product, options, allChosen, variant],
  );
  // What can actually be bought with the current choices.
  const available = options.length ? (allChosen ? chosenSku?.stockQuantity ?? 0 : totalStock) : totalStock;

  // Changing the choice can leave fewer in stock than the quantity chosen.
  useEffect(() => {
    if (quantity > Math.max(1, available)) setQuantity(Math.max(1, available));
  }, [available, quantity]);

  /** A choice is greyed out when no combination that includes it (and the choices already made) has stock. */
  const valueInStock = (name: string, value: string) => {
    if (!product?.skus?.length) return true;
    return product.skus.some((k) => k.attributes?.[name] === value && options.every((o) => o.name === name || !variant[o.name] || k.attributes?.[o.name] === variant[o.name]) && k.stockQuantity > 0);
  };

  const pick = (name: string, value: string) => {
    setError(null);
    setVariant((c) => ({ ...c, [name]: c[name] === value ? '' : value }));
  };

  /** Checks the choices and builds the cart line for what is on screen. */
  function buildLine(): CartLine | null {
    if (!product) return null;
    const missing = options.filter((o) => !variant[o.name]);
    if (missing.length) {
      setError(`Choose ${missing.map((m) => m.name.toLowerCase()).join(' and ')} first.`);
      return null;
    }
    if (available < 1) {
      setError('That choice is out of stock.');
      return null;
    }
    if (quantity > available) {
      setError(`Only ${available} left of that choice.`);
      return null;
    }
    return {
      productId: product.id,
      slug: product.slug,
      title: product.title,
      priceMinor: product.priceMinor,
      currency: product.currency,
      quantity,
      variant: options.length ? variant : {},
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

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: t.paper, padding: 20 }}>
        <BackBar />
        {error ? (
          <Card tone="alert" style={{ marginTop: 12 }}>
            <Text style={{ color: t.alert, fontWeight: '700', fontSize: 16 }}>We couldn’t find that product</Text>
            <Text style={{ color: t.inkSoft, marginTop: 6, lineHeight: 21 }}>{error}</Text>
          </Card>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={t.primary} />
          </View>
        )}
      </View>
    );
  }

  const images = [...(product.images ?? [])].sort((a, b) => a.position - b.position);
  const pageW = width - 40;
  const photoH = Math.min(360, Math.round(pageW * 0.78));
  const soldOut = totalStock < 1;
  const price = BigInt(product.priceMinor);
  const total = (price * BigInt(quantity)).toString();

  const onPhotoScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / pageW));

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <BackBar />
          {cart.count > 0 && (
            <TouchableOpacity onPress={() => navigation.navigate('Cart')} style={[styles.cartPill, { backgroundColor: t.primarySoft }]} accessibilityRole="button" accessibilityLabel={`Open cart, ${cart.count} items`}>
              <Text style={{ color: t.primary, fontWeight: '800', fontSize: 14 }}>Cart · {cart.count}</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.gallery, shadow.soft, { height: photoH, backgroundColor: t.primarySoft }]}>
          {images.length ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onPhotoScroll} scrollEventThrottle={16}>
              {images.map((im) => (
                <Image key={im.id} source={{ uri: imageUrl(im.id) }} style={{ width: pageW, height: photoH }} resizeMode="cover" accessibilityLabel={product.title} />
              ))}
            </ScrollView>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.primary, fontSize: 64, fontWeight: '800' }}>{product.title.slice(0, 1).toUpperCase()}</Text>
              <Text style={{ color: t.muted, marginTop: 4 }}>No photo yet</Text>
            </View>
          )}
          {images.length > 1 && (
            <View style={[styles.count, { backgroundColor: 'rgba(23,19,44,0.7)' }]}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>
                {Math.min(photo + 1, images.length)} / {images.length}
              </Text>
            </View>
          )}
        </View>

        <Text style={[styles.title, { color: t.ink }]}>{product.title}</Text>
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: t.ink }]}>{formatMoney(product.priceMinor, product.currency)}</Text>
          {soldOut ? <Pill text="Sold out" tone="alert" /> : totalStock <= 5 ? <Pill text={`Only ${totalStock} left`} tone="amber" /> : <Pill text="In stock" />}
        </View>

        <Card tone="protected" style={{ marginTop: 16 }}>
          <Text style={{ color: t.protected, fontWeight: '800', fontSize: 15, marginBottom: 8 }}>Protected by PayTight</Text>
          {['Your payment is held until you confirm delivery', 'Something wrong? Report it before the window ends', 'The seller is only paid after delivery'].map((line) => (
            <View key={line} style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
              <Text style={{ color: t.protected, fontWeight: '800' }}>✓</Text>
              <Text style={{ color: t.inkSoft, flex: 1, lineHeight: 20, fontSize: 14 }}>{line}</Text>
            </View>
          ))}
        </Card>

        {!!product.description && (
          <View style={{ marginTop: 6, marginBottom: 6 }}>
            <Text style={[styles.h, { color: t.ink }]}>About this item</Text>
            <Text style={{ color: t.inkSoft, fontSize: 15, lineHeight: 23 }}>{product.description}</Text>
          </View>
        )}

        {!soldOut && (
          <View style={{ marginTop: 14 }}>
            {options.map((o) => (
              <View key={o.name} style={{ marginBottom: 18 }}>
                <Text style={[styles.h, { color: t.ink }]}>
                  {o.name}
                  {variant[o.name] ? <Text style={{ color: t.muted, fontWeight: '600' }}>  ·  {variant[o.name]}</Text> : null}
                </Text>
                <View style={styles.chips}>
                  {o.values.map((v) => {
                    const on = variant[o.name] === v;
                    const ok = valueInStock(o.name, v);
                    return (
                      <TouchableOpacity
                        key={v}
                        disabled={!ok}
                        onPress={() => pick(o.name, v)}
                        style={[styles.chip, { borderColor: on ? t.primary : t.lineStrong, backgroundColor: on ? t.primarySoft : t.surface, borderWidth: on ? 2 : 1, opacity: ok ? 1 : 0.4 }]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on, disabled: !ok }}
                        accessibilityLabel={`${o.name} ${v}${ok ? '' : ', out of stock'}`}
                      >
                        <Text style={{ color: on ? t.primary : t.ink, fontWeight: on ? '800' : '600', fontSize: 15, textDecorationLine: ok ? 'none' : 'line-through' }}>{v}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}

            <View style={styles.qtyRow}>
              <View>
                <Text style={[styles.h, { color: t.ink, marginBottom: 0 }]}>Quantity</Text>
                {options.length > 0 && allChosen && <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{available} available</Text>}
              </View>
              <Stepper value={quantity} onChange={(n) => { setError(null); setQuantity(n); }} min={1} max={Math.max(1, available)} />
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>
        {error && (
          <View style={[styles.err, { backgroundColor: t.alertSoft }]} accessibilityRole="alert">
            <Text style={{ color: t.alert, fontWeight: '600', lineHeight: 19 }}>{error}</Text>
          </View>
        )}
        {soldOut ? (
          <Text style={{ color: t.muted, textAlign: 'center', paddingVertical: 12, fontWeight: '600' }}>This item is sold out right now.</Text>
        ) : (
          <>
            <View style={styles.totalRow}>
              <Text style={{ color: t.inkSoft }}>Total{quantity > 1 ? ` for ${quantity}` : ''}</Text>
              <Text style={{ color: t.ink, fontWeight: '800', fontSize: 20 }}>{formatMoney(total, product.currency)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title={added ? '✓ Added' : 'Add to cart'} variant="secondary" onPress={handleAddToCart} style={{ flex: 1 }} />
              <Button title="Buy now" onPress={handleBuyNow} style={{ flex: 1.3 }} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 24 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  cartPill: { minHeight: 40, borderRadius: 999, paddingHorizontal: 14, justifyContent: 'center' },
  gallery: { borderRadius: 24, overflow: 'hidden', marginBottom: 18 },
  count: { position: 'absolute', right: 12, bottom: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  price: { fontSize: 26, fontWeight: '800' },
  h: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { minHeight: 46, minWidth: 56, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  err: { borderRadius: 12, padding: 10, marginBottom: 10 },
});
