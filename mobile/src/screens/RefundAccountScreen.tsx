import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { RefundAccountInfo } from '../api/types';
import { Button, Field, BackBar } from '../components/ui';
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

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <BackBar />
      <Text style={[styles.title, { color: t.ink }]}>Refund account</Text>
      <Text style={{ color: t.inkSoft, lineHeight: 21, marginBottom: 16 }}>If a refund is ever approved, this is where we’d send it. Use a bank account in your own name.</Text>
      {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        {acct === undefined && !error && <Text style={{ color: t.muted }}>Loading…</Text>}
        {acct && !editing && (
          <>
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>{acct.accountName}</Text>
            <Text style={{ color: t.inkSoft, marginBottom: 10 }}>{acct.bankName} {acct.accountNumberMasked}</Text>
            <View style={[styles.note, { backgroundColor: acct.nameVerified ? t.protectedSoft : t.amberSoft }]}>
              <Text style={{ color: t.ink }}>
                {acct.nameVerified ? 'Account name confirmed with the bank.' : 'Not confirmed with the bank yet. Bank name checks aren’t switched on in this test version, so check the name carefully.'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setEditing(true)}><Text style={{ color: t.primary, fontWeight: '600' }}>Change account</Text></TouchableOpacity>
          </>
        )}
        {acct === null && !editing && (
          <>
            <Text style={{ color: t.muted, marginBottom: 12 }}>You haven’t added one yet.</Text>
            <Button title="Add refund account" onPress={() => setEditing(true)} />
          </>
        )}
        {editing && (
          <>
            <Field label="Bank" value={bank} onChangeText={setBank} />
            <Field label="Name on the account" value={name} onChangeText={setName} />
            <Field label="Account number (10 digits)" value={num} onChangeText={(v) => setNum(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={10} />
            <Button title="Save account" busy={busy} disabled={num.length !== 10 || !bank.trim() || !name.trim()} onPress={save} />
            <TouchableOpacity style={{ marginTop: 12 }} onPress={() => setEditing(false)}><Text style={{ color: t.primary }}>Cancel</Text></TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  note: { borderRadius: 8, padding: 10, marginBottom: 12 },
});
