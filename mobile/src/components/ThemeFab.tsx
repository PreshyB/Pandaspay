import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { setThemeMode, useThemeName, useTokens } from '../theme/tokens';

/**
 * A round button fixed in the bottom-left corner. Put it OUTSIDE any ScrollView so it stays
 * on screen while the page scrolls. Tap to switch between light and dark; the choice is remembered.
 */
export default function ThemeFab() {
  const t = useTokens();
  const name = useThemeName();
  const next = name === 'dark' ? 'light' : 'dark';
  return (
    <TouchableOpacity
      style={[styles.fab, { backgroundColor: t.surface, borderColor: t.lineStrong }]}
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
  fab: {
    position: 'absolute',
    left: 16,
    bottom: 24,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  icon: { fontSize: 24 },
});
