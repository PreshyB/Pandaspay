export type PaymentMethod = 'BANK_TRANSFER' | 'CARD' | 'MOBILE_MONEY';

export const PAY_METHODS: Array<{ id: PaymentMethod; label: string; hint: string }> = [
  { id: 'BANK_TRANSFER', label: 'Bank transfer', hint: 'Pay from your bank app or USSD' },
  { id: 'MOBILE_MONEY', label: 'Mobile money', hint: 'OPay or PalmPay' },
  { id: 'CARD', label: 'Card', hint: 'Visa, Mastercard or Verve (not live yet in the test version)' },
];

export const METHOD_LABEL: Record<string, string> = Object.fromEntries(PAY_METHODS.map((m) => [m.id, m.label]));
