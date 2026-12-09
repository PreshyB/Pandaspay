import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** One thing in the cart: a product with its chosen size/colour and how many. Prices are shown as last seen; the server decides the real ones. */
export interface CartLine {
  productId: string;
  slug: string;
  title: string;
  priceMinor: string;
  currency: string;
  quantity: number;
  variant: Record<string, string>;
  sellerId: string;
  /** How many were available when it was added. */
  maxQty: number;
}

const KEY = 'paytight.cart';
let lines: CartLine[] = [];
let hydrated = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const lineKey = (l: Pick<CartLine, 'productId' | 'variant'>) =>
  `${l.productId}|${Object.keys(l.variant).sort().map((k) => `${k}=${l.variant[k]}`).join('&')}`;

async function persist() {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* the cart still works until the app closes */
  }
}

/** Reads the saved cart once, at start-up. */
export async function hydrateCart() {
  if (hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    lines = raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    lines = [];
  }
  hydrated = true;
  emit();
}

export function addToCart(line: CartLine) {
  const existing = lines.find((l) => lineKey(l) === lineKey(line));
  if (existing) {
    const cap = line.maxQty > 0 ? line.maxQty : existing.quantity + line.quantity;
    lines = lines.map((l) => (l === existing ? { ...l, quantity: Math.min(l.quantity + line.quantity, cap), maxQty: line.maxQty, priceMinor: line.priceMinor } : l));
  } else {
    lines = [...lines, line];
  }
  emit();
  void persist();
}

export function setQuantity(key: string, quantity: number) {
  lines = lines.map((l) => (lineKey(l) === key ? { ...l, quantity: Math.max(1, l.maxQty > 0 ? Math.min(quantity, l.maxQty) : quantity) } : l));
  emit();
  void persist();
}

export function removeLines(keys: string[]) {
  lines = lines.filter((l) => !keys.includes(lineKey(l)));
  emit();
  void persist();
}

export function useCart() {
  const current = useSyncExternalStore(subscribe, () => lines);
  return { lines: current, count: current.reduce((n, l) => n + l.quantity, 0) };
}
