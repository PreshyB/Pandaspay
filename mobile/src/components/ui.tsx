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

/** A white panel with a soft border. The basic building block of every screen. */
export function Card({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plain' | 'protected' | 'amber' | 'alert' | 'primary' }) {
  const t = useTokens();
  const bg = tone === 'protected' ? t.protectedSoft : tone === 'amber' ? t.amberSoft : tone === 'alert' ? t.alertSoft : tone === 'primary' ? t.primarySoft : t.surface;
  const border = tone && tone !== 'plain' ? 'transparent' : t.line;
  return <View style={[styles.card, { backgroundColor: bg, borderColor: border }, style]}>{children}</View>;
}

/** Section heading, optionally with a numbered badge (used for checkout steps). */
export function SectionHead({ title, step, hint }: { title: string; step?: number; hint?: string }) {
  const t = useTokens();
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {step !== undefined && (
          <View style={[styles.badge, { backgroundColor: t.primary }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 13 }}>{step}</Text>
          </View>
        )}
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '800', flex: 1 }}>{title}</Text>
      </View>
      {hint ? <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 4, marginLeft: step !== undefined ? 34 : 0 }}>{hint}</Text> : null}
    </View>
  );
}

/** Label on the left, value on the right (summaries, receipts). */
export function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'protected' | 'muted' }) {
  const t = useTokens();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
      <Text style={{ color: strong ? t.ink : t.inkSoft, fontWeight: strong ? '800' : '400', fontSize: strong ? 16 : 15, flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: tone === 'protected' ? t.protected : tone === 'muted' ? t.muted : t.ink, fontWeight: strong ? '800' : '600', fontSize: strong ? 20 : 15 }}>{value}</Text>
    </View>
  );
}

/** A big, tappable card with a radio dot: delivery options, payment methods. */
export function ChoiceRow({ title, sub, right, selected, disabled, onPress }: { title: string; sub?: string; right?: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const t = useTokens();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[styles.choice, { borderColor: selected ? t.primary : t.lineStrong, backgroundColor: selected ? t.primarySoft : t.surface, borderWidth: selected ? 2 : 1, opacity: disabled ? 0.5 : 1 }]}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={`${title}${sub ? `, ${sub}` : ''}${right ? `, ${right}` : ''}`}
    >
      <View style={[styles.radio, { borderColor: selected ? t.primary : t.lineStrong }]}>{selected && <View style={[styles.radioDot, { backgroundColor: t.primary }]} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{title}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2, lineHeight: 18 }}>{sub}</Text> : null}
      </View>
      {right ? <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{right}</Text> : null}
    </TouchableOpacity>
  );
}

/** − 1 + with 44px buttons. */
export function Stepper({ value, onChange, min = 1, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const t = useTokens();
  const btn = (label: string, next: number, off: boolean, a11y: string) => (
    <TouchableOpacity
      onPress={() => onChange(next)}
      disabled={off}
      style={[styles.stepBtn, { borderColor: t.lineStrong, backgroundColor: t.surface, opacity: off ? 0.4 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
    >
      <Text style={{ color: t.ink, fontSize: 22, fontWeight: '600', marginTop: -2 }}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {btn('−', value - 1, value <= min, 'One fewer')}
      <Text style={{ color: t.ink, fontWeight: '800', fontSize: 17, minWidth: 36, textAlign: 'center' }} accessibilityLabel={`Quantity ${value}`}>{value}</Text>
      {btn('+', value + 1, value >= max, 'One more')}
    </View>
  );
}

/** Small coloured label (In stock, Only 3 left, Sold out). */
export function Pill({ text, tone = 'protected' }: { text: string; tone?: 'protected' | 'amber' | 'alert' | 'primary' }) {
  const t = useTokens();
  const bg = tone === 'protected' ? t.protectedSoft : tone === 'amber' ? t.amberSoft : tone === 'alert' ? t.alertSoft : t.primarySoft;
  const fg = tone === 'protected' ? t.protected : tone === 'amber' ? t.amber : tone === 'alert' ? t.alert : t.primary;
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: 12 }}>{text}</Text>
    </View>
  );
}

/**
 * A bar fixed at the bottom of a screen (outside the scroll area) so the main action is always in
 * reach. The screen wrapper already keeps it above the phone's buttons.
 */
export function StickyBar({ children }: { children: ReactNode }) {
  const t = useTokens();
  return <View style={[styles.sticky, { backgroundColor: t.surface, borderColor: t.line }, shadow.card]}>{children}</View>;
}

/** A settings-style row: title, optional line under it, chevron. Tap target is at least 60px tall. */
export function ListRow({ title, sub, onPress, tone, last, right }: { title: string; sub?: string; onPress: () => void; tone?: 'alert'; last?: boolean; right?: string }) {
  const t = useTokens();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.listRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}${sub ? `, ${sub}` : ''}`}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: tone === 'alert' ? t.alert : t.ink, fontWeight: '700', fontSize: 16 }}>{title}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2, lineHeight: 18 }}>{sub}</Text> : null}
      </View>
      {right ? <Text style={{ color: t.muted, fontWeight: '600' }}>{right}</Text> : null}
      <Text style={{ color: t.muted, fontSize: 24, marginTop: -2 }}>›</Text>
    </TouchableOpacity>
  );
}

/** Round badge with initials (account, seller, product without a photo). */
export function Avatar({ name, size = 52 }: { name: string; size?: number }) {
  const t = useTokens();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

/** Friendly "nothing here yet" with an optional next step. */
export function EmptyState({ title, body, actionTitle, onAction }: { title: string; body: string; actionTitle?: string; onAction?: () => void }) {
  const t = useTokens();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 8 }}>
      <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 46, height: 40, borderRadius: 10, backgroundColor: t.primary, overflow: 'hidden' }}>
          <View style={{ height: 12, backgroundColor: t.primaryDark, opacity: 0.55 }} />
        </View>
      </View>
      <Text style={{ color: t.ink, fontSize: 19, fontWeight: '800', marginTop: 18, textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: t.inkSoft, textAlign: 'center', lineHeight: 22, marginTop: 6, marginBottom: actionTitle ? 20 : 0 }}>{body}</Text>
      {actionTitle && onAction ? <Button title={actionTitle} variant="soft" onPress={onAction} style={{ alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 14 },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14, minHeight: 64, marginBottom: 10 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sticky: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, minHeight: 54, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
  button: { borderRadius: 16, borderWidth: 1.5, minHeight: 56, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 6, marginLeft: -4, paddingRight: 12 },
  segWrap: { flexDirection: 'row', borderRadius: 16, padding: 4 },
  seg: { flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
