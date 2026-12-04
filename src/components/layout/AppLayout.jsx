import { useEffect } from 'react';
import { CustomerPageNavigation } from './CustomerPageNavigation.jsx';
import './customer-navigation.css';
import { NotificationBell } from '../../features/notifications/NotificationBell.jsx';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  UserRound,
  LogOut,
  ShieldCheck,
  UserCircle,
  CreditCard,
} from 'lucide-react';
import { Brand } from './Brand.jsx';
import { useAuth } from '../../features/auth/useAuth.js';
import { useResource } from '../../hooks/useResource.js';
import { useToast } from '../../hooks/useToast.js';
import { homeForUser } from '../../features/auth/authRouting.js';
import '../../styles/customer.css';
import '../../styles/customer-essential.css';
import '../../features/dashboard/dashboard.css';
const links = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/packages', 'Packages', Package],
  ['/orders', 'My orders', ShoppingBag],
  ['/wallet', 'Wallet', CreditCard],
  ['/account', 'My account', UserRound],
];
export function AppLayout() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo?.({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  const { user, logout } = useAuth(),
    navigate = useNavigate(),
    toast = useToast(),
    meta = useResource('/meta');
  async function signOut() {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      toast(error.message);
    }
  }
  function navigation(mobile = false) {
    return (
      <nav
        aria-label={mobile ? 'Mobile navigation' : 'Main navigation'}
        className={mobile ? 'customer-mobile-nav' : 'customer-nav'}
      >
        {links.map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={
              to === '/'
                ? homeForUser(user)
                : to === '/account' && user.role === 'ADMIN'
                  ? '/admin/account'
                  : to
            }
            end={to === '/'}
            className={({ isActive }) => (isActive ? 'is-active' : '')}
          >
            <Icon size={mobile ? 19 : 16} />
            <span>
              {to === '/' && user.role === 'ADMIN'
                ? 'Admin workspace'
                : to === '/account' && user.role === 'ADMIN'
                  ? 'Admin account'
                  : label}
            </span>
          </NavLink>
        ))}
      </nav>
    );
  }
  return (
    <div
      className={`customer-shell${location.pathname === '/' ? ' customer-shell--dashboard' : location.pathname === '/packages' ? ' customer-shell--packages' : location.pathname === '/orders' ? ' customer-shell--orders' : location.pathname === '/account' ? ' customer-shell--account' : location.pathname === '/wallet' ? ' customer-shell--wallet' : ['/referrals', '/notifications', '/support', '/help'].includes(location.pathname) ? ' customer-shell--utility' : ''}`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <div className="customer-header-wrap">
        <header className="customer-header">
          <Brand />
          {navigation()}
          <div className="customer-header-actions">
            <Link to="/support" aria-label="Contact support" className="text-xs">
              Support
            </Link>
            <NotificationBell />
            <Link
              className="customer-account-menu"
              to={user.role === 'ADMIN' ? '/admin/account' : '/account'}
              aria-label="Account settings"
            >
              <UserCircle size={19} />
              <span>{user.name.split(' ')[0]}</span>
            </Link>
            <button onClick={signOut} aria-label="Sign out" className="customer-signout">
              <LogOut size={16} />
            </button>
          </div>
        </header>
      </div>
      <main id="main-content" className="customer-main">
        <CustomerPageNavigation pathname={location.pathname} />
        <Outlet />
      </main>
      <footer className="customer-essential-footer">
        <span>© {new Date().getFullYear()} NEXA VPN</span>
        <div>
          <Link to="/help">Setup guide</Link>
          <Link to="/referrals">Refer & earn</Link>
          {user.role === 'ADMIN' && <Link to="/admin">Admin</Link>}
        </div>
      </footer>
      {meta.data?.provisioningMode === 'demo' && (
        <div className="customer-demo">
          <ShieldCheck size={13} />
          Demo environment · No live VPN account is issued. Do not send payments.
        </div>
      )}
      {navigation(true)}
    </div>
  );
}
