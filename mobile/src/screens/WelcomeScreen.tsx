import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { shadow, useTokens } from '../theme/tokens';
import ThemeFab from '../components/ThemeFab';
import { Button, LinkButton } from '../components/ui';
import { DeliverArt, PayArt, ShipArt } from '../components/illustrations';
import { api, imageUrl } from '../api/client';
import { formatMoney } from '../lib/money';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;
type Featured = Awaited<ReturnType<typeof api.getFeatured>>[number];

type Slide =
  | { kind: 'product'; product: Featured }
  | { kind: 'how'; n: number; title: string; body: string; Art: ComponentType<{ k?: number }>; tint: 'primary' | 'green' }
  | { kind: 'sell' };

const HOW: Extract<Slide, { kind: 'how' }>[] = [
  { kind: 'how', n: 1, title: 'Pay into protection', body: 'Your payment is held under PayTight’s protection terms, not sent straight to the seller.', Art: PayArt, tint: 'primary' },
  { kind: 'how', n: 2, title: 'The seller ships', body: 'They see the order is paid, so they ship with confidence and you can follow along.', Art: ShipArt, tint: 'green' },
  { kind: 'how', n: 3, title: 'Confirm delivery', body: 'Once it arrives and the protection window ends, the seller is paid.', Art: DeliverArt, tint: 'green' },
];

/** Real listings with the how-it-works steps woven in between. No invented products. */
function buildSlides(products: Featured[]): Slide[] {
  const out: Slide[] = [];
  const queue = [...products];
  for (const h of HOW) {
    const p = queue.shift();
    if (p) out.push({ kind: 'product', product: p });
    out.push(h);
  }
  for (const p of queue) out.push({ kind: 'product', product: p });
  if (!products.length) out.push({ kind: 'sell' });
  return out;
}

const ADVANCE_MS = 3600;
const GAP = 12;
const CARD_H = 276;
const ART_H = 150;

/**
 * The signed-out home (every launch after the first). A sliding showcase of real listings and how
 * it works, with Create account and Log in pinned to the bottom where a thumb can reach them.
 */
