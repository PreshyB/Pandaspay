import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { MySession } from '../api/types';
import { BackBar, Button, Card, Field, Pill, SectionHead } from '../components/ui';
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

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <BackBar />
      <Text style={[styles.title, { color: t.ink }]}>Password and sign-ins</Text>

      <SectionHead title="Your password" />
      <Card>
        {user?.hasPassword ? (
          <View>
            <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" />
            <Field label="New password" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" hint="At least 8 characters. Changing it signs out your other devices." />
            {error && <Text style={{ color: t.alert, marginBottom: 12, fontWeight: '600' }}>{error}</Text>}
            {msg && <Text style={{ color: t.protected, marginBottom: 12, fontWeight: '600' }}>{msg}</Text>}
            <Button title="Change password" busy={busy} disabled={!current || next.length < 8} onPress={change} />
          </View>
        ) : (
          <Text style={{ color: t.inkSoft, lineHeight: 22 }}>
            This account has no password yet. Log out, then on the sign-in screen choose “Forgot your password, or never set one?” to set one with an emailed code.
          </Text>
        )}
      </Card>

      <SectionHead title="Where you’re signed in" />
      {!sessions && <Text style={{ color: t.muted }}>Loading…</Text>}
      {sessions?.map((s) => (
        <Card key={s.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>{s.current ? 'This device' : 'Another device'}</Text>
            {s.current && <Pill text="You are here" />}
          </View>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
            {s.method === 'PASSWORD' ? 'Password' : 'Emailed code'} · signed in {when(s.createdAt)}
          </Text>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>Last active {when(s.lastSeenAt)}</Text>
          {!s.current && (
            <View style={{ marginTop: 12 }}>
              <Button title="Sign this device out" variant="secondary" onPress={() => end(s.id)} />
            </View>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 8, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 18 },
});
