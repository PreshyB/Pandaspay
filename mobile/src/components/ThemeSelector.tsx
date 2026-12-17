import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { setThemeMode, useThemeMode, useTokens, type ThemeMode } from '../theme/tokens';

const OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: '☀️ Light' },
  { value: 'dark', label: '🌙 Dark' },
  { value: 'system', label: 'Auto' },
];

/** Light, dark, or follow the phone. The choice is remembered. */
export default function ThemeSelector() {
  const t = useTokens();
  const mode = useThemeMode();
  return (
    <View style={[styles.wrap, { backgroundColor: t.primarySoft, borderColor: t.line }]} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const on = mode === o.value;
        return (
          <TouchableOpacity
            key={o.value}
            style={[styles.opt, on && { backgroundColor: t.primary }]}
            onPress={() => void setThemeMode(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
          >
            <Text style={{ color: on ? '#fff' : t.inkSoft, fontWeight: '600', fontSize: 13 }}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 3, alignSelf: 'flex-start' },
  opt: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
});