export default function WelcomeScreen({ navigation }: Props) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [featured, setFeatured] = useState<Featured[]>([]);
  const slides = useMemo(() => buildSlides(featured), [featured]);
  const [index, setIndex] = useState(0);
  const [barH, setBarH] = useState(170);
  const [codeOpen, setCodeOpen] = useState(false);
  const [slug, setSlug] = useState('');
  const scroller = useRef<ScrollView>(null);
  const dragging = useRef(false);
  const indexRef = useRef(0);

  const cardW = width - 56; // 20px gutter plus a peek of the next card
  const step = cardW + GAP;

  useEffect(() => {
    let live = true;
    api
      .getFeatured(8)
      .then((r) => live && setFeatured(r))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // Slide by itself; pause while the person is dragging.
  useEffect(() => {
    const id = setInterval(() => {
      if (dragging.current) return;
      const n = (indexRef.current + 1) % slides.length;
      indexRef.current = n;
      setIndex(n);
      scroller.current?.scrollTo({ x: n * step, animated: true });
    }, ADVANCE_MS);
    return () => clearInterval(id);
  }, [step, slides.length]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    dragging.current = false;
    const i = Math.max(0, Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    indexRef.current = i;
    setIndex(i);
  };

  const openCode = () => {
    const s = slug.trim();
    if (!s) return;
    setCodeOpen(false);
    navigation.navigate('Product', { slug: s });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <ScrollView contentContainerStyle={{ paddingBottom: barH + 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={[styles.mark, { backgroundColor: t.primary }]}>
            <Text style={styles.markP}>P</Text>
          </View>
          <Text style={[styles.brand, { color: t.ink }]}>PayTight</Text>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          <Text style={[styles.h1, { color: t.ink }]}>Buy and sell on social media, safely.</Text>
          {height >= 700 && <Text style={[styles.lead, { color: t.inkSoft }]}>Your money is held under PayTight’s protection terms until your order arrives.</Text>}
        </View>

        <ScrollView
          ref={scroller}
          horizontal
          snapToInterval={step}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: GAP, paddingVertical: 14 }}
          style={{ flexGrow: 0 }}
          onScrollBeginDrag={() => {
            dragging.current = true;
          }}
          onScrollEndDrag={settle}
          onMomentumScrollEnd={settle}
          scrollEventThrottle={16}
        >
          {slides.map((s, i) => (
            <View key={i} style={[styles.card, shadow.soft, { width: cardW, height: CARD_H, backgroundColor: t.surface, borderColor: t.line }]}>
              {s.kind === 'product' ? (
                <TouchableOpacity activeOpacity={0.92} onPress={() => navigation.navigate('Product', { slug: s.product.slug })} accessibilityRole="button" accessibilityLabel={`View ${s.product.title}`} style={{ flex: 1 }}>
                  <View style={{ height: ART_H, backgroundColor: t.primarySoft }}>
                    <Image source={{ uri: imageUrl([...s.product.images].sort((x, y) => x.position - y.position)[0].id) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    <View style={[styles.pill, { backgroundColor: t.surface }]}>
                      <Text style={[styles.pillText, { color: t.ink }]}>LISTED BY A SELLER</Text>
                    </View>
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={[styles.cardTitle, { color: t.ink }]} numberOfLines={1}>{s.product.title}</Text>
                    <Text style={[styles.price, { color: t.ink }]}>{formatMoney(s.product.priceMinor, s.product.currency)}</Text>
                    <View style={styles.row}>
                      <Text style={{ color: t.protected, fontWeight: '800' }}>✓ </Text>
                      <Text style={{ color: t.inkSoft, fontSize: 14, flex: 1 }}>Protected by PayTight</Text>
                      <Text style={{ color: t.primary, fontWeight: '700', fontSize: 14 }}>View →</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ) : s.kind === 'how' ? (
                <>
                  <View style={{ height: ART_H, backgroundColor: s.tint === 'green' ? t.protectedSoft : t.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    <s.Art k={0.6} />
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={{ color: t.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 }}>HOW IT WORKS · {s.n} OF 3</Text>
                    <Text style={[styles.cardTitle, { color: t.ink }]}>{s.title}</Text>
                    <Text style={{ color: t.inkSoft, fontSize: 14, lineHeight: 20, marginTop: 4 }} numberOfLines={2}>{s.body}</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={{ height: ART_H, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ alignItems: 'center' }}>
                    <View style={{ width: 28, height: 24, borderWidth: 4, borderColor: t.primary, borderBottomWidth: 0, borderTopLeftRadius: 14, borderTopRightRadius: 14, marginBottom: -8 }} />
                    <View style={{ width: 58, height: 46, borderRadius: 13, backgroundColor: t.primary }} />
                  </View>
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={[styles.cardTitle, { color: t.ink }]}>Sell on social media?</Text>
                    <Text style={{ color: t.inkSoft, fontSize: 14, lineHeight: 20, marginTop: 4 }} numberOfLines={2}>
                      Create an account, apply to sell and add products with photos. Real listings show up here.
                    </Text>
                  </View>
                </>
              )}
            </View>
          ))}
        </ScrollView>

        <View style={styles.dots}>
          {slides.map((_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i === index ? t.primary : t.lineStrong }, i === index && { width: 22 }]} />
          ))}
        </View>

        <LinkButton title="Have a product code from a seller?" onPress={() => setCodeOpen(true)} />

        <Text style={[styles.fine, { color: t.muted }]}>
          Protection follows PayTight’s terms and doesn’t cover every case. Want to sell? Create an account, then apply. We approve every seller.
        </Text>
      </ScrollView>

      <ThemeFab bottom={barH + 4} />

      <View
        style={[styles.bar, { backgroundColor: t.paper, borderColor: t.line, paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
        onLayout={(e) => setBarH(Math.round(e.nativeEvent.layout.height))}
      >
        <Button title="Create account" onPress={() => navigation.navigate('SignIn', { mode: 'create' })} />
        <Button title="Log in" variant="secondary" onPress={() => navigation.navigate('SignIn', { mode: 'signin' })} style={{ marginTop: 10, minHeight: 52 }} />
      </View>

      <Modal visible={codeOpen} transparent animationType="slide" onRequestClose={() => setCodeOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setCodeOpen(false)} accessibilityLabel="Close" />
          <View style={[styles.sheet, { backgroundColor: t.surface, paddingBottom: Math.max(insets.bottom, 12) + 20 }]}>
            <View style={[styles.grab, { backgroundColor: t.lineStrong }]} />
            <Text style={[styles.cardTitle, { color: t.ink, fontSize: 20 }]}>Open a product</Text>
            <Text style={{ color: t.inkSoft, marginTop: 4, marginBottom: 14, lineHeight: 20 }}>Type the code the seller sent you on WhatsApp, Instagram or TikTok.</Text>
            <TextInput
              style={[styles.input, { borderColor: t.primary, color: t.ink, backgroundColor: t.paper }]}
              value={slug}
              onChangeText={setSlug}
              placeholder="e.g. a1b2c3d4"
              placeholderTextColor={t.muted}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              returnKeyType="go"
              onSubmitEditing={openCode}
              accessibilityLabel="Product code"
            />
            <Button title="View product" onPress={openCode} disabled={!slug.trim()} />
            <LinkButton title="Cancel" onPress={() => setCodeOpen(false)} muted />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  mark: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  markP: { color: '#fff', fontSize: 22, fontWeight: '800' },
  brand: { fontSize: 22, fontWeight: '800' },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  lead: { fontSize: 15, lineHeight: 22, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  cardBody: { padding: 16, flex: 1 },
  cardTitle: { fontSize: 18, fontWeight: '800' },
  price: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  pill: { position: 'absolute', top: 12, left: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  fine: { fontSize: 12, lineHeight: 18, marginTop: 6, paddingHorizontal: 80, textAlign: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 14 },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
  input: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, minHeight: 54, fontSize: 16, marginBottom: 14 },
});
