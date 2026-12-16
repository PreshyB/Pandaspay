import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { FundsSummary, PayoutAccountInfo, PayoutRequestRow } from '../api/types';
import { formatMoney } from '../lib/money';
import { useDevIdentity } from '../lib/useDevIdentity';
import { BackBar } from '../components/ui';
import { useTokens } from '../theme/tokens';

/** A view of the seller's sales and payouts. This is not a wallet: PayTight's licensed partner holds the money. */
export default function SellerPayoutsScreen() {
  const t = useTokens();
  const { user: seller, loading } = useDevIdentity('seller');
  const [sum, setSum] = useState<FundsSummary | null>(null);
  const [acct, setAcct] = useState<PayoutAccountInfo | null | undefined>(undefined);
  const [reqs, setReqs] = useState<PayoutRequestRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState('');
  const [name, setName] = useState('');
  const [num, setNum] = useState('');

  const load = useCallback(() => {
    if (!seller) return;
    Promise.all([api.fundsSummary(seller.id), api.payoutAccount(seller.id), api.myPayoutRequests(seller.id)])
      .then(([s, a, r]) => {
        setSum(s);
        setAcct(a);
        setReqs(r);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load this page.'));
  }, [seller]);
  useEffect(load, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;
  if (!seller) return <View style={[styles.page, { backgroundColor: t.paper }]}><Text style={{ color: t.ink }}>Seller tools switch on once your application is approved.</Text></View>;

  const cur = sum?.currency ?? 'NGN';
  const money = (v: string) => formatMoney(v, cur);
  const eligible = sum ? BigInt(sum.eligibleMinor) > BigInt(0) : false;
  const tiles: Array<[string, string, string]> = sum
    ? [
        ['Pending settlement', sum.pendingSettlementMinor, 'Paid by buyers; released after delivery is confirmed or the protection window passes.'],
        ['Eligible for payout', sum.eligibleMinor, 'Ready for you to request.'],
        ['Payout requested', sum.payoutRequestedMinor, 'Waiting for PayTight to approve.'],
        ['Paid out', sum.paidOutMinor, 'Sent to your bank account.'],
        ['On hold', sum.onHoldMinor, 'A buyer opened a dispute on these.'],
      ]
    : [];
  const card = [styles.card, { backgroundColor: t.surface, borderColor: t.line }];
  const input = [styles.input, { borderColor: t.lineStrong, color: t.ink }];

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <BackBar />
      <Text style={[styles.title, { color: t.ink }]}>Sales and payouts</Text>
      <Text style={{ color: t.inkSoft, lineHeight: 21, marginBottom: 16 }}>This is a view of your sales, not a wallet. Payments are held by PayTight’s licensed payment partner until they’re released.</Text>
      {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
      {!sum && !error && <Text style={{ color: t.muted }}>Loading…</Text>}

      {sum && (
        <>
          {tiles.map(([title, v, d]) => (
            <View key={title} style={card}>
              <Text style={{ color: t.muted, fontSize: 12 }}>{title}</Text>
              <Text style={{ color: t.ink, fontSize: 22, fontWeight: '700', marginVertical: 2 }}>{money(v)}</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>{d}</Text>
            </View>
          ))}
          <Text style={{ color: t.muted, fontSize: 12, marginBottom: 14 }}>Amounts are what you receive after PayTight’s 1% seller fee. The buyer’s 1% protection fee is paid on top and is not taken from you.</Text>

          <View style={card}>
            <Text style={[styles.h, { color: t.ink }]}>Get paid</Text>
            {acct && !editing ? (
              <>
                <Text style={{ color: t.inkSoft, marginBottom: 8 }}>Payouts go to <Text style={{ fontWeight: '700', color: t.ink }}>{acct.accountName}</Text>, {acct.bankName} {acct.accountNumberMasked}.</Text>
                <TouchableOpacity onPress={() => setEditing(true)}><Text style={{ color: t.primary, fontWeight: '600' }}>Change account</Text></TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={{ color: t.muted, marginBottom: 10 }}>Where should released money go? Use a bank account in your own name.</Text>
                <TextInput style={input} value={bank} onChangeText={setBank} placeholder="Bank" placeholderTextColor={t.muted} />
                <TextInput style={input} value={name} onChangeText={setName} placeholder="Name on the account" placeholderTextColor={t.muted} />
                <TextInput style={input} value={num} onChangeText={(v) => setNum(v.replace(/\D/g, ''))} placeholder="10-digit account number" placeholderTextColor={t.muted} keyboardType="number-pad" maxLength={10} />
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: t.primary, opacity: busy || num.length !== 10 || !bank.trim() || !name.trim() ? 0.5 : 1 }]}
                  disabled={busy || num.length !== 10 || !bank.trim() || !name.trim()}
                  onPress={() =>
                    run(async () => {
                      setAcct(await api.savePayoutAccount(seller.id, { bankName: bank.trim(), accountName: name.trim(), accountNumber: num }));
                      setEditing(false);
                      setNum('');
                    })
                  }
                >
                  <Text style={styles.btnText}>Save account</Text>
                </TouchableOpacity>
                <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>Test version: the account name isn’t checked with the bank yet.</Text>
              </>
            )}
            <Text style={{ color: t.muted, marginVertical: 12 }}>Payout limits: <Text style={{ fontWeight: '700' }}>to be confirmed.</Text> Any daily limit will be shown here before you ask.</Text>

            {!confirming ? (
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: t.primary, opacity: busy || !acct || !eligible ? 0.5 : 1 }]}
                disabled={busy || !acct || !eligible}
                onPress={() => setConfirming(true)}
              >
                <Text style={styles.btnText}>{eligible ? `Request payout of ${money(sum.eligibleMinor)}` : 'Nothing to request yet'}</Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.notice, { backgroundColor: t.amberSoft }]}>
                <Text style={{ color: t.ink, lineHeight: 21 }}>
                  <Text style={{ fontWeight: '700' }}>Confirm: </Text>request {money(sum.eligibleMinor)} to {acct?.accountName}, {acct?.bankName} {acct?.accountNumberMasked}. PayTight reviews every payout request before money moves.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <TouchableOpacity style={[styles.btn, { flex: 1, backgroundColor: t.primary, opacity: busy ? 0.5 : 1 }]} disabled={busy} onPress={() => run(async () => { await api.requestPayout(seller.id); setConfirming(false); load(); })}>
                    <Text style={styles.btnText}>{busy ? 'Requesting…' : 'Confirm request'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btn, { flex: 1, borderWidth: 1, borderColor: t.lineStrong }]} disabled={busy} onPress={() => setConfirming(false)}>
                    <Text style={{ color: t.ink, fontWeight: '600' }}>Go back</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {reqs.length > 0 && (
            <View style={card}>
              <Text style={[styles.h, { color: t.ink }]}>Payout requests</Text>
              {reqs.map((r) => (
                <Text key={r.id} style={{ color: t.inkSoft, marginBottom: 6 }}>
                  {money(r.amountMinor)} · {r.status === 'REQUESTED' ? 'Waiting for approval' : r.status === 'APPROVED' ? 'Approved and sent' : 'Not approved'}
                  {r.reviewNote ? ` · ${r.reviewNote}` : ''}
                  {r.skippedPaymentIds?.length ? ` · ${r.skippedPaymentIds.length} left out (on hold)` : ''}
                </Text>
              ))}
            </View>
          )}

          <View style={card}>
            <Text style={[styles.h, { color: t.ink }]}>Sales</Text>
            {sum.items.length === 0 ? <Text style={{ color: t.muted }}>Paid orders will appear here.</Text> : sum.items.map((i) => (
              <Text key={i.paymentId} style={{ color: t.inkSoft, marginBottom: 6 }}>
                {money(i.amountMinor)} · {i.bucket.replace(/_/g, ' ').toLowerCase()} · {new Date(i.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
              </Text>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 12 },
  h: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 10 },
  btn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  notice: { borderRadius: 10, padding: 14 },
});
