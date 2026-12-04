import { NotificationBell } from '../notifications/NotificationBell.jsx';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Package,
  ArrowUpRight,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  CircleHelp,
} from 'lucide-react';
import { Brand } from '../../components/layout/Brand.jsx';
import { useAuth } from '../auth/useAuth.js';
import { useResource } from '../../hooks/useResource.js';
import { useToast } from '../../hooks/useToast.js';
import './admin.css';
import './admin-theme.css';
const items = [
  ['overview', 'Overview', LayoutDashboard],
  ['monitoring', 'Monitoring', ShieldCheck],
  ['customers', 'Customers', Users],
  ['payments', 'Payments', CreditCard],
  ['payment-details', 'Payment details', CreditCard],
  ['packages', 'Packages & pricing', Package],
];
export function AdminLayout() {
  const { user, logout } = useAuth(),
    location = useLocation(),
    navigate = useNavigate(),
    toast = useToast(),
    meta = useResource('/meta');
  const [open, setOpen] = useState(false),
    [signingOut, setSigningOut] = useState(false);
  const requested = new URLSearchParams(location.search).get('view');
  const selected =
    location.pathname === '/admin/referrals'
      ? 'referrals'
      : location.pathname === '/admin/wallet'
        ? 'wallet'
        : location.pathname.startsWith('/admin/customers/')
          ? 'customers'
          : location.pathname === '/admin/account'
            ? 'account'
            : location.pathname === '/admin/servers'
              ? 'servers'
              : location.pathname === '/admin/support'
                ? 'support'
                : location.pathname === '/admin/notifications'
                  ? 'notifications'
                  : ['payments', 'packages', 'payment-details', 'monitoring', 'customers'].includes(
                        requested,
                      )
                    ? requested
                    : 'overview';
  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);
  const title =
    selected === 'referrals'
      ? 'Referral program'
      : selected === 'wallet'
        ? 'Wallet top-ups'
        : selected === 'account'
          ? 'Admin account'
          : selected === 'servers'
            ? 'VPN servers'
            : selected === 'support'
              ? 'Customer support'
              : selected === 'notifications'
                ? 'Notifications'
                : items.find(([id]) => id === selected)?.[1] || 'Overview';
  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      toast(error.message);
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <div className="admin-shell">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      {open && (
        <button
          className="admin-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside id="admin-navigation" className={`admin-sidebar ${open ? 'is-open' : ''}`}>
        <div className="admin-brand">
          <Brand to="/admin" />
          <button
            className="admin-icon-button admin-mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="admin-workspace">
          <span className="admin-workspace-icon">
            <ShieldCheck size={18} />
          </span>
          <div>
            <strong>Admin workspace</strong>
            <small>Manage your connections</small>
          </div>
          <span className="admin-dot" />
        </div>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav aria-label="Admin navigation" className="admin-nav">
          {items.map(([id, label, Icon]) => (
            <Link
              key={id}
              to={id === 'overview' ? '/admin' : `/admin?view=${id}`}
              aria-current={selected === id ? 'page' : undefined}
              className={selected === id ? 'is-active' : ''}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} />
              {label}
              {selected === id && <ChevronRight size={14} className="ml-auto" />}
            </Link>
          ))}
        </nav>
        <p className="admin-nav-label mt-9">QUICK LINKS</p>
        <nav aria-label="Admin quick links" className="admin-nav">
          <Link
            to="/admin/referrals"
            className={selected === 'referrals' ? 'is-active' : ''}
            aria-current={selected === 'referrals' ? 'page' : undefined}
          >
            <Users size={18} />
            Referral program
          </Link>
          <Link
            to="/admin/wallet"
            className={selected === 'wallet' ? 'is-active' : ''}
            aria-current={selected === 'wallet' ? 'page' : undefined}
          >
            <CreditCard size={18} />
            Wallet top-ups
          </Link>
          <Link
            to="/admin/servers"
            className={selected === 'servers' ? 'is-active' : ''}
            aria-current={selected === 'servers' ? 'page' : undefined}
          >
            <ShieldCheck size={18} />
            VPN servers
          </Link>
          <Link
            to="/admin/support"
            className={selected === 'support' ? 'is-active' : ''}
            aria-current={selected === 'support' ? 'page' : undefined}
          >
            <CircleHelp size={18} />
            Customer support
          </Link>
          <Link to="/packages" target="_blank" rel="noopener noreferrer">
            <ArrowUpRight size={18} />
            Customer portal preview
          </Link>
          <Link to="/help">
            <CircleHelp size={18} />
            Setup guide
          </Link>
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-environment">
            <span
              className={`admin-dot ${meta.data?.provisioningMode === 'xui' ? '' : 'is-muted'}`}
            />
            <div>
              <strong>
                {meta.data?.provisioningMode === 'xui'
                  ? 'Live provisioning configured'
                  : meta.data?.provisioningMode === 'demo'
                    ? 'Demo environment'
                    : 'Provisioning status'}
              </strong>
              <small>
                {meta.data?.provisioningMode === 'xui'
                  ? '3X-UI integration'
                  : meta.data?.provisioningMode === 'demo'
                    ? 'Activations are simulated'
                    : meta.error
                      ? 'Unable to load status'
                      : 'Check server configuration'}
              </small>
            </div>
          </div>
          <div className="admin-sidebar-user">
            <span className="admin-avatar">{user.name[0].toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <strong className="block truncate">{user.name}</strong>
              <small>Administrator</small>
            </div>
            <button
              disabled={signingOut}
              className="admin-icon-button"
              aria-label="Sign out"
              onClick={signOut}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <div className="admin-content">
        <header className="admin-topbar">
          <div className="flex items-center gap-3">
            <button
              className="admin-icon-button admin-mobile-only"
              aria-label="Open navigation"
              aria-expanded={open}
              aria-controls="admin-navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={20} />
            </button>
            <span className="text-muted">Workspace</span>
            <ChevronRight size={13} className="text-muted" />
            <strong>{title}</strong>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="admin-role-pill">
              <ShieldCheck size={12} />
              Admin
            </span>
            <Link
              to="/admin/account"
              className="admin-avatar"
              aria-label="Admin account"
              title="Admin account"
              aria-current={selected === 'account' ? 'page' : undefined}
            >
              {user.name[0].toUpperCase()}
            </Link>
          </div>
        </header>
        <main id="admin-main" className="admin-main">
          <Outlet />
        </main>
        <footer className="admin-footer">
          <span>© {new Date().getFullYear()} NEXA VPN</span>
          <span>Your network. Your workspace.</span>
        </footer>
      </div>
    </div>
  );
}
