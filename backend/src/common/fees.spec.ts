import { calcFees, feeOnRelease, feeRates, netToSeller, protectionWindowHours } from './fees';

describe('fees', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('defaults to 1% each side and a 24 hour window', () => {
    delete process.env.PLATFORM_FEE_BUYER_BPS;
    delete process.env.PLATFORM_FEE_SELLER_BPS;
    delete process.env.PROTECTION_WINDOW_HOURS;
    expect(feeRates()).toEqual({ buyerBps: 100, sellerBps: 100 });
    expect(protectionWindowHours()).toBe(24);
  });

  it('charges 1% on goods and rounds half up', () => {
    delete process.env.PLATFORM_FEE_BUYER_BPS;
    delete process.env.PLATFORM_FEE_SELLER_BPS;
    expect(calcFees(BigInt(8_500_000))).toEqual({ buyerFee: BigInt(85_000), sellerFee: BigInt(85_000) }); // N85,000 -> N850
    expect(calcFees(BigInt(150)).buyerFee).toBe(BigInt(2)); // 1.5 kobo rounds up
    expect(calcFees(BigInt(149)).buyerFee).toBe(BigInt(1));
  });

  it('can be switched off or changed, and ignores nonsense', () => {
    process.env.PLATFORM_FEE_BUYER_BPS = '0';
    process.env.PLATFORM_FEE_SELLER_BPS = '250';
    expect(calcFees(BigInt(10_000))).toEqual({ buyerFee: BigInt(0), sellerFee: BigInt(250) });
    process.env.PLATFORM_FEE_BUYER_BPS = 'abc';
    expect(feeRates().buyerBps).toBe(100);
    process.env.PROTECTION_WINDOW_HOURS = '-5';
    expect(protectionWindowHours()).toBe(24);
  });

  it('works out the seller net and the split fee', () => {
    expect(netToSeller('1000', '40')).toBe(BigInt(960));
    expect(netToSeller('1000', undefined)).toBe(BigInt(1000));
    expect(feeOnRelease('40', '500', '1000')).toBe(BigInt(20));
    expect(feeOnRelease('0', '500', '1000')).toBe(BigInt(0));
    // The fee on the released part never exceeds the fee, and parts add up.
    expect(feeOnRelease('41', '999', '1000')).toBeLessThanOrEqual(BigInt(41));
  });
});
