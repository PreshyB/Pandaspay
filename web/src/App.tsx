import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BrandMark } from './components/BrandMark';
import { SiteMenu } from './components/SiteMenu';
import { useAccount } from './lib/account';
import { useCart } from './lib/cart';
import GetStartedPage from './pages/GetStartedPage';
import HomePage from './pages/HomePage';
import MyOrdersPage from './pages/MyOrdersPage';
import ProductPage from './pages/ProductPage';
import OrderStatusPage from './pages/OrderStatusPage';
import PaymentPage from './pages/PaymentPage';
import RefundAccountPage from './pages/RefundAccountPage';
import SellerLayout from './pages/SellerLayout';
import AdminLayout from './pages/AdminLayout';
import SellerOverviewPage from './pages/SellerOverviewPage';
import SellerOrdersPage from './pages/SellerOrdersPage';
import SellerProductsPage from './pages/SellerProductsPage';
import SellerNewProductPage from './pages/SellerNewProductPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import AdminSellersPage from './pages/AdminSellersPage';
import SellerFundsPage from './pages/SellerFundsPage';
import AdminOverviewPage from './pages/AdminOverviewPage';
import AdminSessionsPage from './pages/AdminSessionsPage';
import SecurityPage from './pages/SecurityPage';
import AdminWebhooksPage from './pages/AdminWebhooksPage';
import AdminAuditPage from './pages/AdminAuditPage';
import AdminPayoutsPage from './pages/AdminPayoutsPage';
import AdminReconciliationPage from './pages/AdminReconciliationPage';
import SignInPage from './pages/SignInPage';
import AdminDisputesPage from './pages/AdminDisputesPage';
import AdminDisputePage from './pages/AdminDisputePage';
import SellerDeliveryPage from './pages/SellerDeliveryPage';
import StartSellingPage from './pages/StartSellingPage';

/** Scrolls to #section after navigation, and to the top on a plain page change. */
function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const { user, isSeller, isAdmin } = useAccount();
  const { count } = useCart();

  return (
    <div className="shell">
      <ScrollToHash />
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="PayTight home">
          <BrandMark size={30} />
          <span className="brand__name">PayTight</span>
        </NavLink>
        <nav className="topbar__nav" aria-label="Main">
          {user && <NavLink className="topbar__link" to="/orders">My orders</NavLink>}
          {isSeller && <NavLink className="topbar__link" to="/seller">Seller dashboard</NavLink>}
          {user && !isSeller && <NavLink className="topbar__link" to="/start-selling">Sell on PayTight</NavLink>}
          {isAdmin && <NavLink className="topbar__link" to="/admin">Admin</NavLink>}
          {!user && <NavLink className="topbar__link" to="/start-selling">Sell on PayTight</NavLink>}
          {!user && <NavLink className="topbar__link" to="/sign-in">Sign in</NavLink>}
        </nav>
        <div className="topbar__actions">
          <Link className="cartlink" to="/cart" aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="19" r="1.5" fill="currentColor" /><circle cx="17" cy="19" r="1.5" fill="currentColor" /></svg>
            {count > 0 && <span className="cartlink__n">{count}</span>}
          </Link>
          {user ? (
            <Link className="avatar" to="/security" aria-label={`Account: ${user.fullName}`} title={user.fullName}>
              {user.fullName.trim().charAt(0).toUpperCase()}
            </Link>
          ) : (
            <Link className="btn btn--sm" to="/get-started">
              Get started
            </Link>
          )}
          <SiteMenu />
        </div>
      </header>
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/get-started" element={<GetStartedPage />} />
          <Route path="/orders" element={<MyOrdersPage />} />
          <Route path="/start-selling" element={<StartSellingPage />} />
          <Route path="/p/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/orders/:orderId" element={<OrderStatusPage />} />
          <Route path="/orders/:orderId/pay" element={<PaymentPage />} />
          <Route path="/refund-account" element={<RefundAccountPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="sessions" element={<AdminSessionsPage />} />
            <Route path="webhooks" element={<AdminWebhooksPage />} />
            <Route path="audit" element={<AdminAuditPage />} />
            <Route path="sellers" element={<AdminSellersPage />} />
            <Route path="disputes" element={<AdminDisputesPage />} />
            <Route path="disputes/:disputeId" element={<AdminDisputePage />} />
            <Route path="reconciliation" element={<AdminReconciliationPage />} />
            <Route path="payouts" element={<AdminPayoutsPage />} />
          </Route>
          <Route path="/seller" element={<SellerLayout />}>
            <Route index element={<SellerOverviewPage />} />
            <Route path="orders" element={<SellerOrdersPage />} />
            <Route path="products" element={<SellerProductsPage />} />
            <Route path="funds" element={<SellerFundsPage />} />
            <Route path="delivery" element={<SellerDeliveryPage />} />
            <Route path="new-product" element={<SellerNewProductPage />} />
          </Route>
        </Routes>
      </main>
      <footer className="footer">
        <span>Payment protection follows PayTight's terms and doesn't cover every case.</span>
        <span>Test mode: payments are simulated and no real money moves.</span>
      </footer>
    </div>
  );
}
