import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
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
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';
import ThemeFab from '../components/ThemeFab';
import { api, imageUrl } from '../api/client';
import { formatMoney } from '../lib/money';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const SOCIALS = [
  { name: 'Instagram', letter: 'I', color: '#C13584' },
  { name: 'WhatsApp', letter: 'W', color: '#1FA855' },
  { name: 'TikTok', letter: 'T', color: '#161226' },
  { name: 'Facebook', letter: 'f', color: '#1877F2' },
  { name: 'X', letter: 'X', color: '#161226' },
];

type Featured = Awaited<ReturnType<typeof api.getFeatured>>[number];

type Slide =
  | { kind: 'product'; product: Featured }
  | { kind: 'how'; n: string; title: string; body: string; emoji: string }
  | { kind: 'sell' };

const HOW: Extract<Slide, { kind: 'how' }>[] = [
  { kind: 'how', n: '1', emoji: '🔒', title: 'Pay into protection', body: 'Your payment is verified and held under PayTight’s protection terms, not sent straight to the seller.' },
  { kind: 'how', n: '2', emoji: '📦', title: 'Seller ships', body: 'The seller sees the order is paid, so they can ship with confidence.' },
  { kind: 'how', n: '3', emoji: '✅', title: 'Confirm delivery', body: 'Once it arrives and the protection window ends, the seller is paid. If something is wrong, report it and the money stays put.' },
];

/** Real listings first-class, with the how-it-works steps woven in between. No made-up products. */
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

const ADVANCE_MS = 3200;

