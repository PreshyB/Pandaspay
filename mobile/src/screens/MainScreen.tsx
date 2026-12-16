import { useEffect, useState, type ReactNode } from 'react';
import { Image, RefreshControl, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api, imageUrl } from '../api/client';
import type { FundsSummary, OrderWithPayment, Product, User } from '../api/types';
import { BuyerOrderList, isDisputed, isDone, needsAccept, needsShipping, SellerOrderList, useOrders } from '../components/OrderLists';
import { Avatar, Button, Card, EmptyState, Field, LinkButton, ListRow, Pill, Row, Segmented } from '../components/ui';
import { formatMoney } from '../lib/money';
import { useAccount } from '../lib/useDevIdentity';
import { useCart } from '../lib/cart';
import ThemeSelector from '../components/ThemeSelector';
import { PhotoManager } from '../components/PhotoManager';
import type { RootStackParamList } from '../navigation';
import { shadow, useTokens } from '../theme/tokens';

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
  const [tab, setTab] = useState<TabId | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const cart = useCart();
  const sellerId = isSeller ? user?.id : undefined;
  const buyerId = user?.id;
  const sellerOrders = useOrders(() => (sellerId ? api.listOrdersForSeller(sellerId) : Promise.resolve([])), [sellerId]);
  const buyerOrders = useOrders(() => (buyerId ? api.listOrdersForBuyer(buyerId) : Promise.resolve([])), [buyerId]);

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
  const current: TabId = tab && tabs.some((x) => x.id === tab) ? tab : tabs[0].id;

  // Fresh numbers whenever someone switches tabs.
  useEffect(() => {
    if (current === 'home' || current === 'orders') buyerOrders.refresh();
    if (current === 'overview' || current === 'sales') sellerOrders.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  if (!user) return null;

  const openOrder = (orderId: string) => navigation.navigate('OrderStatus', { orderId });
  const onRefresh = () => {
    setRefreshing(true);
    buyerOrders.refresh();
    sellerOrders.refresh();
    setTimeout(() => setRefreshing(false), 700);
  };

  let content: ReactNode;
  if (current === 'overview' && sellerId)
    content = <SellerOverview user={user} sellerId={sellerId} orders={sellerOrders.orders ?? []} loaded={sellerOrders.orders !== null} go={setTab} onNew={() => navigation.navigate('SellerNewProduct')} onDelivery={() => navigation.navigate('SellerDelivery')} onPayouts={() => navigation.navigate('SellerPayouts')} />;
  else if (current === 'sales' && sellerId)
    content = <SellerOrdersTab sellerId={sellerId} orders={sellerOrders.orders} error={sellerOrders.error} refresh={sellerOrders.refresh} onOpen={openOrder} />;
  else if (current === 'products' && sellerId)
    content = <SellerProducts sellerId={sellerId} onNew={() => navigation.navigate('SellerNewProduct')} onOpen={(slug) => navigation.navigate('Product', { slug })} />;
  else if (current === 'orders') content = <BuyerOrdersTab orders={buyerOrders.orders} error={buyerOrders.error} onOpen={openOrder} onShop={() => setTab('home')} />;
  else if (current === 'account')
    content = <Account user={user} sellerStatus={sellerStatus} isSeller={isSeller} onApply={() => navigation.navigate('SellerApply')} onRefund={() => navigation.navigate('RefundAccount')} onSecurity={() => navigation.navigate('Security')} onSignOut={() => void signOut()} />;
  else
    content = <BuyHome sellerStatus={sellerStatus} isSeller={isSeller} onProduct={(slug) => navigation.navigate('Product', { slug })} onApply={() => navigation.navigate('SellerApply')} orders={buyerOrders.orders} error={buyerOrders.error} onOpen={openOrder} onSeeAll={() => setTab('orders')} />;

  return (
    <View style={[styles.flex, { backgroundColor: t.paper }]}>
      <View style={[styles.header, { backgroundColor: t.hero, paddingTop: insets.top + 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hSmall}>{greeting()}</Text>
          <Text style={styles.hTitle} numberOfLines={1}>{user.fullName.split(' ')[0]}</Text>
        </View>
        <TouchableOpacity style={styles.cartBtn} onPress={() => navigation.navigate('Cart')} accessibilityRole="button" accessibilityLabel={`Cart, ${cart.count} items`} activeOpacity={0.8}>
          <Text style={styles.cartText}>Cart</Text>
          {cart.count > 0 && (
            <View style={styles.cartBadge}>
              <Text style={{ color: t.hero, fontWeight: '800', fontSize: 12 }}>{cart.count}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.primary} colors={[t.primary]} />}
      >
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

function PageTitle({ title, sub }: { title: string; sub?: string }) {
  const t = useTokens();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ color: t.ink, fontSize: 26, fontWeight: '800' }}>{title}</Text>
      {sub ? <Text style={{ color: t.muted, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}

/* ───────────────────────────── Buyer ───────────────────────────── */

function BuyHome({ isSeller, sellerStatus, onProduct, onApply, orders, error, onOpen, onSeeAll }: {
  isSeller: boolean;
  sellerStatus: string;
  onProduct: (slug: string) => void;
  onApply: () => void;
  orders: OrderWithPayment[] | null;
  error: string | null;
  onOpen: (orderId: string) => void;
  onSeeAll: () => void;
}) {
  const t = useTokens();
  const [slug, setSlug] = useState('');
  const go = () => {
    if (slug.trim()) onProduct(slug.trim());
  };
  const active = (orders ?? []).filter((o) => !isDone(o));
  return (
    <View>
      <Card>
        <Text style={[styles.h2, { color: t.ink, marginBottom: 6 }]}>Buy with payment protection</Text>
        <Text style={{ color: t.inkSoft, lineHeight: 22, marginBottom: 16 }}>Found something on WhatsApp, Instagram or TikTok? Enter the product code the seller gave you.</Text>
        <Field label="Product code" value={slug} onChangeText={setSlug} placeholder="e.g. a1b2c3d4" autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={go} />
        <Button title="View product" disabled={!slug.trim()} onPress={go} />
      </Card>

      {!isSeller && (
        <TouchableOpacity activeOpacity={0.85} onPress={onApply} accessibilityRole="button">
          <Card tone={sellerStatus === 'PENDING' ? 'amber' : sellerStatus === 'REJECTED' ? 'alert' : 'primary'}>
            <Text style={{ color: sellerStatus === 'PENDING' ? t.amber : sellerStatus === 'REJECTED' ? t.alert : t.primary, fontWeight: '800', fontSize: 16 }}>
              {sellerStatus === 'PENDING' ? 'Seller application in review' : sellerStatus === 'REJECTED' ? 'See your seller application' : 'Want to sell on PayTight?'}
            </Text>
            <Text style={{ color: t.inkSoft, marginTop: 4, lineHeight: 21 }}>
              {sellerStatus === 'PENDING' ? 'We’ll let you know as soon as it’s approved.' : 'Apply in a few minutes. We approve every seller before they can list products.'}
            </Text>
            {sellerStatus !== 'PENDING' && <Text style={{ color: t.primary, fontWeight: '800', marginTop: 10 }}>{sellerStatus === 'REJECTED' ? 'Review →' : 'Start selling →'}</Text>}
          </Card>
        </TouchableOpacity>
      )}

      <View style={styles.sectionRow}>
        <Text style={[styles.h2, { color: t.ink, marginBottom: 0 }]}>{active.length ? 'In progress' : 'Recent orders'}</Text>
        {(orders?.length ?? 0) > 3 && <LinkButton title="See all" onPress={onSeeAll} align="right" />}
      </View>
      <BuyerOrderList orders={active.length ? active : orders} error={error} onOpen={onOpen} limit={3} emptyTitle="No orders yet" emptyBody="When you buy something through PayTight, you can follow it here." />
    </View>
  );
}

function BuyerOrdersTab({ orders, error, onOpen, onShop }: { orders: OrderWithPayment[] | null; error: string | null; onOpen: (id: string) => void; onShop: () => void }) {
  const [view, setView] = useState<'active' | 'done' | 'all'>('active');
  const all = orders ?? [];
  const nActive = all.filter((o) => !isDone(o)).length;
  const shown = orders === null ? null : view === 'all' ? all : all.filter((o) => (view === 'done' ? isDone(o) : !isDone(o)));
  return (
    <View>
      <PageTitle title="My orders" sub={orders ? `${all.length} order${all.length === 1 ? '' : 's'}` : undefined} />
      {all.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <Segmented value={view} onChange={setView} options={[{ value: 'active', label: `Active${nActive ? ` (${nActive})` : ''}` }, { value: 'done', label: 'Completed' }, { value: 'all', label: 'All' }]} />
        </View>
      )}
      <BuyerOrderList
        orders={shown}
        error={error}
        onOpen={onOpen}
        emptyTitle={all.length ? (view === 'done' ? 'Nothing completed yet' : 'No active orders') : 'No orders yet'}
        emptyBody={all.length ? 'Switch the filter above to see your other orders.' : 'When you buy something through PayTight, you can follow it here.'}
        emptyAction={all.length ? undefined : 'Find a product'}
        onEmptyAction={onShop}
      />
    </View>
  );
}

/* ───────────────────────────── Seller ───────────────────────────── */

function SellerOverview({ user, sellerId, orders, loaded, go, onNew, onDelivery, onPayouts }: {
  onDelivery: () => void;
  onPayouts: () => void;
  user: User;
  sellerId: string;
  orders: OrderWithPayment[];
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
      <PageTitle title="Overview" sub={`Welcome back, ${user.fullName.split(' ')[0]}`} />

      <View style={[styles.lead, { backgroundColor: t.hero }, shadow.card]}>
        <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' }}>Ready to withdraw</Text>
        <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800', marginTop: 4 }}>{money(funds?.eligibleMinor)}</Text>
        <TouchableOpacity style={styles.leadBtn} onPress={onPayouts} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Sales and payouts">
          <Text style={{ color: t.hero, fontWeight: '800', fontSize: 15 }}>Sales and payouts</Text>
        </TouchableOpacity>
      </View>

      <Card>
        <Row label="Protected, awaiting delivery" value={money(funds?.pendingSettlementMinor)} />
        <Row label="On hold (disputes)" value={money(funds?.onHoldMinor)} tone={funds && funds.onHoldMinor !== '0' ? undefined : 'muted'} />
        <Row label="Paid out so far" value={money(funds?.paidOutMinor)} />
      </Card>

      <Text style={[styles.h2, { color: t.ink }]}>Needs your attention</Text>
      <Card style={todo > 0 ? { paddingVertical: 4 } : undefined}>
        {!loaded ? (
          <Text style={{ color: t.muted }}>Loading…</Text>
        ) : todo === 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.okDot, { backgroundColor: t.protectedSoft }]}>
              <Text style={{ color: t.protected, fontWeight: '800', fontSize: 18 }}>✓</Text>
            </View>
            <Text style={{ color: t.inkSoft, flex: 1, lineHeight: 21 }}>You’re all caught up. New paid orders show up here.</Text>
          </View>
        ) : (
          <View>
            {accept > 0 && <ListRow title={`${accept} ${accept === 1 ? 'order' : 'orders'} to accept`} sub="Accept or decline the buyer’s order" onPress={() => go('sales')} />}
            {ship > 0 && <ListRow title={`${ship} ${ship === 1 ? 'order' : 'orders'} to ship`} sub="Add the waybill number once it’s sent" onPress={() => go('sales')} />}
            {disputes > 0 && <ListRow title={`${disputes} open ${disputes === 1 ? 'dispute' : 'disputes'}`} sub="Respond so we can review fairly" tone="alert" onPress={() => go('sales')} last />}
          </View>
        )}
      </Card>

      <Text style={[styles.h2, { color: t.ink }]}>Shortcuts</Text>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow title="List a product" sub="Add photos, price and stock" onPress={onNew} />
        <ListRow title="Delivery and shipping" sub="Where you deliver and what it costs" onPress={onDelivery} last />
      </Card>
    </View>
  );
}

function SellerOrdersTab({ sellerId, orders, error, refresh, onOpen }: { sellerId: string; orders: OrderWithPayment[] | null; error: string | null; refresh: () => void; onOpen: (id: string) => void }) {
  const [view, setView] = useState<'todo' | 'all'>('todo');
  const all = orders ?? [];
  const todoList = all.filter((o) => needsAccept(o) || needsShipping(o) || isDisputed(o));
  const shown = orders === null ? null : view === 'all' ? all : todoList;
  return (
    <View>
      <PageTitle title="Orders" sub={orders ? `${all.length} total` : undefined} />
      {all.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <Segmented value={view} onChange={setView} options={[{ value: 'todo', label: `To do${todoList.length ? ` (${todoList.length})` : ''}` }, { value: 'all', label: 'All orders' }]} />
        </View>
      )}
      <SellerOrderList
        sellerId={sellerId}
        orders={shown}
        error={error}
        refresh={refresh}
        onOpen={onOpen}
        emptyTitle={all.length ? 'Nothing to do right now' : 'No orders yet'}
        emptyBody={all.length ? 'You’re all caught up. Switch to All orders to see everything.' : 'They appear here once a buyer pays from one of your product codes.'}
      />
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [sellerId]);

  const share = (p: Product) =>
    void Share.share({ message: `Buy “${p.title}” with payment protection on PayTight. Open the app and enter this product code: ${p.slug}` }).catch(() => undefined);

  return (
    <View>
      <PageTitle title="Products" sub={products ? `${products.length} listed` : undefined} />
      <Button title="+ List a product" onPress={onNew} style={{ marginBottom: 16 }} />
      {error && <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>}
      {products === null && !error && <Text style={{ color: t.muted }}>Loading your products…</Text>}
      {products?.length === 0 && <EmptyState title="No products yet" body="List your first one to get a code you can share on WhatsApp, Instagram or TikTok." />}
      {products?.map((p) => {
        const photo = [...(p.images ?? [])].sort((a, b) => a.position - b.position)[0];
        const stock = p.skus?.length ? p.skus.reduce((n, s) => n + s.stockQuantity, 0) : p.stockQuantity;
        return (
          <Card key={p.id} style={{ padding: 0, overflow: 'hidden' }}>
            <TouchableOpacity style={styles.prodRow} onPress={() => onOpen(p.slug)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Open ${p.title}`}>
              {photo ? (
                <Image source={{ uri: imageUrl(photo.id) }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, { backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ color: t.primary, fontWeight: '800', fontSize: 24 }}>{p.title.slice(0, 1).toUpperCase()}</Text>
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }} numberOfLines={2}>{p.title}</Text>
                <Text style={{ color: t.ink, fontWeight: '700' }}>{formatMoney(p.priceMinor, p.currency)}</Text>
                <View style={{ alignSelf: 'flex-start' }}>
                  {stock < 1 ? <Pill text="Sold out" tone="alert" /> : stock <= 5 ? <Pill text={`Only ${stock} left`} tone="amber" /> : <Pill text={`${stock} in stock`} />}
                </View>
              </View>
            </TouchableOpacity>
            <View style={[styles.codeRow, { backgroundColor: t.primarySoft }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>PRODUCT CODE</Text>
                <Text style={{ color: t.primary, fontSize: 18, fontWeight: '800', letterSpacing: 1 }} selectable>{p.slug}</Text>
              </View>
              <TouchableOpacity style={[styles.shareBtn, { backgroundColor: t.primary }]} onPress={() => share(p)} accessibilityRole="button" accessibilityLabel={`Share ${p.title}`}>
                <Text style={{ color: t.onPrimary, fontWeight: '800' }}>Share</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.photosBtn} onPress={() => setOpen(open === p.id ? null : p.id)} accessibilityRole="button">
              <Text style={{ color: t.primary, fontWeight: '700' }}>{open === p.id ? 'Hide photos' : `Photos (${p.images?.length ?? 0})`}</Text>
            </TouchableOpacity>
            {open === p.id && (
              <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
                <PhotoManager product={p} onChanged={load} />
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}

/* ───────────────────────────── Account ───────────────────────────── */

function Account({ user, isSeller, sellerStatus, onApply, onRefund, onSecurity, onSignOut }: { user: User; isSeller: boolean; sellerStatus: string; onApply: () => void; onRefund: () => void; onSecurity: () => void; onSignOut: () => void }) {
  const t = useTokens();
  return (
    <View>
      <PageTitle title="Account" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={user.fullName} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 18 }} numberOfLines={1}>{user.fullName}</Text>
            <Text style={{ color: t.muted, marginTop: 1 }} numberOfLines={1}>{user.email}</Text>
            <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
              <Pill text={isSeller ? 'Buyer and seller' : sellerStatus === 'PENDING' ? 'Seller application in review' : 'Buyer'} tone={isSeller ? 'protected' : sellerStatus === 'PENDING' ? 'amber' : 'primary'} />
            </View>
          </View>
        </View>
      </Card>

      {!isSeller && sellerStatus !== 'PENDING' && (
        <TouchableOpacity activeOpacity={0.85} onPress={onApply} accessibilityRole="button">
          <Card tone="primary">
            <Text style={{ color: t.primary, fontWeight: '800', fontSize: 16 }}>{sellerStatus === 'REJECTED' ? 'See your seller application' : 'Start selling on PayTight'}</Text>
            <Text style={{ color: t.inkSoft, marginTop: 4, lineHeight: 21 }}>We approve every seller before they can list products.</Text>
          </Card>
        </TouchableOpacity>
      )}

      <Text style={[styles.h2, { color: t.ink }]}>Settings</Text>
      <Card style={{ paddingVertical: 4 }}>
        <ListRow title="Refund account" sub="Where we send your money if a refund is approved" onPress={onRefund} />
        <ListRow title="Password and sign-ins" sub="Change your password and see where you’re logged in" onPress={onSecurity} last />
      </Card>

      <Text style={[styles.h2, { color: t.ink }]}>Appearance</Text>
      <Card>
        <ThemeSelector />
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 10 }}>Auto follows your phone’s light or dark setting.</Text>
      </Card>

      <Button title="Log out" variant="secondary" onPress={onSignOut} style={{ marginTop: 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  hSmall: { color: 'rgba(255,255,255,0.75)', fontSize: 14, fontWeight: '600' },
  hTitle: { color: '#fff', fontSize: 26, fontWeight: '800' },
  cartBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.18)' },
  cartText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  cartBadge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  content: { padding: 20, paddingBottom: 28 },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 4 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabPill: { minHeight: 40, borderRadius: 20, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginHorizontal: 2 },
  h2: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 10 },
  lead: { borderRadius: 24, padding: 20, marginBottom: 14 },
  leadBtn: { alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', marginTop: 16 },
  okDot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  prodRow: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16 },
  thumb: { width: 76, height: 76, borderRadius: 16 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  shareBtn: { minHeight: 44, borderRadius: 22, paddingHorizontal: 20, justifyContent: 'center' },
  photosBtn: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
});
