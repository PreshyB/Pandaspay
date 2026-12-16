import { useEffect, useState, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api, imageUrl } from '../api/client';
import type { FundsSummary, Product, User } from '../api/types';
import { BuyerOrders, isDisputed, needsAccept, needsShipping, SellerOrders, useOrders } from '../components/OrderLists';
import { formatMoney } from '../lib/money';
import { useAccount } from '../lib/useDevIdentity';
import { useCart } from '../lib/cart';
import ThemeSelector from '../components/ThemeSelector';
import { PhotoManager } from '../components/PhotoManager';
import type { RootStackParamList } from '../navigation';
import { useTokens } from '../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Main'>;
type TabId = 'home' | 'orders' | 'overview' | 'sales' | 'products' | 'account';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** The signed-in home. Buyers get a buyer dashboard; approved sellers also get the seller workspace. */
export default function MainScreen({ navigation }: Props) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { user, isSeller, sellerStatus, signOut } = useAccount();
  const [tab, setTab] = useState<TabId>('home');
  const cart = useCart();
  const sellerId = isSeller ? user?.id : undefined;
  const sellerOrders = useOrders(() => (sellerId ? api.listOrdersForSeller(sellerId) : Promise.resolve([])), [sellerId]);

  if (!user) return null;

  const tabs: Array<{ id: TabId; label: string }> = isSeller
    ? [
        { id: 'overview', label: 'Overview' },
        { id: 'sales', label: 'Orders' },
        { id: 'products', label: 'Products' },
        { id: 'home', label: 'Buy' },
        { id: 'account', label: 'Account' },
      ]
    : [
        { id: 'home', label: 'Home' },
        { id: 'orders', label: 'My orders' },
        { id: 'account', label: 'Account' },
      ];
  const current: TabId = tabs.some((x) => x.id === tab) ? tab : tabs[0].id;
  const openOrder = (orderId: string) => navigation.navigate('OrderStatus', { orderId });

  let content: ReactNode;
  if (current === 'overview' && sellerId) content = <SellerOverview user={user} sellerId={sellerId} orders={sellerOrders.orders ?? []} loaded={sellerOrders.orders !== null} go={setTab} onNew={() => navigation.navigate('SellerNewProduct')} onDelivery={() => navigation.navigate('SellerDelivery')} onPayouts={() => navigation.navigate('SellerPayouts')} />;
  else if (current === 'sales' && sellerId) content = <SellerOrders sellerId={sellerId} orders={sellerOrders.orders} error={sellerOrders.error} refresh={sellerOrders.refresh} onOpen={openOrder} />;
  else if (current === 'products' && sellerId) content = <SellerProducts sellerId={sellerId} onNew={() => navigation.navigate('SellerNewProduct')} onOpen={(slug) => navigation.navigate('Product', { slug })} />;
  else if (current === 'orders') content = <BuyerOrders buyerId={user.id} onOpen={openOrder} />;
  else if (current === 'account') content = <Account user={user} sellerStatus={sellerStatus} isSeller={isSeller} onApply={() => navigation.navigate('SellerApply')} onRefund={() => navigation.navigate('RefundAccount')} onSecurity={() => navigation.navigate('Security')} onSignOut={() => void signOut()} />;
  else content = <BuyHome sellerStatus={sellerStatus} isSeller={isSeller} onProduct={(slug) => navigation.navigate('Product', { slug })} onApply={() => navigation.navigate('SellerApply')} buyerId={user.id} onOpen={openOrder} />;

  return (
    <View style={[styles.flex, { backgroundColor: t.paper }]}>
      <View style={[styles.header, { backgroundColor: t.hero, paddingTop: insets.top + 14 }]}>
        <Text style={styles.hBrand}>PayTight</Text>
        <Text style={styles.hTitle}>
          {greeting()}, {user.fullName.split(' ')[0]}
        </Text>
        <View style={styles.chips}>
          <View style={styles.chip}><Text style={styles.chipText}>{isSeller ? 'Seller account' : 'Buyer account'}</Text></View>
          <TouchableOpacity style={[styles.chip, styles.chipTap]} onPress={() => navigation.navigate('Cart')} accessibilityRole="button" accessibilityLabel={`Cart, ${cart.count} items`} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            <Text style={styles.chipText}>Cart ({cart.count})</Text>
          </TouchableOpacity>
          {!isSeller && sellerStatus === 'PENDING' && <View style={styles.chip}><Text style={styles.chipText}>Seller application in review</Text></View>}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {content}
      </ScrollView>

      <View style={[styles.tabbar, { backgroundColor: t.surface, borderColor: t.line, paddingBottom: Math.max(insets.bottom, 10) + 6 }]} accessibilityRole="tablist">
        {tabs.map((x) => {
          const on = current === x.id;
          return (
            <TouchableOpacity key={x.id} style={styles.tab} onPress={() => setTab(x.id)} accessibilityRole="tab" accessibilityLabel={x.label} accessibilityState={{ selected: on }} activeOpacity={0.7}>
              <View style={[styles.tabPill, { backgroundColor: on ? t.primarySoft : 'transparent' }]}>
                <Text style={{ color: on ? t.primary : t.muted, fontWeight: on ? '800' : '600', fontSize: 13 }} numberOfLines={1}>{x.label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function BuyHome({ buyerId, isSeller, sellerStatus, onProduct, onApply, onOpen }: {
  buyerId: string;
  isSeller: boolean;
  sellerStatus: string;
  onProduct: (slug: string) => void;
  onApply: () => void;
  onOpen: (orderId: string) => void;
}) {
  const t = useTokens();
  const [slug, setSlug] = useState('');
  return (
    <View>
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.h3, { color: t.ink }]}>Buy with payment protection</Text>
        <Text style={{ color: t.inkSoft, lineHeight: 21, marginBottom: 12 }}>Paste the product code a seller shared with you on WhatsApp, Instagram or TikTok.</Text>
        <TextInput style={[styles.input, { borderColor: t.lineStrong, color: t.ink }]} value={slug} onChangeText={setSlug} placeholder="e.g. a1b2c3d4" placeholderTextColor={t.muted} autoCapitalize="none" autoCorrect={false} />
        <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary, opacity: slug.trim() ? 1 : 0.5 }]} disabled={!slug.trim()} onPress={() => onProduct(slug.trim())}>
          <Text style={styles.btnText}>View product</Text>
        </TouchableOpacity>
      </View>

      {!isSeller && (
        <TouchableOpacity style={[styles.card, { backgroundColor: t.primarySoft, borderColor: t.line }]} onPress={onApply}>
          <Text style={[styles.h3, { color: t.primary }]}>{sellerStatus === 'PENDING' ? 'Seller application in review' : sellerStatus === 'REJECTED' ? 'See your seller application' : 'Want to sell? Start selling →'}</Text>
          <Text style={{ color: t.inkSoft }}>We approve every seller before they can list products.</Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.h2, { color: t.ink }]}>Your recent orders</Text>
      <BuyerOrders buyerId={buyerId} onOpen={onOpen} />
    </View>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'lead' }) {
  const t = useTokens();
  const lead = tone === 'lead';
  return (
    <View style={[styles.kpi, { backgroundColor: lead ? t.primary : t.surface, borderColor: lead ? t.primary : t.line }]}>
      <Text style={{ color: lead ? 'rgba(255,255,255,0.85)' : t.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: lead ? '#fff' : t.ink, fontSize: 20, fontWeight: '700', marginTop: 4 }}>{value}</Text>
    </View>
  );
}

function SellerOverview({ user, sellerId, orders, loaded, go, onNew, onDelivery, onPayouts }: {
  onDelivery: () => void;
  onPayouts: () => void;
  user: User;
  sellerId: string;
  orders: import('../api/types').OrderWithPayment[];
  loaded: boolean;
  go: (t: TabId) => void;
  onNew: () => void;
}) {
  const t = useTokens();
  const [funds, setFunds] = useState<FundsSummary | null>(null);
  useEffect(() => {
    api.fundsSummary(sellerId).then(setFunds).catch(() => setFunds(null));
  }, [sellerId]);
  const money = (v?: string) => (funds && v !== undefined ? formatMoney(v, funds.currency) : '—');
  const accept = orders.filter(needsAccept).length;
  const ship = orders.filter(needsShipping).length;
  const disputes = orders.filter(isDisputed).length;
  const todo = accept + ship + disputes;

  return (
    <View>
      <View style={styles.kpis}>
        <Kpi tone="lead" label="Ready to withdraw" value={money(funds?.eligibleMinor)} />
        <Kpi label="Protected, awaiting delivery" value={money(funds?.pendingSettlementMinor)} />
        <Kpi label="On hold (disputes)" value={money(funds?.onHoldMinor)} />
        <Kpi label="Paid out so far" value={money(funds?.paidOutMinor)} />
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Text style={[styles.h3, { color: t.ink }]}>Needs your attention</Text>
        {!loaded ? (
          <Text style={{ color: t.muted }}>Loading…</Text>
        ) : todo === 0 ? (
          <Text style={{ color: t.muted }}>You’re all caught up, {user.fullName.split(' ')[0]}. New paid orders show up here.</Text>
        ) : (
          <View style={{ gap: 6 }}>
            {accept > 0 && <Text style={{ color: t.ink }}>• {accept} order{accept === 1 ? '' : 's'} to accept</Text>}
            {ship > 0 && <Text style={{ color: t.ink }}>• {ship} to ship</Text>}
            {disputes > 0 && <Text style={{ color: t.alert }}>• {disputes} open dispute{disputes === 1 ? '' : 's'}</Text>}
            <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary, marginTop: 8 }]} onPress={() => go('sales')}>
              <Text style={styles.btnText}>Go to orders</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <TouchableOpacity style={[styles.btn, { backgroundColor: t.primarySoft }]} onPress={onNew}>
        <Text style={{ color: t.primary, fontWeight: '700' }}>+ List a product</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong, marginTop: 10 }]} onPress={onPayouts}>
        <Text style={{ color: t.ink, fontWeight: '600' }}>Sales & payouts</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong, marginTop: 10 }]} onPress={onDelivery}>
        <Text style={{ color: t.ink, fontWeight: '600' }}>Delivery and shipping</Text>
      </TouchableOpacity>
    </View>
  );
}

