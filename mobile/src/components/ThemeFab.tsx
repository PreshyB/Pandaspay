import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { shadow, setThemeMode, useThemeName, useTokens } from '../theme/tokens';

/**
 * A round button fixed in the bottom-left corner. Put it OUTSIDE any ScrollView so it stays
 * on screen while the page scrolls. Tap to switch between light and dark; the choice is remembered.
 * `bottom` is the distance from the bottom of the (already safe-area-padded) screen.
 */
export default function ThemeFab({ bottom = 24 }: { bottom?: number }) {
  const t = useTokens();
  const name = useThemeName();
  const next = name === 'dark' ? 'light' : 'dark';
  return (
    <TouchableOpacity
      style={[styles.fab, shadow.card, { bottom, backgroundColor: t.surface, borderColor: t.lineStrong }]}
      onPress={() => void setThemeMode(next)}
      onLongPress={() => void setThemeMode('system')}
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${next} mode`}
      accessibilityHint="Long press to follow the phone setting"
      activeOpacity={0.8}
    >
      <Text style={styles.icon}>{name === 'dark' ? '☀️' : '🌙'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', left: 16, width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24 },
});
