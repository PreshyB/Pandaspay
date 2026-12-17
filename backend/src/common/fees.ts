/**
 * PayTight's fee and protection-window settings. Read when needed (not at start-up) so they can be
 * changed with an environment variable and so tests can switch them.
 *
 * Fees are charged on the goods only (not delivery): the buyer pays a protection fee on top of the
 * total, and the seller's payout is reduced by the seller fee. Both are in basis points (100 = 1%).
 */
function intEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export const feeRates = () => ({
  buyerBps: intEnv('PLATFORM_FEE_BUYER_BPS', 100, 0, 2000),
  sellerBps: intEnv('PLATFORM_FEE_SELLER_BPS', 100, 0, 2000),
});

/** Hours after delivery during which the buyer can report a problem before the seller becomes payable. */
export const protectionWindowHours = () => intEnv('PROTECTION_WINDOW_HOURS', 24, 1, 24 * 14);

const ratio = (amount: bigint, bps: number) => (amount * BigInt(bps) + BigInt(5000)) / BigInt(10000); // rounds half up

/** The two fees on an order's goods total. */
export function calcFees(goodsMinor: bigint): { buyerFee: bigint; sellerFee: bigint } {
  const r = feeRates();
  return { buyerFee: ratio(goodsMinor, r.buyerBps), sellerFee: ratio(goodsMinor, r.sellerBps) };
}

/** What the seller is paid when the whole payment is released: everything paid minus both fees. */
export const netToSeller = (amountMinor: string, platformFeeMinor: string | undefined): bigint =>
  BigInt(amountMinor) - BigInt(platformFeeMinor ?? '0');

/** On a split, PayTight keeps its fee in proportion to the part released to the seller. */
export function feeOnRelease(platformFeeMinor: string | undefined, releaseMinor: string, amountMinor: string): bigint {
  const fee = BigInt(platformFeeMinor ?? '0');
  const amount = BigInt(amountMinor);
  if (fee === BigInt(0) || amount === BigInt(0)) return BigInt(0);
  return (fee * BigInt(releaseMinor)) / amount; // rounds down
}
