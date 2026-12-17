import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import type { FundsSummary, PayoutAccountInfo, PayoutRequestRow } from '../api/types';
import { formatMoney } from '../lib/money';
import { useDevIdentity } from '../lib/useDevIdentity';
import { BackBar, Button, Card, EmptyState, Field, LinkButton, Pill, Row, SectionHead } from '../components/ui';
import { shadow, useTokens } from '../theme/tokens';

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
  if (!seller)
    return (
      <View style={[styles.flex, { backgroundColor: t.paper }]}>
        <ScrollView contentContainerStyle={styles.page}><BackBar /><EmptyState title="Seller tools" body="Seller tools switch on once your application is approved." /></ScrollView>
      </View>
    );

  const cur = sum?.currency ?? 'NGN';
  const money = (v: string) => formatMoney(v, cur);
  const eligible = sum ? BigInt(sum.eligibleMinor) > BigInt(0) : false;
  const canSave = num.length === 10 && !!bank.trim() && !!name.trim();

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.paper }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Sales and payouts</Text>
        <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 18 }}>This is a view of your sales, not a wallet. Payments are held by PayTight’s licensed payment partner until they’re released.</Text>
        {error && <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>}
        {!sum && !error && <Text style={{ color: t.muted }}>Loading…</Text>}

        {sum && (
          <View>
            <View style={[styles.lead, { backgroundColor: t.hero }, shadow.card]}>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' }}>Ready to withdraw</Text>
              <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800', marginTop: 4 }}>{money(sum.eligibleMinor)}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.8)', marginTop: 6, lineHeight: 20 }}>{eligible ? 'Released to you and ready to request.' : 'Nothing to request yet. Money appears here once a buyer confirms delivery or the protection window ends.'}</Text>
            </View>

            <Card>
              <Row label="Awaiting delivery" value={money(sum.pendingSettlementMinor)} />
              <Row label="Payout requested" value={money(sum.payoutRequestedMinor)} />
              <Row label="Paid out" value={money(sum.paidOutMinor)} />
              <Row label="On hold (disputes)" value={money(sum.onHoldMinor)} tone={sum.onHoldMinor === '0' ? 'muted' : undefined} />
              <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 4 }}>Amounts are what you receive after PayTight’s 1% seller fee. The buyer’s 1% protection fee is paid on top and isn’t taken from you.</Text>
            </Card>

            <SectionHead title="Where your money goes" />
            <Card>
              {acct && !editing ? (
                <View>
                  <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>{acct.accountName}</Text>
                  <Text style={{ color: t.inkSoft, marginTop: 2 }}>{acct.bankName} · {acct.accountNumberMasked}</Text>
                  <LinkButton title="Change account" onPress={() => setEditing(true)} align="left" />
                </View>
              ) : (
                <View>
                  <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 14 }}>Where should released money go? Use a bank account in your own name.</Text>
                  <Field label="Bank" value={bank} onChangeText={setBank} placeholder="e.g. GTBank" />
                  <Field label="Name on the account" value={name} onChangeText={setName} />
                  <Field label="Account number" value={num} onChangeText={(v) => setNum(v.replace(/\D/g, ''))} placeholder="10 digits" keyboardType="number-pad" maxLength={10} />
                  <Button
                    title="Save account"
                    busy={busy}
                    disabled={!canSave}
                    onPress={() =>
                      run(async () => {
                        setAcct(await api.savePayoutAccount(seller.id, { bankName: bank.trim(), accountName: name.trim(), accountNumber: num }));
                        setEditing(false);
                        setNum('');
                      })
                    }
                  />
                  {editing && <LinkButton title="Cancel" onPress={() => setEditing(false)} muted />}
                  <Text style={{ color: t.muted, fontSize: 13, marginTop: 10 }}>Test version: the account name isn’t checked with the bank yet.</Text>
                </View>
              )}
            </Card>

            <SectionHead title="Request a payout" />
            {!confirming ? (
              <Card>
                <Text style={{ color: t.muted, lineHeight: 20, marginBottom: 14 }}>Payout limits: to be confirmed. Any daily limit will be shown here before you ask.</Text>
                <Button title={eligible ? `Request ${money(sum.eligibleMinor)}` : 'Nothing to request yet'} disabled={!acct || !eligible} onPress={() => setConfirming(true)} />
                {!acct && eligible && <Text style={{ color: t.amber, marginTop: 10, fontWeight: '600' }}>Add your bank account above first.</Text>}
              </Card>
            ) : (
              <Card tone="amber">
                <Text style={{ color: t.ink, lineHeight: 22 }}>
                  <Text style={{ fontWeight: '800' }}>Confirm: </Text>request {money(sum.eligibleMinor)} to {acct?.accountName}, {acct?.bankName} {acct?.accountNumberMasked}. PayTight reviews every payout request before money moves.
                </Text>
                <View style={{ height: 16 }} />
                <Button title="Confirm request" busy={busy} onPress={() => run(async () => { await api.requestPayout(seller.id); setConfirming(false); load(); })} />
                <LinkButton title="Go back" onPress={() => setConfirming(false)} muted />
              </Card>
            )}

            {reqs.length > 0 && (
              <View>
                <SectionHead title="Payout requests" />
                <Card>
                  {reqs.map((r, idx) => (
                    <View key={r.id} style={[styles.line, idx < reqs.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: t.ink, fontWeight: '800' }}>{money(r.amountMinor)}</Text>
                        {(r.reviewNote || r.skippedPaymentIds?.length) ? (
                          <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
                            {[r.reviewNote, r.skippedPaymentIds?.length ? `${r.skippedPaymentIds.length} left out (on hold)` : ''].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <Pill text={r.status === 'REQUESTED' ? 'Waiting for approval' : r.status === 'APPROVED' ? 'Approved and sent' : 'Not approved'} tone={r.status === 'REQUESTED' ? 'amber' : r.status === 'APPROVED' ? 'protected' : 'alert'} />
                    </View>
                  ))}
                </Card>
              </View>
            )}

            <SectionHead title="Sales" />
            <Card>
              {sum.items.length === 0 ? (
                <Text style={{ color: t.muted }}>Paid orders will appear here.</Text>
              ) : (
                sum.items.map((i, idx) => (
                  <View key={i.paymentId} style={[styles.line, idx < sum.items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: t.ink, fontWeight: '700' }}>{money(i.amountMinor)}</Text>
                      <Text style={{ color: t.muted, fontSize: 13, textTransform: 'capitalize' }}>{i.bucket.replace(/_/g, ' ').toLowerCase()}</Text>
                    </View>
                    <Text style={{ color: t.muted }}>{new Date(i.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</Text>
                  </View>
                ))
              )}
            </Card>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: 20, paddingTop: 8, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 8 },
  lead: { borderRadius: 24, padding: 20, marginBottom: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, minHeight: 56 },
});
