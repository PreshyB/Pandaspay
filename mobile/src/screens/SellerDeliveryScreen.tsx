import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { DeliverySpeed, DeliveryZone, SellerDelivery } from '../api/types';
import { feeLabel, speedLabel, TIME_PRESETS, windowLabel, zoneLabel } from '../lib/delivery';
import { NIGERIAN_STATES } from '../lib/states';
import { useDevIdentity } from '../lib/useDevIdentity';
import { BackBar, Button, Card, EmptyState, Field, LinkButton, SectionHead } from '../components/ui';
import { useTokens } from '../theme/tokens';

function Chips<T extends string>({ options, value, onChange }: { options: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void }) {
  const t = useTokens();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <TouchableOpacity key={o.id} onPress={() => onChange(o.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, { borderColor: on ? t.primary : t.lineStrong, backgroundColor: on ? t.primarySoft : 'transparent' }]}>
            <Text style={{ color: on ? t.primary : t.ink, fontWeight: on ? '800' : '600' }}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const Label = ({ children }: { children: string }) => {
  const t = useTokens();
  return <Text style={[styles.label, { color: t.ink }]}>{children}</Text>;
};

/** Where the seller ships from, and what delivery costs and how long it takes: buyers see exactly this at checkout. */
export default function SellerDeliveryScreen() {
  const t = useTokens();
  const { user: seller, loading } = useDevIdentity('seller');
  const [info, setInfo] = useState<SellerDelivery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stateDraft, setStateDraft] = useState('');
  const [cityDraft, setCityDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [zone, setZone] = useState<DeliveryZone>('WITHIN_STATE');
  const [speed, setSpeed] = useState<DeliverySpeed>('STANDARD');
  const [charge, setCharge] = useState(false);
  const [fee, setFee] = useState('');
  const [timeId, setTimeId] = useState('sameday');

  const refresh = useCallback(() => {
    if (!seller) return;
    api
      .getSellerDelivery(seller.id)
      .then((d) => {
        setInfo(d);
        setStateDraft((cur) => cur || d.storeState || '');
        setCityDraft((cur) => cur || d.storeCity || '');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load your delivery setup.'));
  }, [seller]);
  useEffect(refresh, [refresh]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      refresh();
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
        <ScrollView contentContainerStyle={styles.page}><BackBar /><EmptyState title="Seller tools" body="Delivery setup is part of the seller tools." /></ScrollView>
      </View>
    );
  if (!info)
    return (
      <View style={[styles.flex, { backgroundColor: t.paper }]}>
        <View style={styles.page}><BackBar /><Text style={{ color: error ? t.alert : t.muted, marginTop: 12 }}>{error ?? 'Loading…'}</Text></View>
      </View>
    );

  const storeState = info.storeState;
  const preset = TIME_PRESETS.find((p) => p.id === timeId)!;
  const feeNumber = Number(fee);
  const feeOk = !charge || (Number.isFinite(feeNumber) && feeNumber > 0);
  const matches = stateDraft && !NIGERIAN_STATES.includes(stateDraft) ? NIGERIAN_STATES.filter((s) => s.toLowerCase().includes(stateDraft.toLowerCase())).slice(0, 5) : [];
  const stateValid = NIGERIAN_STATES.includes(stateDraft);
  const unchanged = stateDraft === storeState && cityDraft === (info.storeCity ?? '');

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.paper }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>Delivery and shipping</Text>
        <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 18 }}>You decide what delivery costs and how long it takes. Buyers see this exact promise at checkout, so set what you can keep to.</Text>
        {error && <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>}

        <SectionHead title="Store location" step={1} hint={`Zones are named from this: “Within ${storeState ?? 'your state'}” and “Outside ${storeState ?? 'your state'}”.`} />
        <Card>
          <Field label="State" value={stateDraft} onChangeText={setStateDraft} placeholder="e.g. Lagos" autoCorrect={false} error={stateDraft && !stateValid && matches.length === 0 ? 'Pick one of the 36 states or the FCT' : null} />
          {matches.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4, marginBottom: 14 }}>
              {matches.map((s) => (
                <TouchableOpacity key={s} onPress={() => setStateDraft(s)} style={[styles.chip, { borderColor: t.primary, backgroundColor: t.primarySoft }]}>
                  <Text style={{ color: t.primary, fontWeight: '700' }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Field label="City or town (optional)" value={cityDraft} onChangeText={setCityDraft} />
          <Button title={storeState ? 'Update location' : 'Save location'} busy={busy} disabled={!stateValid || unchanged} onPress={() => run(() => api.setStoreLocation(seller.id, stateDraft, cityDraft))} />
        </Card>

        {storeState && (
          <View>
            <SectionHead title="Your delivery options" step={2} />
            {info.options.length === 0 && !adding && (
              <Card tone="amber"><Text style={{ color: t.inkSoft, lineHeight: 22 }}>No delivery zones yet. Add at least one so buyers know what delivery costs and when it arrives.</Text></Card>
            )}
            {info.options.map((o) => (
              <Card key={o.id} style={{ opacity: o.isActive ? 1 : 0.65 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>{zoneLabel(o.zone, storeState, info.storeCity)}</Text>
                    <Text style={{ color: t.inkSoft, marginTop: 2 }}>{speedLabel(o.speed)} · {feeLabel(o.feeMinor)}</Text>
                    <Text style={{ color: t.muted, marginTop: 2 }}>{windowLabel(o.minHours, o.maxHours)}</Text>
                  </View>
                  <View style={{ alignItems: 'center', minWidth: 64 }}>
                    <Switch value={o.isActive} disabled={busy} onValueChange={(v) => run(() => api.setDeliveryActive(o.id, seller.id, v))} accessibilityLabel={`${zoneLabel(o.zone, storeState, info.storeCity)} ${o.isActive ? 'active' : 'paused'}`} />
                    <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{o.isActive ? 'Active' : 'Paused'}</Text>
                  </View>
                </View>
              </Card>
            ))}

            {!adding ? (
              <Button title={info.options.length ? '+ Add another zone' : '+ Add your first zone'} variant="soft" onPress={() => setAdding(true)} />
            ) : (
              <Card>
                <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17 }}>New delivery zone</Text>
                <Label>Where to</Label>
                <Chips<DeliveryZone>
                  value={zone}
                  onChange={setZone}
                  options={(['SAME_CITY', 'WITHIN_STATE', 'OUTSIDE_STATE'] as DeliveryZone[]).filter((z) => z !== 'SAME_CITY' || !!info.storeCity).map((z) => ({ id: z, label: zoneLabel(z, storeState, info.storeCity) }))}
                />
                <Label>Speed</Label>
                <Chips<DeliverySpeed> value={speed} onChange={setSpeed} options={[{ id: 'STANDARD', label: 'Standard' }, { id: 'EXPRESS', label: 'Express (add-on)' }]} />
                <Label>Fee</Label>
                <Chips<'free' | 'fee'> value={charge ? 'fee' : 'free'} onChange={(v) => setCharge(v === 'fee')} options={[{ id: 'free', label: 'Free delivery' }, { id: 'fee', label: 'Charge a fee' }]} />
                {charge && (
                  <View style={{ marginTop: 14 }}>
                    <Field label="Fee (₦)" value={fee} onChangeText={(v) => setFee(v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" placeholder="e.g. 2000" />
                  </View>
                )}
                <Label>Delivery time</Label>
                <Chips<string> value={timeId} onChange={setTimeId} options={TIME_PRESETS.map((p) => ({ id: p.id, label: p.label }))} />
                <View style={{ height: 20 }} />
                <Button
                  title="Save zone"
                  busy={busy}
                  disabled={!feeOk}
                  onPress={() =>
                    run(async () => {
                      await api.saveDeliveryOption({ sellerId: seller.id, zone, speed, feeMinor: charge ? Math.round(feeNumber * 100) : 0, minHours: preset.min, maxHours: preset.max });
                      setAdding(false);
                      setCharge(false);
                      setFee('');
                    })
                  }
                />
                <LinkButton title="Cancel" onPress={() => setAdding(false)} muted />
                <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center' }}>Saving a zone and speed you already have updates it.</Text>
              </Card>
            )}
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
  label: { fontSize: 14, fontWeight: '700', marginTop: 18, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
});
