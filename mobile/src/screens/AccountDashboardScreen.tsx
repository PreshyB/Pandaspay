import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { useAccount } from '../lib/useDevIdentity';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'AccountDashboard'>;

export default function AccountDashboardScreen({ navigation }: Props) {
  const t = useTokens();
  const { user, loading, isSeller, sellerStatus, signOut } = useAccount();

  useEffect(() => {
    if (!loading && !user) navigation.replace('SignIn', { mode: 'signin' });
  }, [loading, navigation, user]);

  if (loading || !user) {
    return (
      <View style={[styles.center, { backgroundColor: t.paper }]}>
        <Text style={{ color: t.muted }}>Loading your account…</Text>
      </View>
    );
  }

  const accountType = isSeller ? 'Seller' : 'Buyer';
  const sellerMessage =
    sellerStatus === 'PENDING'
      ? 'Your seller application is being reviewed.'
      : sellerStatus === 'REJECTED'
        ? 'Your seller application was not approved. You can update your details and apply again.'
        : isSeller
          ? 'Your seller tools are ready.'
          : 'All new accounts start as buyers. Apply to sell whenever you are ready.';

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.container}>
      <Text style={[styles.eyebrow, { color: t.primary }]}>YOUR PAYTIGHT ACCOUNT</Text>
      <Text style={[styles.title, { color: t.ink }]}>Welcome, {user.fullName}.</Text>
      <Text style={[styles.subtitle, { color: t.inkSoft }]}>Your account is ready.</Text>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.label, { color: t.muted }]}>ACCOUNT NAME</Text>
        <Text style={[styles.value, { color: t.ink }]}>{user.fullName}</Text>
        <Text style={[styles.label, { color: t.muted, marginTop: 18 }]}>ACCOUNT TYPE</Text>
        <Text style={[styles.value, { color: t.ink }]}>{accountType}</Text>
        <Text style={[styles.status, { color: t.inkSoft }]}>{sellerMessage}</Text>
      </View>

      {isSeller ? (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: t.primary }]}
          onPress={() => navigation.navigate('SellerDashboard')}
        >
          <Text style={styles.primaryButtonText}>Open seller dashboard</Text>
        </TouchableOpacity>
      ) : sellerStatus === 'PENDING' ? (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: t.primary }]}
          onPress={() => navigation.navigate('SellerApply')}
        >
          <Text style={styles.primaryButtonText}>View seller application</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: t.primary }]}
          onPress={() => navigation.navigate('SellerApply')}
        >
          <Text style={styles.primaryButtonText}>Apply to become a seller</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.secondaryButton, { borderColor: t.lineStrong }]}
        onPress={() => navigation.navigate('Home')}
      >
        <Text style={[styles.secondaryButtonText, { color: t.primary }]}>Continue shopping</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.signOut}
        onPress={async () => {
          await signOut();
          navigation.replace('Home');
        }}
      >
        <Text style={{ color: t.muted }}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.7, marginBottom: 8 },
  title: { fontSize: 27, lineHeight: 34, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 16, marginBottom: 22 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 18 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 5 },
  value: { fontSize: 18, fontWeight: '600' },
  status: { fontSize: 14, lineHeight: 21, marginTop: 14 },
  primaryButton: { borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginBottom: 10 },
  primaryButtonText: { color: 'white', fontSize: 15, fontWeight: '600' },
  secondaryButton: { borderWidth: 1, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  secondaryButtonText: { fontSize: 15, fontWeight: '600' },
  signOut: { alignItems: 'center', marginTop: 22, padding: 8 },
});