function SellerProducts({ sellerId, onNew, onOpen }: { sellerId: string; onNew: () => void; onOpen: (slug: string) => void }) {
  const t = useTokens();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = () => {
    api.listProductsBySeller(sellerId).then(setProducts).catch(() => setError('Could not load your products.'));
  };
  useEffect(load, [sellerId]);

  return (
    <View>
      <TouchableOpacity style={[styles.btn, { backgroundColor: t.primary, marginBottom: 14 }]} onPress={onNew}>
        <Text style={styles.btnText}>+ List a product</Text>
      </TouchableOpacity>
      {error && <Text style={{ color: t.alert }}>{error}</Text>}
      {products === null && !error && <Text style={{ color: t.muted }}>Loading…</Text>}
      {products?.length === 0 && <Text style={{ color: t.muted }}>No products yet. List your first one to get a code you can share.</Text>}
      {products?.map((p) => {
        const photo = [...(p.images ?? [])].sort((a, b) => a.position - b.position)[0];
        const stock = p.skus?.length ? p.skus.reduce((n, s) => n + s.stockQuantity, 0) : p.stockQuantity;
        return (
          <View key={p.id} style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          <TouchableOpacity style={styles.prodRow} onPress={() => onOpen(p.slug)}>
            {photo ? <Image source={{ uri: imageUrl(photo.id) }} style={styles.thumb} /> : <View style={[styles.thumb, { backgroundColor: t.primarySoft }]} />}
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontWeight: '600' }}>{p.title}</Text>
              <Text style={{ color: t.muted }}>{formatMoney(p.priceMinor, p.currency)} · {stock} in stock</Text>
              <Text style={{ color: t.primary, fontFamily: 'Courier', fontSize: 12 }}>Code: {p.slug}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={{ marginTop: 10 }} onPress={() => setOpen(open === p.id ? null : p.id)}>
            <Text style={{ color: t.primary, fontWeight: '600' }}>{open === p.id ? 'Hide photos' : `Photos (${p.images?.length ?? 0})`}</Text>
          </TouchableOpacity>
          {open === p.id && <PhotoManager product={p} onChanged={load} />}
          </View>
        );
      })}
    </View>
  );
}

