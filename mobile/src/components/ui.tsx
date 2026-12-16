import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { shadow, useTokens } from '../theme/tokens';

/** Minimum comfortable touch size (Android and iOS guidance is 44–48dp). */
export const TOUCH = 48;

export function Field({
  label,
  hint,
  error,
  right,
  onFocus,
  onBlur,
  ...rest
}: { label: string; hint?: string; error?: string | null; right?: ReactNode } & TextInputProps) {
  const t = useTokens();
  const [focused, setFocused] = useState(false);
  const border = error ? t.alert : focused ? t.primary : t.lineStrong;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[styles.label, { color: t.inkSoft }]}>{label}</Text>
      <View style={[styles.inputWrap, { borderColor: border, backgroundColor: t.surface, borderWidth: focused || error ? 2 : 1 }]}>
        <TextInput
          placeholderTextColor={t.muted}
          accessibilityLabel={label}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: t.ink }, rest.multiline && { minHeight: 90, textAlignVertical: 'top' }, !!right && { paddingRight: 4 }]}
        />
        {right}
      </View>
      {error ? <Text style={{ color: t.alert, fontSize: 13, marginTop: 6 }}>{error}</Text> : hint ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 6 }}>{hint}</Text> : null}
    </View>
  );
}

type Variant = 'primary' | 'secondary' | 'soft';

export function Button({
  title,
  onPress,
  disabled,
  busy,
  variant = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const off = disabled || busy;
  const look =
    variant === 'primary'
      ? { backgroundColor: t.primary, borderColor: t.primary, text: t.onPrimary }
      : variant === 'soft'
        ? { backgroundColor: t.primarySoft, borderColor: t.primarySoft, text: t.primary }
        : { backgroundColor: 'transparent', borderColor: t.lineStrong, text: t.ink };
  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: look.backgroundColor, borderColor: look.borderColor, opacity: off ? 0.5 : 1 }, variant === 'primary' && !off && shadow.cta(t.primary), style]}
      disabled={off}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
    >
      {busy ? <ActivityIndicator color={look.text} /> : <Text style={[styles.buttonText, { color: look.text }]}>{title}</Text>}
    </TouchableOpacity>
  );
}

/** A text-only action with a proper-sized tap area. */
export function LinkButton({ title, onPress, align = 'center', muted }: { title: string; onPress: () => void; align?: 'center' | 'left' | 'right'; muted?: boolean }) {
  const t = useTokens();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', alignItems: align === 'center' ? 'center' : align === 'left' ? 'flex-start' : 'flex-end', paddingHorizontal: 6 }}
      accessibilityRole="link"
      accessibilityLabel={title}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <Text style={{ color: muted ? t.muted : t.primary, fontWeight: '600', fontSize: 15 }}>{title}</Text>
    </TouchableOpacity>
  );
}

/** Back arrow at the top of a screen. Renders nothing when there is nowhere to go back to. */
export function BackBar({ label = 'Back', onPress }: { label?: string; onPress?: () => void }) {
  const t = useTokens();
  const nav = useNavigation();
  if (!onPress && !nav.canGoBack()) return null;
  return (
    <TouchableOpacity
      onPress={onPress ?? (() => nav.goBack())}
      style={styles.back}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 16 }}
    >
      <Text style={{ color: t.primary, fontSize: 30, lineHeight: 32, marginTop: -3 }}>‹</Text>
      <Text style={{ color: t.primary, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Two or three choices side by side (for example Log in | Create account). */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTokens();
  return (
    <View style={[styles.segWrap, { backgroundColor: t.primarySoft }]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            style={[styles.seg, on && { backgroundColor: t.surface }, on && shadow.soft]}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={{ color: on ? t.primary : t.muted, fontWeight: on ? '700' : '600', fontSize: 15 }}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, minHeight: 54, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
  button: { borderRadius: 16, borderWidth: 1.5, minHeight: 56, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 6, marginLeft: -4, paddingRight: 12 },
  segWrap: { flexDirection: 'row', borderRadius: 16, padding: 4 },
  seg: { flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
