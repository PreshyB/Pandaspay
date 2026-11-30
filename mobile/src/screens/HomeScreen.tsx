import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';
import { useAccount } from '../lib/useDevIdentity';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  const t = useTokens();
  const [slug, setSlug] = useState('');
  const { user, loading, isSeller } = useAccount();

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <Text style={[styles.brand, { color: t.primary }]}>PayTight</Text>
        {!loading &&
          (user ? (
            <TouchableOpacity onPress={() => navigation.navigate('AccountDashboard')}>
              <Text style={{ color: t.primary, fontWeight: '600' }}>{user.fullName.split(' ')[0]} · My account</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => navigation.navigate('SignIn', { mode: 'signin' })}>
              <Text style={{ color: t.primary, fontWeight: '600' }}>Sign in</Text>
            </TouchableOpacity>
          ))}
      </View>

      <View style={[styles.banner, { backgroundColor: t.primary }]}>
        <Text style={styles.eyebrow}>PAYMENT PROTECTION FOR BUYING AND SELLING IN CHAT</Text>
        <Text style={styles.bannerTitle}>Buy and sell on social media, with payment protected.</Text>
        <Text style={styles.bannerBody}>
          PayTight helps protect payments for orders from WhatsApp, Instagram and TikTok sellers.
        </Text>
        {user ? (
          <TouchableOpacity
            style={[styles.bannerButton, { backgroundColor: t.surface }]}
            onPress={() => navigation.navigate('AccountDashboard')}
          >
            <Text style={[styles.bannerButtonText, { color: t.primary }]}>Go to your account</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.bannerActions}>
            <TouchableOpacity
              style={[styles.bannerButton, { backgroundColor: t.surface }]}
              onPress={() => navigation.navigate('SignIn', { mode: 'create' })}
            >
              <Text style={[styles.bannerButtonText, { color: t.primary }]}>Create your account</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.signInButton}
              onPress={() => navigation.navigate('SignIn', { mode: 'signin' })}
            >
              <Text style={styles.signInText}>Sign in</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={[styles.journeyCard, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.cardTitle, { color: t.ink }]}>From product code to delivery</Text>
        {[
          'Review the product and choose your options.',
          'Place your order with payment protection.',
          'Follow delivery and get help from your order page.',
        ].map((step, index) => (
          <View key={step} style={styles.journeyStep}>
            <View style={[styles.stepNumber, { backgroundColor: t.primarySoft }]}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>{index + 1}</Text>
            </View>
            <Text style={[styles.journeyText, { color: t.inkSoft }]}>{step}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.cardTitle, { color: t.ink }]}>Already have a product code?</Text>
        <Text style={[styles.body, { color: t.inkSoft }]}>
          Enter the code a seller shared with you to view the product.
        </Text>
        <TextInput
          style={[styles.input, { borderColor: t.lineStrong, color: t.ink }]}
          value={slug}
          onChangeText={setSlug}
          placeholder="e.g. a1b2c3d4"
          placeholderTextColor={t.muted}
          autoCapitalize="none"
        />
        <TouchableOpacity
          style={[styles.button, { backgroundColor: t.primary }]}
          onPress={() => slug.trim() && navigation.navigate('Product', { slug: slug.trim() })}
        >
          <Text style={styles.buttonText}>View product</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.linkRow}
        onPress={() => (!user ? navigation.navigate('SignIn', { mode: 'create' }) : isSeller ? navigation.navigate('SellerDashboard') : navigation.navigate('SellerApply'))}
      >
        <Text style={{ color: t.primary }}>{isSeller ? 'Selling? Go to your seller dashboard →' : 'Want to sell? Apply to become a seller →'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 64, paddingBottom: 48 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  brand: { fontSize: 20, fontWeight: '700' },
  banner: { borderRadius: 20, padding: 22, marginBottom: 20 },
  eyebrow: { color: '#EDEAFA', fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginBottom: 10 },
  bannerTitle: { color: 'white', fontSize: 27, lineHeight: 34, fontWeight: '700', marginBottom: 10 },
  bannerBody: { color: 'white', fontSize: 15, lineHeight: 22, marginBottom: 18 },
  bannerActions: { gap: 10 },
  bannerButton: { borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  bannerButtonText: { fontWeight: '700', fontSize: 15 },
  signInButton: { borderWidth: 1, borderColor: '#C7C0E0', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  signInText: { color: 'white', fontWeight: '600', fontSize: 15 },
  journeyCard: { borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 16 },
  journeyStep: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 10 },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  journeyText: { flex: 1, fontSize: 14, lineHeight: 20 },
  cardTitle: { fontSize: 18, fontWeight: '600', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 22, marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 14 },
  button: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 15 },
  linkRow: { marginTop: 24 },
});
