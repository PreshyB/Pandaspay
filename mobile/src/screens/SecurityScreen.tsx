import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { MySession } from '../api/types';
import { Button, Field } from '../components/ui';
import type { RootStackParamList } from '../navigation';
import { useAccount } from '../lib/useDevIdentity';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Security'>;

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

/** Your password and the devices you are signed in on. */
export default function SecurityScreen({ navigation }: Props) {
  const t = useTokens();
  const { user } = useAccount();
  const [sessions, setSessions] = useState<MySession[] | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.mySessions().then(setSessions).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load your sign-ins.'));
  }, []);
  useEffect(load, [load]);

  async function change() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setMsg('Password changed. Your other devices have been signed out.');
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not change your password.');
    } finally {
      setBusy(false);
    }
  }

  async function end(id: string) {
    try {
      await api.endSession(id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not end that sign-in.');
    }
  }

  const card = { backgroundColor: t.surface, borderColor: t.line };
  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={{ color: t.primary, marginBottom: 12 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={[styles.title, { color: t.ink }]}>Security</Text>

      <View style={[styles.card, card]}>
        <Text style={[styles.h, { color: t.ink }]}>Your password</Text>
        {user?.hasPassword ? (
          <>
            <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" />
            <Field label="New password" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" />
            <Text style={{ color: t.muted, fontSize: 12, marginBottom: 10 }}>At least 8 characters. Changing it signs out your other devices.</Text>
            {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
            {msg && <Text style={{ color: t.protected, marginBottom: 10 }}>{msg}</Text>}
            <Button title="Change password" busy={busy} disabled={!current || next.length < 8} onPress={change} />
          </>
        ) : (
          <Text style={{ color: t.inkSoft, lineHeight: 21 }}>
            This account has no password yet. Sign out, then on the sign-in screen choose "Forgot your password, or never set one?" to set one with an emailed code.
          </Text>
        )}
      </View>

      <View style={[styles.card, card, { marginTop: 14 }]}>
        <Text style={[styles.h, { color: t.ink }]}>Where you are signed in</Text>
        {!sessions && <Text style={{ color: t.muted }}>Loading…</Text>}
        {sessions?.map((s) => (
          <View key={s.id} style={{ marginBottom: 12 }}>
            <Text style={{ color: t.ink, fontWeight: '600' }}>{s.current ? 'This device' : 'Another device'}</Text>
            <Text style={{ color: t.muted, fontSize: 13 }}>
              {s.method === 'PASSWORD' ? 'Password' : 'Emailed code'} · signed in {when(s.createdAt)} · last active {when(s.lastSeenAt)}
            </Text>
            {!s.current && (
              <TouchableOpacity style={[styles.btn, { borderColor: t.lineStrong }]} onPress={() => end(s.id)}>
                <Text style={{ color: t.ink, fontWeight: '600' }}>Sign this device out</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  h: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center', marginTop: 8 },
});
