import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { Button, Field, BackBar } from '../components/ui';
import type { RootStackParamList } from '../navigation';
import { useAccount } from '../lib/useDevIdentity';
import { useTokens } from '../theme/tokens';

const ID_TYPES: Array<[string, string]> = [
  ['NIN', 'NIN'],
  ['BVN', 'BVN'],
  ['DRIVERS_LICENCE', 'Driver’s licence'],
  ['INTERNATIONAL_PASSPORT', 'Passport'],
  ['VOTERS_CARD', 'Voter’s card'],
];

type Props = NativeStackScreenProps<RootStackParamList, 'SellerApply'>;

/** Sellers are approved by PayTight before they can list products. */
export default function SellerApplyScreen({ navigation }: Props) {
  const t = useTokens();
  const { user, sellerStatus, refresh } = useAccount();
  const [businessName, setBusinessName] = useState('');
  const [socialLink, setSocialLink] = useState('');
  const [storeState, setStoreState] = useState('');
  const [storeCity, setStoreCity] = useState('');
  const [note, setNote] = useState('');
  const [idType, setIdType] = useState('');
  const [idLast4, setIdLast4] = useState('');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.applyToSell({
        businessName: businessName.trim(),
        socialLink: socialLink.trim() || undefined,
        note: note.trim() || undefined,
        storeState: storeState.trim(),
        storeCity: storeCity.trim() || undefined,
        idType,
        idLast4,
      });
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not send your application.');
    } finally {
      setBusy(false);
    }
  }

  const status = (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Text style={{ color: t.ink, lineHeight: 22 }}>
        {sellerStatus === 'PENDING'
          ? 'Your application is with the PayTight team. Once it is approved you can list products here.'
          : sellerStatus === 'APPROVED'
            ? 'You are approved. You can list products now.'
            : `Your application was not approved.${user?.sellerReviewNote ? ` Reason: ${user.sellerReviewNote}` : ''}`}
      </Text>
      <View style={{ marginTop: 14 }}>
        <Button title={sellerStatus === 'APPROVED' ? 'Go to dashboard' : 'Back to dashboard'} onPress={() => navigation.navigate('Main')} />
      </View>
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <BackBar />
      <Text style={[styles.title, { color: t.ink }]}>Start selling</Text>
      {sellerStatus === 'PENDING' || sellerStatus === 'APPROVED' || sellerStatus === 'REJECTED' ? (
        status
      ) : (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Text style={{ color: t.muted, marginBottom: 12, fontWeight: '600' }}>Step {step + 1} of 3 · {['Business', 'Identity', 'Review'][step]}</Text>
          {step === 0 && (
            <>
              <Text style={{ color: t.inkSoft, marginBottom: 14, lineHeight: 21 }}>Tell us about your business. We review every seller before they can list.</Text>
              <Field label="Business or shop name" value={businessName} onChangeText={setBusinessName} />
              <Field label="Instagram / WhatsApp / TikTok link (optional)" value={socialLink} onChangeText={setSocialLink} autoCapitalize="none" />
              <Field label="State you ship from" value={storeState} onChangeText={setStoreState} placeholder="Lagos" />
              <Field label="City (optional)" value={storeCity} onChangeText={setStoreCity} />
              <Field label="What do you sell? (optional)" value={note} onChangeText={setNote} multiline />
              <Button title="Continue" disabled={businessName.trim().length < 2 || storeState.trim().length < 2} onPress={() => setStep(1)} />
            </>
          )}
          {step === 1 && (
            <>
              <Text style={{ color: t.inkSoft, marginBottom: 14, lineHeight: 21 }}>Tell us which ID you hold. Only its type and last 4 digits are kept. Never type the full number.</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                {ID_TYPES.map(([v, l]) => (
                  <TouchableOpacity key={v} onPress={() => setIdType(v)} style={[styles.chip, { borderColor: idType === v ? t.primary : t.lineStrong, backgroundColor: idType === v ? t.primarySoft : 'transparent' }]}>
                    <Text style={{ color: idType === v ? t.primary : t.ink }}>{l}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Field label="Last 4 digits of that ID" value={idLast4} onChangeText={(v) => setIdLast4(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} />
              <Button title="Continue" disabled={!idType || idLast4.length !== 4} onPress={() => setStep(2)} />
              <TouchableOpacity style={{ marginTop: 12 }} onPress={() => setStep(0)}><Text style={{ color: t.primary }}>Back</Text></TouchableOpacity>
            </>
          )}
          {step === 2 && (
            <>
              <Text style={{ color: t.ink, fontWeight: '700', marginBottom: 8 }}>Check your details</Text>
              <Text style={{ color: t.inkSoft, lineHeight: 22 }}>Store: {businessName.trim()}</Text>
              <Text style={{ color: t.inkSoft, lineHeight: 22 }}>Ships from: {[storeCity.trim(), storeState.trim()].filter(Boolean).join(', ')}</Text>
              <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 12 }}>Identity: {ID_TYPES.find(([v]) => v === idType)?.[1]} ending {idLast4}</Text>
              {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
              <Button title="Send application" busy={busy} onPress={submit} />
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 10 }}>Test version: IDs and bank accounts aren’t checked with a provider yet. You add your payout bank account after approval.</Text>
              <TouchableOpacity style={{ marginTop: 12 }} disabled={busy} onPress={() => setStep(1)}><Text style={{ color: t.primary }}>Back</Text></TouchableOpacity>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 16 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
});
