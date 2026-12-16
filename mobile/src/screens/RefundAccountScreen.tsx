import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import type { RefundAccountInfo } from '../api/types';
import { BackBar, Button, Card, Field, LinkButton, Pill } from '../components/ui';
import { useAccount } from '../lib/useDevIdentity';
import { useTokens } from '../theme/tokens';

/** Where a refund would be sent if one is approved. Optional, but it makes a refund faster. */
export default function RefundAccountScreen() {
  const t = useTokens();
  const { user } = useAccount();
  const [acct, setAcct] = useState<RefundAccountInfo | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState('');
  const [name, setName] = useState('');
  const [num, setNum] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api.refundAccount(user.id).then(setAcct).catch((e) => setError(e instanceof Error ? e.message : 'Could not load your refund account.'));
  }, [user]);

  async function save() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      setAcct(await api.saveRefundAccount(user.id, { bankName: bank.trim(), accountName: name.trim(), accountNumber: num }));
      setEditing(false);
      setNum('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the account.');
    } finally {
      setBusy(false);
    }
  }

  const showForm = editing || acct === null;
  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.paper }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Refund account</Text>
        <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 18 }}>If a refund is ever approved, this is where we’d send it. Use a bank account in your own name. It’s optional, but it makes a refund faster.</Text>
        {error && <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>}
        {acct === undefined && !error && <Text style={{ color: t.muted }}>Loading…</Text>}

        {acct && !editing && (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={[styles.bank, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '800', fontSize: 18 }}>{acct.bankName.slice(0, 1).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }} numberOfLines={1}>{acct.accountName}</Text>
                <Text style={{ color: t.inkSoft, marginTop: 2 }}>{acct.bankName} · {acct.accountNumberMasked}</Text>
              </View>
            </View>
            <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>
              <Pill text={acct.nameVerified ? 'Name confirmed with the bank' : 'Not confirmed yet'} tone={acct.nameVerified ? 'protected' : 'amber'} />
            </View>
            {!acct.nameVerified && <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 8 }}>Bank name checks aren’t switched on in this test version, so check the name carefully.</Text>}
            <View style={{ height: 14 }} />
            <Button title="Change account" variant="soft" onPress={() => setEditing(true)} />
          </Card>
        )}

        {showForm && acct !== undefined && (
          <Card>
            <Field label="Bank" value={bank} onChangeText={setBank} placeholder="e.g. GTBank" />
            <Field label="Name on the account" value={name} onChangeText={setName} />
            <Field label="Account number" value={num} onChangeText={(v) => setNum(v.replace(/\D/g, ''))} placeholder="10 digits" keyboardType="number-pad" maxLength={10} />
            <Button title="Save account" busy={busy} disabled={num.length !== 10 || !bank.trim() || !name.trim()} onPress={save} />
            {editing && <LinkButton title="Cancel" onPress={() => setEditing(false)} muted />}
          </Card>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: 20, paddingTop: 8, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 8 },
  bank: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
