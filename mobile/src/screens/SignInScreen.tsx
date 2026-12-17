import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { BackBar, Button, Field, LinkButton, Segmented } from '../components/ui';
import OtpInput from '../components/OtpInput';
import type { RootStackParamList } from '../navigation';
import { setToken } from '../lib/session';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'SignIn'>;
type Flow = 'password' | 'create' | 'reset' | 'code';

const HEADLINES: Record<Flow, { title: string; sub: string }> = {
  password: { title: 'Welcome back', sub: 'Log in to see your orders and payments.' },
  create: { title: 'Create your account', sub: 'It takes a minute. We’ll email you a code to confirm it’s you.' },
  reset: { title: 'Reset your password', sub: 'Enter your email and we’ll send a code to set a new one.' },
  code: { title: 'Log in with a code', sub: 'We’ll email you a 6-digit code. No password needed.' },
};

const RESEND_SECONDS = 30;

/** 0 to 4: how strong a password looks (length first, then variety). */
function strength(p: string) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z0-9]/.test(p)) s++;
  if (/[^a-zA-Z0-9]/.test(p) || /\s/.test(p) || p.length >= 16) s++;
  return Math.min(s, 4);
}

/**
 * Log in or create an account with email and password. New accounts confirm their email with a
 * 6-digit code. A forgotten (or never set) password is reset the same way, and a code alone can
 * still log in.
 */
export default function SignInScreen({ route, navigation }: Props) {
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
  const [wait, setWait] = useState(0);

  const address = email.trim().toLowerCase();

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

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
      setWait(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (wait > 0) return;
    setError(null);
    try {
      const r = await api.requestCode(address);
      setDevCode(r.devCode ?? null);
      setWait(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a new code.');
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
  const emailOk = address.includes('@') && address.includes('.');
  const formReady = flow === 'password' ? emailOk && password.length > 0 : flow === 'create' ? emailOk && fullName.trim().length >= 2 && passwordOk : emailOk;
  const needsNewPassword = flow === 'reset'; // asked for on the code step
  const codeReady = code.length === 6 && (!needsNewPassword || passwordOk);
  const score = strength(password);
  const meter = ['', 'Weak', 'Okay', 'Good', 'Strong'][score];
  const meterColor = score <= 1 ? t.alert : score === 2 ? t.amber : t.protected;

  const showHide = (
    <TouchableOpacity onPress={() => setShow((v) => !v)} style={styles.showBtn} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'}>
      <Text style={{ color: t.primary, fontWeight: '700', fontSize: 14 }}>{show ? 'Hide' : 'Show'}</Text>
    </TouchableOpacity>
  );

  const passwordField = (label: string, kind: 'current' | 'new') => (
    <Field
      label={label}
      value={password}
      onChangeText={setPassword}
      secureTextEntry={!show}
      autoCapitalize="none"
      autoCorrect={false}
      textContentType={kind === 'current' ? 'password' : 'newPassword'}
      autoComplete={kind === 'current' ? 'current-password' : 'new-password'}
      right={showHide}
    />
  );

  const strengthBar = password.length > 0 && (
    <View style={{ marginTop: -4, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= score ? meterColor : t.line }} />
        ))}
      </View>
      <Text style={{ color: score && passwordOk ? meterColor : t.muted, fontSize: 13, marginTop: 6 }}>
        {passwordOk ? `${meter} password` : 'Use at least 8 characters. A few random words beats symbols.'}
      </Text>
    </View>
  );

  const head = step === 'code' ? { title: 'Check your email', sub: `We sent a 6-digit code to ${email}. It works for 10 minutes.` } : HEADLINES[flow];
  const tabbed = step === 'form' && (flow === 'password' || flow === 'create');

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
        <BackBar
          onPress={() => {
            if (step === 'code') setStep('form');
            else if (flow === 'reset' || flow === 'code') go('password');
            else if (navigation.canGoBack()) navigation.goBack();
            else navigation.navigate('Welcome');
          }}
        />

        <Text style={[styles.title, { color: t.ink }]}>{head.title}</Text>
        <Text style={[styles.sub, { color: t.inkSoft }]}>{head.sub}</Text>

        {tabbed && (
          <View style={{ marginBottom: 22 }}>
            <Segmented
              value={flow as 'password' | 'create'}
              onChange={(v) => go(v)}
              options={[
                { value: 'password', label: 'Log in' },
                { value: 'create', label: 'Create account' },
              ]}
            />
          </View>
        )}

        {step === 'form' ? (
          <>
            {flow === 'create' && <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" autoComplete="name" textContentType="name" autoCapitalize="words" />}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} placeholder="you@example.com" autoComplete="email" textContentType="emailAddress" />
            {flow === 'password' && passwordField('Password', 'current')}
            {flow === 'password' && <LinkButton title="Forgot your password?" align="right" onPress={() => go('reset')} />}
            {flow === 'create' && (
              <>
                {passwordField('Choose a password', 'new')}
                {strengthBar}
              </>
            )}
            {error && <ErrorBox text={error} />}
            <Button
              title={flow === 'password' ? 'Log in' : flow === 'create' ? 'Continue' : 'Email me a code'}
              busy={busy}
              disabled={!formReady}
              onPress={submitForm}
              style={{ marginTop: 8 }}
            />
            {flow === 'password' && (
              <View style={{ marginTop: 8 }}>
                <LinkButton title="Log in with an emailed code instead" onPress={() => go('code')} />
              </View>
            )}
            {flow === 'create' && <Text style={[styles.fine, { color: t.muted }]}>By continuing you agree to PayTight’s terms. We never share your password.</Text>}
          </>
        ) : (
          <>
            {devCode && (
              <TouchableOpacity onPress={() => setCode(devCode)} style={[styles.dev, { backgroundColor: t.amberSoft }]} accessibilityRole="button">
                <Text style={{ color: t.ink, lineHeight: 20 }}>Test version: email isn’t connected yet, so your code is <Text style={{ fontWeight: '800' }}>{devCode}</Text>. Tap to fill it in.</Text>
              </TouchableOpacity>
            )}
            <OtpInput value={code} onChange={setCode} autoFocus />
            <View style={{ marginTop: 18 }}>{needsNewPassword && passwordField('New password', 'new')}</View>
            {needsNewPassword && strengthBar}
            {error && <ErrorBox text={error} />}
            <Button
              title={flow === 'create' ? 'Create my account' : flow === 'reset' ? 'Save new password' : 'Log in'}
              busy={busy}
              disabled={!codeReady}
              onPress={submitCode}
              style={{ marginTop: 6 }}
            />
            <View style={{ marginTop: 8 }}>
              <LinkButton title={wait > 0 ? `Send a new code in 0:${String(wait).padStart(2, '0')}` : 'Send a new code'} onPress={() => void resend()} muted={wait > 0} />
              <LinkButton title="Use a different email" onPress={() => setStep('form')} muted />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ErrorBox({ text }: { text: string }) {
  const t = useTokens();
  return (
    <View style={[styles.err, { backgroundColor: t.alertSoft }]} accessibilityRole="alert">
      <Text style={{ color: t.alert, fontWeight: '600', lineHeight: 20 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', marginTop: 4 },
  sub: { fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 22 },
  showBtn: { minHeight: 44, minWidth: 52, alignItems: 'center', justifyContent: 'center' },
  err: { borderRadius: 12, padding: 12, marginBottom: 12 },
  dev: { borderRadius: 12, padding: 12, marginBottom: 18 },
  fine: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 },
});
