import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const STEPS = [
  { n: '1', title: 'Pay into protection', body: 'Your payment is verified and held under PayTight’s protection terms, not sent straight to the seller.' },
  { n: '2', title: 'Seller ships', body: 'The seller sees the order is paid, so they can ship with confidence.' },
  { n: '3', title: 'Confirm delivery', body: 'Once it arrives and the protection window ends, the seller is paid. If something is wrong, report it and the money stays put.' },
];

/** First screen for signed-out people: the banner, how it works, then create an account or sign in. */
export default function WelcomeScreen({ navigation }: Props) {
  const t = useTokens();
  const [slug, setSlug] = useState('');

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={[styles.banner, { backgroundColor: t.primary }]}>
        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <Text style={[styles.markP, { color: t.primary }]}>P</Text>
          </View>
          <Text style={styles.brand}>PayTight</Text>
        </View>
        <Text style={styles.eyebrow}>Payment protection for buying and selling in chat</Text>
        <Text style={styles.headline}>Buy and sell on social media, with the payment protected.</Text>
        <Text style={styles.lede}>
          Found something on WhatsApp, Instagram or TikTok? PayTight verifies the payment and holds it until delivery is confirmed.
        </Text>
        <TouchableOpacity style={styles.primaryCta} onPress={() => navigation.navigate('SignIn', { mode: 'create' })} accessibilityRole="button">
          <Text style={[styles.primaryCtaText, { color: t.primary }]}>Create your account</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ghostCta} onPress={() => navigation.navigate('SignIn', { mode: 'signin' })} accessibilityRole="button">
          <Text style={styles.ghostCtaText}>I already have an account · Sign in</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        <Text style={[styles.h2, { color: t.ink }]}>How it works</Text>
        {STEPS.map((s) => (
          <View key={s.n} style={[styles.step, { backgroundColor: t.surface, borderColor: t.line }]}>
            <View style={[styles.stepN, { backgroundColor: t.primarySoft }]}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>{s.n}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stepTitle, { color: t.ink }]}>{s.title}</Text>
              <Text style={{ color: t.inkSoft, lineHeight: 20 }}>{s.body}</Text>
            </View>
          </View>
        ))}

        <View style={[styles.find, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Text style={[styles.stepTitle, { color: t.ink }]}>Have a product code from a seller?</Text>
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
          Protection follows PayTight’s terms and doesn’t cover every case. Want to sell? Create an account, then apply to sell. We approve every seller.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 48 },
  banner: { paddingHorizontal: 22, paddingTop: 64, paddingBottom: 30, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 28 },
  mark: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  markP: { fontSize: 20, fontWeight: '800' },
  brand: { color: '#fff', fontSize: 20, fontWeight: '700' },
  eyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginBottom: 8 },
  headline: { color: '#fff', fontSize: 28, lineHeight: 34, fontWeight: '700', marginBottom: 12 },
  lede: { color: 'rgba(255,255,255,0.88)', fontSize: 15, lineHeight: 22, marginBottom: 24 },
  primaryCta: { backgroundColor: '#fff', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryCtaText: { fontWeight: '700', fontSize: 16 },
  ghostCta: { paddingVertical: 14, alignItems: 'center' },
  ghostCtaText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  body: { padding: 20 },
  h2: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  step: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
  stepN: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
  find: { borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 10 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginVertical: 10 },
  outlineBtn: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  fine: { fontSize: 12, lineHeight: 18, marginTop: 16 },
});
