import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { Button, Field } from '../components/ui';
import type { RootStackParamList } from '../navigation';
import { setToken } from '../lib/session';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'SignIn'>;
type Flow = 'password' | 'create' | 'reset' | 'code';

const TITLES: Record<Flow, string> = { password: 'Sign in', create: 'Create your account', reset: 'Reset your password', code: 'Sign in with a code' };

/**
 * Sign in with email and password. New accounts choose a password and confirm their email with a 6-digit code.
 * A forgotten (or never set) password is reset the same way, and a code alone can still sign in.
 */
export default function SignInScreen({ route }: Props) {
  const t = useTokens();
  const [flow, setFlow] = useState<Flow>(route.params?.mode === 'create' ? 'create' : 'password');
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const address = email.trim().toLowerCase();
  const go = (next: Flow) => {
    setFlow(next);
    setStep('form');
    setError(null);
    setCode('');
  };

  async function submitForm() {
    setBusy(true);
    setError(null);
    try {
      if (flow === 'password') {
        const { token } = await api.loginWithPassword(address, password);
        await setToken(token); // signing in swaps the signed-out screens for the dashboard by itself
        return;
      }
      if (flow === 'create') await api.createUser({ email: address, fullName: fullName.trim() });
      const r = await api.requestCode(address);
      setDevCode(r.devCode ?? null);
      setEmail(address);
      setStep('code');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function submitCode() {
    setBusy(true);
    setError(null);
    try {
      const { token } = flow === 'code' ? await api.verifyCode(address, code.trim()) : await api.setPassword(address, code.trim(), password);
      await setToken(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code is not right.');
    } finally {
      setBusy(false);
    }
  }

  const passwordOk = password.length >= 8;
  const formReady =
    flow === 'password' ? address.includes('@') && password.length > 0 : flow === 'create' ? address.includes('@') && fullName.trim().length >= 2 && passwordOk : address.includes('@');
  const needsNewPassword = flow === 'reset'; // asked for on the code step
  const codeReady = code.length === 6 && (!needsNewPassword || passwordOk);

  const link = (label: string, onPress: () => void) => (
    <TouchableOpacity style={{ marginTop: 14 }} onPress={onPress}>
      <Text style={{ color: t.primary }}>{label}</Text>
    </TouchableOpacity>
  );

  const passwordField = (label: string) => (
    <>
      <Field label={label} value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} textContentType={flow === 'password' ? 'password' : 'newPassword'} />
      <TouchableOpacity style={{ marginTop: -4, marginBottom: 12 }} onPress={() => setShow((v) => !v)}>
        <Text style={{ color: t.primary, fontSize: 13 }}>{show ? 'Hide password' : 'Show password'}</Text>
      </TouchableOpacity>
    </>
  );

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: t.ink }]}>{step === 'code' ? 'Check your email' : TITLES[flow]}</Text>
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        {step === 'form' ? (
          <>
            {flow === 'create' && <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" />}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} placeholder="you@example.com" />
            {flow === 'password' && passwordField('Password')}
            {flow === 'create' && (
              <>
                {passwordField('Choose a password')}
                <Text style={{ color: t.muted, fontSize: 12, marginTop: -6, marginBottom: 12 }}>At least 8 characters. A few random words is stronger than symbols.</Text>
              </>
            )}
            {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
            <Button
              title={flow === 'password' ? 'Sign in' : 'Email me a code'}
              busy={busy}
              disabled={!formReady}
              onPress={submitForm}
            />
            {flow === 'password' && (
              <>
                {link('Forgot your password, or never set one?', () => go('reset'))}
                {link('Sign in with an emailed code instead', () => go('code'))}
                {link('New here? Create an account', () => go('create'))}
              </>
            )}
            {flow === 'create' && link('Already have an account? Sign in', () => go('password'))}
            {(flow === 'reset' || flow === 'code') && link('Back to sign in', () => go('password'))}
          </>
        ) : (
          <>
            <Text style={{ color: t.inkSoft, marginBottom: 12, lineHeight: 21 }}>We sent a 6-digit code to {email}. It works for 10 minutes.</Text>
            {devCode && (
              <TouchableOpacity onPress={() => setCode(devCode)} style={[styles.dev, { backgroundColor: t.amberSoft }]}>
                <Text style={{ color: t.ink }}>Test version: email isn't connected yet, so your code is {devCode}. Tap to fill it in.</Text>
              </TouchableOpacity>
            )}
            <Field label="6-digit code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} />
            {needsNewPassword && passwordField('New password')}
            {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}
            <Button
              title={flow === 'create' ? 'Create my account' : flow === 'reset' ? 'Save new password' : 'Sign in'}
              busy={busy}
              disabled={!codeReady}
              onPress={submitCode}
            />
            {link('Use a different email', () => go(flow))}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 16 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  dev: { borderRadius: 8, padding: 10, marginBottom: 12 },
});