function Account({ user, isSeller, sellerStatus, onApply, onRefund, onSecurity, onSignOut }: { user: User; isSeller: boolean; sellerStatus: string; onApply: () => void; onRefund: () => void; onSecurity: () => void; onSignOut: () => void }) {
  const t = useTokens();
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Text style={[styles.h3, { color: t.ink }]}>{user.fullName}</Text>
      <Text style={{ color: t.muted, marginBottom: 14 }}>{user.email}</Text>
      <Text style={{ color: t.inkSoft, marginBottom: 14 }}>
        Account type: {isSeller ? 'Buyer and seller' : 'Buyer'}
        {!isSeller && sellerStatus === 'PENDING' ? ' (seller application in review)' : ''}
      </Text>
      {!isSeller && sellerStatus !== 'PENDING' && (
        <TouchableOpacity style={[styles.btn, { backgroundColor: t.primarySoft, marginBottom: 10 }]} onPress={onApply}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>{sellerStatus === 'REJECTED' ? 'See seller application' : 'Start selling'}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong, marginBottom: 10 }]} onPress={onRefund}>
        <Text style={{ color: t.ink, fontWeight: '600' }}>Refund account</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong, marginBottom: 10 }]} onPress={onSecurity}>
        <Text style={{ color: t.ink, fontWeight: '600' }}>Password and sign-ins</Text>
      </TouchableOpacity>
      <Text style={{ color: t.muted, fontSize: 13, marginBottom: 8, marginTop: 4 }}>Appearance</Text>
      <View style={{ marginBottom: 14 }}>
        <ThemeSelector />
      </View>
      <TouchableOpacity style={[styles.btn, { borderWidth: 1, borderColor: t.lineStrong }]} onPress={onSignOut}>
        <Text style={{ color: t.ink, fontWeight: '600' }}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  hBrand: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  hTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  chipTap: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  content: { padding: 20, paddingBottom: 28 },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 4 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabPill: { minHeight: 40, borderRadius: 20, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginHorizontal: 2 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 14 },
  h2: { fontSize: 17, fontWeight: '700', marginBottom: 10, marginTop: 6 },
  h3: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 12 },
  btn: { borderRadius: 14, paddingVertical: 15, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpi: { width: '48%', flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: 14 },
  prodRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 56, height: 56, borderRadius: 10 },
});
