import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { shadow, useTokens } from '../theme/tokens';

/**
 * Slide artwork drawn with plain Views (no image files, no extra packages), so it matches the
 * theme in light and dark. Every drawing lives in a 280 x 240 box and scales with `k`.
 */
export const ART_W = 280;
export const ART_H = 240;

type P = { k?: number };

function Box({ k = 1, children }: { k?: number; children: ReactNode }) {
  return (
    <View style={{ width: ART_W * k, height: ART_H * k, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}

const circle = (size: number, color: string) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: color });

/** 1. Shop from social media: a phone with a product, social dots on the side, a protected tag. */
export function ShopArt({ k = 1 }: P) {
  const t = useTokens();
  const u = (n: number) => Math.round(n * k);
  const socials = [
    { l: 'I', c: '#C13584' },
    { l: 'W', c: '#1FA855' },
    { l: 'T', c: '#161226' },
  ];
  return (
    <Box k={k}>
      <View style={[circle(u(214), t.primarySoft), { position: 'absolute' }]} />
      <View style={{ width: u(138), height: u(216), borderRadius: u(26), borderWidth: u(6), borderColor: t.ink, backgroundColor: t.surface, overflow: 'hidden', ...shadow.card }}>
        <View style={{ height: u(92), backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <View style={[circle(u(44), t.primary), { opacity: 0.85 }]} />
          <View style={{ position: 'absolute', right: u(10), top: u(10), width: u(18), height: u(18), borderRadius: u(9), backgroundColor: t.surface }} />
        </View>
        <View style={{ padding: u(10) }}>
          <View style={{ height: u(8), width: '80%', borderRadius: u(4), backgroundColor: t.lineStrong }} />
          <View style={{ height: u(8), width: '50%', borderRadius: u(4), backgroundColor: t.line, marginTop: u(6) }} />
          <Text style={{ color: t.ink, fontWeight: '800', fontSize: u(17), marginTop: u(10) }}>₦48,500</Text>
          <View style={{ marginTop: u(10), height: u(30), borderRadius: u(10), backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: u(11) }}>Buy securely</Text>
          </View>
        </View>
      </View>
      <View style={{ position: 'absolute', left: u(8), top: u(58), gap: u(10) }}>
        {socials.map((s) => (
          <View key={s.l} style={[circle(u(38), s.c), { alignItems: 'center', justifyContent: 'center', borderWidth: u(3), borderColor: t.paper }]}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: u(15) }}>{s.l}</Text>
          </View>
        ))}
      </View>
      <View style={{ position: 'absolute', right: u(0), bottom: u(34), flexDirection: 'row', alignItems: 'center', gap: u(6), backgroundColor: t.protectedSoft, borderRadius: 999, paddingHorizontal: u(12), paddingVertical: u(7), ...shadow.soft }}>
        <Text style={{ color: t.protected, fontWeight: '800', fontSize: u(13) }}>✓</Text>
        <Text style={{ color: t.protected, fontWeight: '700', fontSize: u(12) }}>Protected</Text>
      </View>
    </Box>
  );
}

/** 2. Pay into protection: a payment card with the amount held safely. */
export function PayArt({ k = 1 }: P) {
  const t = useTokens();
  const u = (n: number) => Math.round(n * k);
  return (
    <Box k={k}>
      <View style={[circle(u(214), t.primarySoft), { position: 'absolute' }]} />
      <View style={{ width: u(232), borderRadius: u(22), backgroundColor: t.surface, padding: u(16), ...shadow.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(10) }}>
          <View style={circle(u(34), t.primary)} />
          <View style={{ flex: 1, gap: u(6) }}>
            <View style={{ height: u(8), width: '70%', borderRadius: u(4), backgroundColor: t.lineStrong }} />
            <View style={{ height: u(6), width: '45%', borderRadius: u(3), backgroundColor: t.line }} />
          </View>
        </View>
        <Text style={{ color: t.muted, fontSize: u(11), fontWeight: '600', marginTop: u(16) }}>YOUR PAYMENT</Text>
        <Text style={{ color: t.ink, fontWeight: '800', fontSize: u(30), marginTop: u(2) }}>₦48,500</Text>
        <View style={{ marginTop: u(12), flexDirection: 'row', alignItems: 'center', gap: u(6), alignSelf: 'flex-start', backgroundColor: t.protectedSoft, borderRadius: 999, paddingHorizontal: u(10), paddingVertical: u(5) }}>
          <View style={circle(u(7), t.protected)} />
          <Text style={{ color: t.protected, fontWeight: '700', fontSize: u(12) }}>Held under protection</Text>
        </View>
        <View style={{ height: u(6), borderRadius: u(3), backgroundColor: t.line, marginTop: u(14), overflow: 'hidden' }}>
          <View style={{ width: '34%', height: '100%', backgroundColor: t.protected }} />
        </View>
      </View>
      <View style={[circle(u(62), t.protected), { position: 'absolute', top: u(14), right: u(6), alignItems: 'center', justifyContent: 'center', borderWidth: u(5), borderColor: t.paper }]}>
        <Text style={{ color: '#fff', fontSize: u(28), fontWeight: '800' }}>✓</Text>
      </View>
    </Box>
  );
}

/** 3. Seller ships: a tracking timeline. */
export function ShipArt({ k = 1 }: P) {
  const t = useTokens();
  const u = (n: number) => Math.round(n * k);
  const steps: { label: string; note: string; state: 'done' | 'now' | 'next' }[] = [
    { label: 'Paid', note: 'Seller notified', state: 'done' },
    { label: 'Shipped', note: 'On its way to you', state: 'now' },
    { label: 'Delivered', note: 'You confirm', state: 'next' },
  ];
  return (
    <Box k={k}>
      <View style={[circle(u(214), t.protectedSoft), { position: 'absolute' }]} />
      <View style={{ width: u(222), borderRadius: u(22), backgroundColor: t.surface, paddingVertical: u(16), paddingHorizontal: u(16), ...shadow.card }}>
        {steps.map((s, i) => (
          <View key={s.label} style={{ flexDirection: 'row', gap: u(12) }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={[
                  circle(u(26), s.state === 'done' ? t.protected : s.state === 'now' ? t.primary : t.surface),
                  { alignItems: 'center', justifyContent: 'center', borderWidth: s.state === 'next' ? u(2) : 0, borderColor: t.lineStrong },
                ]}
              >
                {s.state === 'done' && <Text style={{ color: '#fff', fontWeight: '800', fontSize: u(14) }}>✓</Text>}
                {s.state === 'now' && <View style={circle(u(9), '#fff')} />}
              </View>
              {i < steps.length - 1 && <View style={{ width: u(3), height: u(26), backgroundColor: i === 0 ? t.protected : t.line, marginVertical: u(2), borderRadius: 2 }} />}
            </View>
            <View style={{ flex: 1, paddingTop: u(2) }}>
              <Text style={{ color: s.state === 'next' ? t.muted : t.ink, fontWeight: '700', fontSize: u(15) }}>{s.label}</Text>
              <Text style={{ color: t.muted, fontSize: u(12), marginTop: u(1) }}>{s.note}</Text>
            </View>
          </View>
        ))}
      </View>
    </Box>
  );
}

/** 4. Confirm delivery: big tick, buyer received, seller paid. */
export function DeliverArt({ k = 1 }: P) {
  const t = useTokens();
  const u = (n: number) => Math.round(n * k);
  const chip = (label: string, sub: string, style: object) => (
    <View style={[{ position: 'absolute', backgroundColor: t.surface, borderRadius: u(16), paddingHorizontal: u(12), paddingVertical: u(9), ...shadow.card }, style]}>
      <Text style={{ color: t.muted, fontSize: u(11), fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: t.protected, fontSize: u(14), fontWeight: '800', marginTop: u(1) }}>{sub}</Text>
    </View>
  );
  return (
    <Box k={k}>
      <View style={[circle(u(214), t.protectedSoft), { position: 'absolute' }]} />
      <View style={[circle(u(150), t.surface), { position: 'absolute', opacity: 0.55 }]} />
      <View style={[circle(u(104), t.protected), { alignItems: 'center', justifyContent: 'center', ...shadow.card }]}>
        <Text style={{ color: '#fff', fontSize: u(54), fontWeight: '800', marginTop: -u(4) }}>✓</Text>
      </View>
      {chip('YOU', 'Received', { left: u(0), bottom: u(18) })}
      {chip('SELLER', 'Paid', { right: u(0), top: u(20) })}
    </Box>
  );
}
