import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Same design tokens as web/src/styles/tokens.css, ported to RN
 * StyleSheet-friendly JS values. Kept in sync by hand — if the two drift,
 * treat the web tokens as the source (they carry the design rationale).
 */
const light = {
  paper: '#F7F5FB',
  surface: '#FFFFFF',
  ink: '#17132C',
  inkSoft: '#443E63',
  muted: '#6B6582',
  line: '#E4E0F0',
  lineStrong: '#D2CBE8',

  primary: '#4A3A9C',
  onPrimary: '#FFFFFF',
  hero: '#4A3A9C',
  primaryDark: '#372B78',
  primarySoft: '#EDEAFA',

  protected: '#1B8A5C',
  protectedSoft: '#E3F5EC',

  amber: '#C97E1F',
  amberSoft: '#FCEFDA',

  alert: '#B8452E',
  alertSoft: '#FBE9E4',
};

const dark = {
  paper: '#151228',
  surface: '#1D1936',
  ink: '#F1EEFA',
  inkSoft: '#C7C0E0',
  muted: '#9992BE',
  line: '#312A54',
  lineStrong: '#453B72',

  primary: '#8879E8',
  onPrimary: '#151228',
  hero: '#2F2766',
  primaryDark: '#A79BF0',
  primarySoft: '#241F44',

  protected: '#4FCB92',
  protectedSoft: '#153427',

  amber: '#E9AE5C',
  amberSoft: '#3A2B10',

  alert: '#E17A63',
  alertSoft: '#3A2018',
};

/** The person's choice: follow the phone, or always light, or always dark. Saved on the phone. */
export type ThemeMode = 'system' | 'light' | 'dark';
const KEY = 'paytight.theme';
let mode: ThemeMode = 'system';
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Reads the saved choice once, at start-up. */
export async function hydrateTheme() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') mode = saved;
  } catch {
    /* keep the default */
  }
  listeners.forEach((fn) => fn());
}

export async function setThemeMode(next: ThemeMode) {
  mode = next;
  listeners.forEach((fn) => fn());
  try {
    await AsyncStorage.setItem(KEY, next);
  } catch {
    /* the choice still applies until the app closes */
  }
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, () => mode);
}

/** Which palette is actually showing right now. */
export function useThemeName(): 'light' | 'dark' {
  const chosen = useThemeMode();
  const phone = useColorScheme();
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return phone === 'dark' ? 'dark' : 'light';
}

export function useTokens() {
  return useThemeName() === 'dark' ? dark : light;
}

export const radius = { sm: 6, md: 10, lg: 16 };

/** Soft shadows that work on both platforms (iOS shadow* props, Android elevation). */
export const shadow = {
  soft: { shadowColor: '#17132C', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  card: { shadowColor: '#17132C', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  cta: (color: string) => ({ shadowColor: color, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }),
};
