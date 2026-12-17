import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { BackBar, Button, Card, ChoiceRow, Field, LinkButton, StickyBar } from '../components/ui';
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
  const STEPS = ['Business', 'Identity', 'Review'];
  const canNext = step === 0 ? businessName.trim().length >= 2 && storeState.trim().length >= 2 : step === 1 ? !!idType && idLast4.length === 4 : true;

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

  const decided = sellerStatus === 'PENDING' || sellerStatus === 'APPROVED' || sellerStatus === 'REJECTED';

  if (decided) {
    const tone = sellerStatus === 'APPROVED' ? 'protected' : sellerStatus === 'PENDING' ? 'amber' : 'alert';
    const color = sellerStatus === 'APPROVED' ? t.protected : sellerStatus === 'PENDING' ? t.amber : t.alert;
    return (
      <View style={[styles.flex, { backgroundColor: t.paper }]}>
        <ScrollView contentContainerStyle={styles.container}>
          <BackBar />
          <Text style={[styles.title, { color: t.ink }]}>Start selling</Text>
          <Card tone={tone}>
            <Text style={{ color, fontWeight: '800', fontSize: 18 }}>
              {sellerStatus === 'APPROVED' ? 'You’re approved' : sellerStatus === 'PENDING' ? 'Application in review' : 'Application not approved'}
            </Text>
            <Text style={{ color: t.inkSoft, lineHeight: 22, marginTop: 6 }}>
              {sellerStatus === 'PENDING'
                ? 'Your application is with the PayTight team. Once it’s approved you can list products here.'
                : sellerStatus === 'APPROVED'
                  ? 'You can list products now.'
                  : `We couldn’t approve it this time.${user?.sellerReviewNote ? ` Reason: ${user.sellerReviewNote}` : ''}`}
            </Text>
          </Card>
        </ScrollView>
        <StickyBar>
          <Button title={sellerStatus === 'APPROVED' ? 'Go to my dashboard' : 'Back to dashboard'} onPress={() => navigation.navigate('Main')} />
        </StickyBar>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.paper }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar onPress={step > 0 ? () => setStep(step - 1) : undefined} />
        <Text style={[styles.title, { color: t.ink }]}>Start selling</Text>
        <View style={styles.progress} accessibilityLabel={`Step ${step + 1} of 3`}>
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.seg, { backgroundColor: i <= step ? t.primary : t.line }]} />
          ))}
        </View>
        <Text style={{ color: t.muted, fontWeight: '700', marginBottom: 14 }}>Step {step + 1} of 3 · {STEPS[step]}</Text>

        {step === 0 && (
          <Card>
            <Text style={{ color: t.inkSoft, marginBottom: 16, lineHeight: 22 }}>Tell us about your business. We review every seller before they can list.</Text>
            <Field label="Business or shop name" value={businessName} onChangeText={setBusinessName} />
            <Field label="Instagram / WhatsApp / TikTok link (optional)" value={socialLink} onChangeText={setSocialLink} autoCapitalize="none" />
            <Field label="State you ship from" value={storeState} onChangeText={setStoreState} placeholder="Lagos" />
            <Field label="City (optional)" value={storeCity} onChangeText={setStoreCity} />
            <Field label="What do you sell? (optional)" value={note} onChangeText={setNote} multiline />
          </Card>
        )}

        {step === 1 && (
          <View>
            <Card tone="primary">
              <Text style={{ color: t.inkSoft, lineHeight: 22 }}>Pick the ID you hold. We only keep its type and the last 4 digits. Never type the full number.</Text>
            </Card>
            <Text style={[styles.h2, { color: t.ink }]}>Which ID?</Text>
            {ID_TYPES.map(([v, l]) => (
              <ChoiceRow key={v} title={l} selected={idType === v} onPress={() => setIdType(v)} />
            ))}
            <View style={{ height: 8 }} />
            <Field label="Last 4 digits of that ID" value={idLast4} onChangeText={(v) => setIdLast4(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} />
          </View>
        )}

        {step === 2 && (
          <Card>
            <Text style={[styles.h2, { color: t.ink }]}>Check your details</Text>
            <ReviewLine label="Shop" value={businessName.trim()} onEdit={() => setStep(0)} />
            <ReviewLine label="Ships from" value={[storeCity.trim(), storeState.trim()].filter(Boolean).join(', ')} onEdit={() => setStep(0)} />
            <ReviewLine label="Identity" value={`${ID_TYPES.find(([v]) => v === idType)?.[1]} ending ${idLast4}`} onEdit={() => setStep(1)} last />
            {error && <Text style={{ color: t.alert, marginTop: 12, fontWeight: '600' }}>{error}</Text>}
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 14, lineHeight: 19 }}>Test version: IDs aren’t checked with a provider yet. You add your payout bank account after approval.</Text>
          </Card>
        )}
      </ScrollView>

      <StickyBar>
        <Button title={step === 2 ? 'Send application' : 'Continue'} busy={busy} disabled={!canNext} onPress={step === 2 ? submit : () => setStep(step + 1)} />
        {step > 0 && <LinkButton title="Back" onPress={() => setStep(step - 1)} muted />}
      </StickyBar>
    </KeyboardAvoidingView>
  );
}

function ReviewLine({ label, value, onEdit, last }: { label: string; value: string; onEdit: () => void; last?: boolean }) {
  const t = useTokens();
  return (
    <View style={[styles.reviewRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700' }}>{label.toUpperCase()}</Text>
        <Text style={{ color: t.ink, fontSize: 16, fontWeight: '600', marginTop: 2 }}>{value}</Text>
      </View>
      <LinkButton title="Edit" onPress={onEdit} align="right" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 20, paddingTop: 8, paddingBottom: 28 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 14 },
  progress: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  seg: { flex: 1, height: 6, borderRadius: 3 },
  h2: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, minHeight: 64 },
});
