import { useRef, useState, type ComponentType } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { DeliverArt, PayArt, ShipArt, ShopArt } from '../components/illustrations';
import { Button } from '../components/ui';
import { markOnboarded } from '../lib/onboarding';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const SLIDES: { key: string; eyebrow: string; title: string; body: string; Art: ComponentType<{ k?: number }> }[] = [
  {
    key: 'shop',
    eyebrow: 'WELCOME TO PAYTIGHT',
    title: 'Shop from social media without the worry',
    body: 'Found something on Instagram, WhatsApp or TikTok? Buy it through PayTight and your money is protected until your order arrives.',
    Art: ShopArt,
  },
  {
    key: 'pay',
    eyebrow: 'STEP 1',
    title: 'Pay into protection',
    body: 'Your payment is verified and held under PayTight’s protection terms. It is not sent straight to the seller.',
    Art: PayArt,
  },
  {
    key: 'ship',
    eyebrow: 'STEP 2',
    title: 'The seller ships, you follow along',
    body: 'The seller can see your order is paid, so they ship with confidence. You can check every step from the app.',
    Art: ShipArt,
  },
  {
    key: 'confirm',
    eyebrow: 'STEP 3',
    title: 'Confirm delivery, then they get paid',
    body: 'Once your order arrives and the protection window ends, the seller is paid. If something is wrong, report it and the money stays put.',
    Art: DeliverArt,
  },
];

/**
 * First launch only: four full-screen slides with Skip and Next. The last button, or Skip, remembers
 * that this phone has seen it and moves on to the Welcome screen (sign up or log in).
 */
export default function OnboardingScreen({ navigation }: Props) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [pagerH, setPagerH] = useState(480);
  const scrollX = useRef(new Animated.Value(0)).current;
  const scroller = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  // The text block needs about 250px (eyebrow, up to three title lines, up to four body lines); the
  // artwork takes whatever room is left, so nothing is ever cut off on a short phone.
  const artH = Math.max(110, Math.min(300, pagerH - 250));
  const k = Math.min(1.2, artH / 240);

  const finish = async () => {
    await markOnboarded();
    navigation.replace('Welcome');
  };

  const next = () => {
    if (last) {
      void finish();
      return;
    }
    const n = index + 1;
    setIndex(n);
    scroller.current?.scrollTo({ x: n * width, animated: true });
  };

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, i)));
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <View style={styles.top}>
        <View style={styles.brandRow}>
          <View style={[styles.mark, { backgroundColor: t.primary }]}>
            <Text style={styles.markP}>P</Text>
          </View>
          <Text style={[styles.brand, { color: t.ink }]}>PayTight</Text>
        </View>
        <TouchableOpacity
          onPress={() => void finish()}
          style={[styles.skip, { opacity: last ? 0 : 1 }]}
          disabled={last}
          accessibilityRole="button"
          accessibilityLabel="Skip introduction"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={{ color: t.muted, fontWeight: '600', fontSize: 15 }}>Skip</Text>
        </TouchableOpacity>
      </View>

      <Animated.ScrollView
        ref={scroller as never}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
        onMomentumScrollEnd={settle}
        onLayout={(e) => setPagerH(Math.round(e.nativeEvent.layout.height))}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          return (
            <View key={s.key} style={{ width, height: pagerH, paddingHorizontal: 24, justifyContent: 'center' }} accessibilityLabel={`${s.title}. ${s.body}`}>
              <View style={{ height: artH, alignItems: 'center', justifyContent: 'center' }}>
                <Animated.View
                  style={{
                    opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                    transform: [
                      { translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.3, 0, -width * 0.3], extrapolate: 'clamp' }) },
                      { scale: scrollX.interpolate({ inputRange: range, outputRange: [0.85, 1, 0.85], extrapolate: 'clamp' }) },
                    ],
                  }}
                >
                  <s.Art k={k} />
                </Animated.View>
              </View>
              <Text style={[styles.eyebrow, { color: t.primary }]}>{s.eyebrow}</Text>
              <Text style={[styles.title, { color: t.ink }]}>{s.title}</Text>
              <Text style={[styles.body, { color: t.inkSoft }]}>{s.body}</Text>
            </View>
          );
        })}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 16 }]}>
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {SLIDES.map((_, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={i}
                style={[
                  styles.dot,
                  {
                    backgroundColor: t.primary,
                    width: scrollX.interpolate({ inputRange: range, outputRange: [8, 26, 8], extrapolate: 'clamp' }),
                    opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' }),
                  },
                ]}
              />
            );
          })}
        </View>
        <Button title={last ? 'Get started' : 'Next'} onPress={next} />
        <Text style={[styles.fine, { color: t.muted, opacity: last ? 1 : 0 }]}>Protection follows PayTight’s terms and doesn’t cover every case.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 8, minHeight: 52 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  markP: { color: '#fff', fontSize: 20, fontWeight: '800' },
  brand: { fontSize: 20, fontWeight: '800' },
  skip: { minHeight: 44, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: 22, marginBottom: 8 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 24, marginTop: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8 },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 20, height: 10 },
  dot: { height: 8, borderRadius: 4 },
  fine: { fontSize: 12, textAlign: 'center', marginTop: 12 },
});
