import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Remembers whether this phone has already seen the first-launch introduction.
 * First open: Onboarding (slides + Next) then Welcome (sign up / log in).
 * Every open after that: straight to Welcome.
 */
const KEY = 'paytight.onboarded';

type State = 'loading' | 'new' | 'done';
let state: State = 'loading';
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Reads the saved flag once, at start-up. */
export async function hydrateOnboarding() {
  try {
    state = (await AsyncStorage.getItem(KEY)) === '1' ? 'done' : 'new';
  } catch {
    state = 'new';
  }
  emit();
}

export async function markOnboarded() {
  if (state === 'done') return;
  state = 'done';
  emit();
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    /* it will simply show once more next time */
  }
}

/** 'loading' until the phone has been asked, then 'new' (never seen it) or 'done'. */
export function useOnboarding(): State {
  return useSyncExternalStore(subscribe, () => state);
}