/** First screen for signed-out people: social-link hero with a sliding showcase, then create an account or sign in. */
export default function WelcomeScreen({ navigation }: Props) {
  const t = useTokens();
  const { width } = useWindowDimensions();
  const [slug, setSlug] = useState('');
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const dragging = useRef(false);
  const indexRef = useRef(0);
  const [featured, setFeatured] = useState<Featured[]>([]);
  const slides = useMemo(() => buildSlides(featured), [featured]);

  // Real listings from sellers; if the server is unreachable or there are none, only the steps show.
  useEffect(() => {
    let live = true;
    api.getFeatured(8).then((r) => live && setFeatured(r)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const pageW = width - 40; // 20px gutter each side
  const gap = 12;
  const step = pageW + gap;

  // Auto-slide; paused while the person is dragging.
  useEffect(() => {
    const id = setInterval(() => {
      if (dragging.current) return;
      const next = (indexRef.current + 1) % slides.length;
      indexRef.current = next;
      setIndex(next);
      scroller.current?.scrollTo({ x: next * step, animated: true });
    }, ADVANCE_MS);
    return () => clearInterval(id);
  }, [step, slides.length]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    dragging.current = false;
    const i = Math.round(e.nativeEvent.contentOffset.x / step);
    const clamped = Math.max(0, Math.min(slides.length - 1, i));
    indexRef.current = clamped;
    setIndex(clamped);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={[styles.mark, { backgroundColor: t.primary }]}>
          <Text style={styles.markP}>P</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brand, { color: t.ink }]}>PayTight</Text>
          <Text style={[styles.tagline, { color: t.muted }]}>Social commerce. Safe payments. Real people.</Text>
        </View>
      </View>

      <Text style={[styles.eyebrow, { color: t.muted }]}>FROM INSTAGRAM, WHATSAPP, TIKTOK AND MORE</Text>
      <View style={styles.socialRow}>
        {SOCIALS.map((s) => (
          <View key={s.name} style={styles.socialItem}>
            <View style={[styles.socialDot, { backgroundColor: s.color }]}>
              <Text style={styles.socialLetter}>{s.letter}</Text>
            </View>
            <Text style={[styles.socialName, { color: t.muted }]}>{s.name}</Text>
          </View>
        ))}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled={false}
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap }}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={onEnd}
        onScrollEndDrag={(e) => {
          // A slow drag may not trigger momentum; settle the index here too.
          dragging.current = false;
          const i = Math.round(e.nativeEvent.contentOffset.x / step);
          const clamped = Math.max(0, Math.min(slides.length - 1, i));
          indexRef.current = clamped;
          setIndex(clamped);
        }}
        scrollEventThrottle={16}
      >
        {slides.map((s, i) => (
          <View key={i} style={[styles.card, { width: pageW, backgroundColor: t.surface, borderColor: t.line }]}>
            {s.kind === 'product' ? (
              <TouchableOpacity activeOpacity={0.9} onPress={() => navigation.navigate('Product', { slug: s.product.slug })} accessibilityRole="button" accessibilityLabel={`View ${s.product.title}`}>
                <View style={[styles.cardArt, { backgroundColor: t.primarySoft }]}>
                  <Image
                    source={{ uri: imageUrl([...s.product.images].sort((x, y) => x.position - y.position)[0].id) }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <View style={[styles.pill, { backgroundColor: t.surface }]}>
                    <Text style={[styles.pillText, { color: t.ink }]}>LISTED BY A SELLER</Text>
                  </View>
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.productName, { color: t.ink }]} numberOfLines={2}>{s.product.title}</Text>
                  <Text style={[styles.price, { color: t.ink }]}>{formatMoney(s.product.priceMinor, s.product.currency)}</Text>
                  <View style={[styles.rule, { backgroundColor: t.line }]} />
                  {['Secure payment', 'Buyer protection'].map((c) => (
                    <Text key={c} style={[styles.check, { color: t.inkSoft }]}>
                      <Text style={{ color: t.protected, fontWeight: '700' }}>✓ </Text>
                      {c}
                    </Text>
                  ))}
                  <Text style={{ color: t.primary, fontWeight: '700', marginTop: 6 }}>View product →</Text>
                </View>
              </TouchableOpacity>
            ) : s.kind === 'how' ? (
              <>
                <View style={[styles.cardArt, { backgroundColor: t.protectedSoft }]}>
                  <View style={[styles.pill, { backgroundColor: t.surface }]}>
                    <Text style={[styles.pillText, { color: t.ink }]}>HOW IT WORKS · STEP {s.n} OF 3</Text>
                  </View>
                  <Text style={styles.cardEmoji}>{s.emoji}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.productName, { color: t.ink }]}>{s.title}</Text>
                  <Text style={{ color: t.inkSoft, fontSize: 14, lineHeight: 20, marginTop: 6 }}>{s.body}</Text>
                </View>
              </>
            ) : (
              <>
                <View style={[styles.cardArt, { backgroundColor: t.primarySoft }]}>
                  <Text style={styles.cardEmoji}>🛍️</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.productName, { color: t.ink }]}>Sell on social media?</Text>
                  <Text style={{ color: t.inkSoft, fontSize: 14, lineHeight: 20, marginTop: 6 }}>
                    Create an account, apply to sell, add your products with photos and share your PayTight link. Real listings appear here.
                  </Text>
                </View>
              </>
            )}
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {slides.map((_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i === index ? t.primary : t.lineStrong }, i === index && { width: 18 }]} />
        ))}
      </View>

      <View style={styles.ctaBlock}>
        <TouchableOpacity
          style={[styles.primaryCta, { backgroundColor: t.primary }]}
          onPress={() => navigation.navigate('SignIn', { mode: 'create' })}
          accessibilityRole="button"
        >
          <Text style={styles.primaryCtaText}>Buy securely with PayTight</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkCta} onPress={() => navigation.navigate('SignIn', { mode: 'signin' })} accessibilityRole="button">
          <Text style={{ color: t.primary, fontWeight: '600', fontSize: 15 }}>Already have an account? Sign in</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.find, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.findTitle, { color: t.ink }]}>Have a product code from a seller?</Text>
        <TextInput
          style={[styles.input, { borderColor: t.lineStrong, color: t.ink }]}
          value={slug}
          onChangeText={setSlug}
          placeholder="e.g. a1b2c3d4"
          placeholderTextColor={t.muted}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.outlineBtn, { borderColor: t.primary, opacity: slug.trim() ? 1 : 0.5 }]}
          disabled={!slug.trim()}
          onPress={() => navigation.navigate('Product', { slug: slug.trim() })}
        >
          <Text style={{ color: t.primary, fontWeight: '600' }}>View product</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.fine, { color: t.muted }]}>
        A real seller link opens with its product ready. Protection follows PayTight’s terms and doesn’t cover every case. Want to sell? Create an account, then apply to sell. We approve every seller.
      </Text>
    </ScrollView>
    <ThemeFab />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 48, marginBottom: 16 },
  mark: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markP: { color: '#fff', fontSize: 26, fontWeight: '800' },
  brand: { fontSize: 26, fontWeight: '800' },
  tagline: { fontSize: 13, marginTop: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginBottom: 12 },
  stepBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stepBadgeText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  stepTitle: { fontSize: 20, fontWeight: '800' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 20, marginBottom: 8 },
  socialRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 14 },
  socialItem: { alignItems: 'center', gap: 6, width: 58 },
  socialDot: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  socialLetter: { color: '#fff', fontWeight: '800', fontSize: 20 },
  socialName: { fontSize: 11 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  cardArt: { height: 120, alignItems: 'center', justifyContent: 'center' },
  cardEmoji: { fontSize: 60 },
  pill: { position: 'absolute', top: 12, left: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  cardBody: { padding: 14, minHeight: 150 },
  store: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginBottom: 4 },
  productName: { fontSize: 19, fontWeight: '800' },
  price: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  rule: { height: 1, marginVertical: 8 },
  check: { fontSize: 14, marginBottom: 2 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  ctaBlock: { paddingHorizontal: 20, marginTop: 12 },
  primaryCta: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  primaryCtaText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  linkCta: { paddingVertical: 12, alignItems: 'center' },
  find: { borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 8, marginHorizontal: 20 },
  findTitle: { fontSize: 15, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginVertical: 10 },
  outlineBtn: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  fine: { fontSize: 12, lineHeight: 18, marginTop: 16, paddingHorizontal: 20 },
});
