import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTokens } from '../theme/tokens';

/**
 * One box per digit. A single hidden input sits underneath, so pasting a code, the keyboard's
 * "from messages" suggestion and one-time-code autofill all work.
 */
export default function OtpInput({ value, onChange, length = 6, autoFocus }: { value: string; onChange: (v: string) => void; length?: number; autoFocus?: boolean }) {
  const t = useTokens();
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(!!autoFocus);
  const digits = value.split('');
  const active = Math.min(value.length, length - 1);
  return (
    <View>
      <Text style={[styles.label, { color: t.inkSoft }]}>6-digit code</Text>
      <TouchableOpacity activeOpacity={1} onPress={() => ref.current?.focus()} style={styles.row} accessibilityRole="button" accessibilityLabel="Enter the 6-digit code">
        {Array.from({ length }).map((_, i) => {
          const on = focused && i === active;
          return (
            <View
              key={i}
              style={[
                styles.box,
                { backgroundColor: t.surface, borderColor: on ? t.primary : digits[i] ? t.lineStrong : t.line, borderWidth: on ? 2 : 1.5 },
              ]}
            >
              <Text style={{ color: t.ink, fontSize: 24, fontWeight: '700' }}>{digits[i] ?? ''}</Text>
            </View>
          );
        })}
      </TouchableOpacity>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        maxLength={length}
        autoFocus={autoFocus}
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={styles.hidden}
        accessibilityLabel="6-digit code"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  box: { flex: 1, height: 60, maxWidth: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, opacity: 0 },
});
