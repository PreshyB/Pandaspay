import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../api/client';
import type { DeliverySpeed, DeliveryZone, SellerDelivery } from '../api/types';
import { feeLabel, speedLabel, TIME_PRESETS, windowLabel, zoneLabel } from '../lib/delivery';
import { NIGERIAN_STATES } from '../lib/states';
import { useDevIdentity } from '../lib/useDevIdentity';
import { BackBar } from '../components/ui';
import { useTokens } from '../theme/tokens';

function Chips<T extends string>({ options, value, onChange }: { options: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void }) {
  const t = useTokens();
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <TouchableOpacity key={o.id} onPress={() => onChange(o.id)} style={[styles.chip, { borderColor: value === o.id ? t.primary : t.lineStrong, backgroundColor: value === o.id ? t.primarySoft : 'transparent' }]}>
          <Text style={{ color: value === o.id ? t.primary : t.ink }}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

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
  if (!seller) return <View style={[styles.page, { backgroundColor: t.paper }]}><Text style={{ color: t.ink }}>Delivery setup is part of the seller tools.</Text></View>;
  if (!info) return <View style={[styles.page, { backgroundColor: t.paper }]}><Text style={{ color: error ? t.alert : t.muted }}>{error ?? 'Loading…'}</Text></View>;

  const storeState = info.storeState;
  const preset = TIME_PRESETS.find((p) => p.id === timeId)!;
  const feeNumber = Number(fee);
  const feeOk = !charge || (Number.isFinite(feeNumber) && feeNumber > 0);
  const matches = stateDraft && !NIGERIAN_STATES.includes(stateDraft) ? NIGERIAN_STATES.filter((s) => s.toLowerCase().includes(stateDraft.toLowerCase())).slice(0, 5) : [];
  const stateValid = NIGERIAN_STATES.includes(stateDraft);
  const card = [styles.card, { backgroundColor: t.surface, borderColor: t.line }];
  const input = [styles.input, { borderColor: t.lineStrong, color: t.ink }];

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <BackBar />
      <Text style={[styles.title, { color: t.ink }]}>Delivery and shipping</Text>
      <Text style={{ color: t.inkSoft, lineHeight: 21, marginBottom: 16 }}>You decide what delivery costs and how long it takes. Buyers see this exact promise at checkout, so set what you can keep to.</Text>
      {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}

      <View style={card}>
        <Text style={[styles.h, { color: t.ink }]}>Store location</Text>
        <Text style={{ color: t.muted, marginBottom: 10 }}>Zones are named from this: “Within {storeState ?? 'your state'}” and “Outside {storeState ?? 'your state'}”.</Text>
        <TextInput style={input} value={stateDraft} onChangeText={setStateDraft} placeholder="State, e.g. Lagos" placeholderTextColor={t.muted} autoCorrect={false} />
        {matches.map((s) => (
          <TouchableOpacity key={s} onPress={() => setStateDraft(s)} style={{ paddingVertical: 8 }}>
            <Text style={{ color: t.primary }}>{s}</Text>
          </TouchableOpacity>
        ))}
        <TextInput style={input} value={cityDraft} onChangeText={setCityDraft} placeholder="City or town (optional)" placeholderTextColor={t.muted} />
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: t.primary, opacity: busy || !stateValid || (stateDraft === storeState && cityDraft === (info.storeCity ?? '')) ? 0.5 : 1 }]}
          disabled={busy || !stateValid || (stateDraft === storeState && cityDraft === (info.storeCity ?? ''))}
          onPress={() => run(() => api.setStoreLocation(seller.id, stateDraft, cityDraft))}
        >
          <Text style={styles.btnText}>{storeState ? 'Update location' : 'Save location'}</Text>
        </TouchableOpacity>
      </View>

      {storeState && (
        <View style={card}>
          <Text style={[styles.h, { color: t.ink }]}>Your delivery options</Text>
          {info.options.length === 0 && !adding && <Text style={{ color: t.inkSoft, marginBottom: 12 }}>No delivery zones yet. Add at least one so buyers know what delivery costs and when it arrives.</Text>}
          {info.options.map((o) => (
            <View key={o.id} style={[styles.zone, { borderColor: t.line, opacity: o.isActive ? 1 : 0.6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.ink, fontWeight: '600' }}>{zoneLabel(o.zone, storeState, info.storeCity)} · {speedLabel(o.speed)}</Text>
                <Text style={{ color: t.muted }}>{windowLabel(o.minHours, o.maxHours)} · {feeLabel(o.feeMinor)}</Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Switch value={o.isActive} disabled={busy} onValueChange={(v) => run(() => api.setDeliveryActive(o.id, seller.id, v))} />
                <Text style={{ color: t.muted, fontSize: 11 }}>{o.isActive ? 'Active' : 'Paused'}</Text>
              </View>
            </View>
          ))}

          {!adding ? (
            <TouchableOpacity style={[styles.btn, { backgroundColor: t.primarySoft, marginTop: 10 }]} onPress={() => setAdding(true)}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>{info.options.length ? 'Add another zone' : 'Add your first zone'}</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.label, { color: t.muted }]}>Zone</Text>
              <Chips<DeliveryZone>
                value={zone}
                onChange={setZone}
                options={(['SAME_CITY', 'WITHIN_STATE', 'OUTSIDE_STATE'] as DeliveryZone[]).filter((z) => z !== 'SAME_CITY' || !!info.storeCity).map((z) => ({ id: z, label: zoneLabel(z, storeState, info.storeCity) }))}
              />
              <Text style={[styles.label, { color: t.muted }]}>Speed</Text>
              <Chips<DeliverySpeed> value={speed} onChange={setSpeed} options={[{ id: 'STANDARD', label: 'Standard' }, { id: 'EXPRESS', label: 'Express (add-on)' }]} />
              <Text style={[styles.label, { color: t.muted }]}>Fee</Text>
              <Chips<'free' | 'fee'> value={charge ? 'fee' : 'free'} onChange={(v) => setCharge(v === 'fee')} options={[{ id: 'free', label: 'Free delivery' }, { id: 'fee', label: 'Charge a fee' }]} />
              {charge && <TextInput style={input} value={fee} onChangeText={setFee} keyboardType="numeric" placeholder="Fee in NGN, e.g. 2000" placeholderTextColor={t.muted} />}
              <Text style={[styles.label, { color: t.muted }]}>Delivery time</Text>
              <Chips<string> value={timeId} onChange={setTimeId} options={TIME_PRESETS.map((p) => ({ id: p.id, label: p.label }))} />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                <TouchableOpacity
                  style={[styles.btn, { flex: 1, backgroundColor: t.primary, opacity: busy || !feeOk ? 0.5 : 1 }]}
                  disabled={busy || !feeOk}
                  onPress={() =>
                    run(async () => {
                      await api.saveDeliveryOption({ sellerId: seller.id, zone, speed, feeMinor: charge ? Math.round(feeNumber * 100) : 0, minHours: preset.min, maxHours: preset.max });
                      setAdding(false);
                      setCharge(false);
                      setFee('');
                    })
                  }
                >
                  <Text style={styles.btnText}>Save zone</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, { flex: 1, borderWidth: 1, borderColor: t.lineStrong }]} onPress={() => setAdding(false)}>
                  <Text style={{ color: t.ink, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>Saving a zone and speed you already have updates it.</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 16 },
  h: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  label: { fontSize: 13, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 10 },
  btn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  zone: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingVertical: 10 },
});
