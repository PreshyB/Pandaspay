import { NavLink, Outlet } from 'react-router-dom';
import { useAccount } from '../lib/account';

type Item = { to: string; label: string; end?: boolean; icon: string };

const GROUPS: Array<{ title: string; items: Item[] }> = [
  {
    title: 'Overview',
    items: [{ to: '/admin', label: 'Overview', end: true, icon: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' }],
  },
  {
    title: 'Needs a person',
    items: [
      { to: '/admin/disputes', label: 'Disputes', icon: 'M12 3l9 16H3zM12 10v4M12 17v.5' },
      { to: '/admin/sellers', label: 'Seller applications', icon: 'M4 21v-2a4 4 0 014-4h4a4 4 0 014 4v2M10 11a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6' },
      { to: '/admin/payouts', label: 'Payout requests', icon: 'M3 6h18v12H3zM3 10h18M7 15h3' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/admin/reconciliation', label: 'Reconciliation', icon: 'M5 12l4 4 10-10' },
      { to: '/admin/webhooks', label: 'Webhook events', icon: 'M13 2L4 14h7l-1 8 9-12h-7z' },
      { to: '/admin/audit', label: 'Audit log', icon: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4' },
      { to: '/admin/sessions', label: 'Active sign-ins', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2' },
    ],
  },
];

/** The admin workspace: one side menu around every admin screen. Web only. */
export default function AdminLayout() {
  const { user } = useAccount();
  return (
    <div className="sd">
      <aside className="sd__side" aria-label="Admin menu">
        <div className="sd__who">
          <span className="sd__avatar" aria-hidden="true">{(user?.fullName ?? 'A').trim().charAt(0).toUpperCase()}</span>
          <div>
            <strong>{user?.fullName ?? 'Test admin'}</strong>
            <span>PayTight admin</span>
          </div>
        </div>
        <nav className="sd__nav">
          {GROUPS.map((g) => (
            <div key={g.title} style={{ display: 'contents' }}>
              <p className="sd__group">{g.title}</p>
              {g.items.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `sd__link${isActive ? ' sd__link--on' : ''}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d={n.icon} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {n.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="sd__body">
        <Outlet />
      </div>
    </div>
  );
}
