import { RouteErrorPage } from './RouteErrorPage.jsx';
import { UnsavedChangesProvider } from './UnsavedChangesProvider.jsx';
import { lazy, Suspense } from 'react';
const AdminCustomerPage = lazy(() =>
  import('../features/admin/AdminCustomerPage.jsx').then((m) => ({ default: m.AdminCustomerPage })),
);
const AdminServers = lazy(() =>
  import('../features/admin/AdminServers.jsx').then((m) => ({ default: m.AdminServers })),
);
import { SupportPage } from '../features/support/SupportPage.jsx';
import { NotificationsPage } from '../features/notifications/NotificationsPage.jsx';
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router';
import { useAuth } from '../features/auth/useAuth.js';
import { PasswordRecoveryPage } from '../features/auth/PasswordRecoveryPage.jsx';
import { AuthPage } from '../features/auth/AuthPage.jsx';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { DashboardPage } from '../features/dashboard/DashboardPage.jsx';
import { PackagesPage } from '../features/packages/PackagesPage.jsx';
import { OrdersPage } from '../features/orders/OrdersPage.jsx';
import { AccountPage } from '../features/account/AccountPage.jsx';
const AdminLayout = lazy(() =>
  import('../features/admin/AdminLayout.jsx').then((m) => ({ default: m.AdminLayout })),
);
const AdminPage = lazy(() =>
  import('../features/admin/AdminPage.jsx').then((m) => ({ default: m.AdminPage })),
);
import { HelpPage } from '../features/help/HelpPage.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
const WalletPage = lazy(() =>
  import('../features/wallet/WalletPage.jsx').then((m) => ({ default: m.WalletPage })),
);
const AdminWalletPage = lazy(() =>
  import('../features/wallet/AdminWalletPage.jsx').then((m) => ({ default: m.AdminWalletPage })),
);
const ReferralsPage = lazy(() =>
  import('../features/wallet/ReferralsPage.jsx').then((m) => ({ default: m.ReferralsPage })),
);
const AdminReferralsPage = lazy(() =>
  import('../features/wallet/ReferralsPage.jsx').then((m) => ({ default: m.AdminReferralsPage })),
);
function Deferred({ children }) {
  return <Suspense fallback={<LoadingState label="Loading page..." />}>{children}</Suspense>;
}
function HomeRoute() {
  const { user } = useAuth();
  return user.role === 'ADMIN' ? <Navigate to="/admin" replace /> : <DashboardPage />;
}
function AccountRoute() {
  const { user } = useAuth();
  return user.role === 'ADMIN' ? <Navigate to="/admin/account" replace /> : <AccountPage />;
}
function ProtectedRoute() {
  const { user } = useAuth(),
    location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />;
}
function AdminRoute() {
  const { user } = useAuth();
  return user.role === 'ADMIN' ? (
    <Suspense fallback={<LoadingState label="Loading admin workspace..." />}>
      <Outlet />
    </Suspense>
  ) : (
    <Navigate to="/" replace />
  );
}
function PortalRoutes() {
  const { loading, error, retry } = useAuth();
  if (loading) return <LoadingState label="Opening your portal…" />;
  if (error)
    return (
      <div className="mx-auto mt-20 max-w-lg px-5">
        <ErrorState error={error} onRetry={retry} />
      </div>
    );
  return (
    <Routes>
      <Route path="/forgot-password" element={<PasswordRecoveryPage key="forgot" />} />
      <Route path="/reset-password" element={<PasswordRecoveryPage key="reset" reset />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="admin/customers/:customerId" element={<AdminCustomerPage />} />
            <Route path="admin/servers" element={<AdminServers />} />
            <Route path="admin/support" element={<SupportPage />} />
            <Route path="admin/notifications" element={<NotificationsPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route
              path="admin/referrals"
              element={
                <Deferred>
                  <AdminReferralsPage />
                </Deferred>
              }
            />
            <Route
              path="admin/wallet"
              element={
                <Deferred>
                  <AdminWalletPage />
                </Deferred>
              }
            />
            <Route path="admin/account" element={<AccountPage administration />} />
          </Route>
        </Route>
        <Route element={<AppLayout />}>
          <Route index element={<HomeRoute />} />
          <Route
            path="referrals"
            element={
              <Deferred>
                <ReferralsPage />
              </Deferred>
            }
          />
          <Route
            path="wallet"
            element={
              <Deferred>
                <WalletPage />
              </Deferred>
            }
          />
          <Route path="packages" element={<PackagesPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="account" element={<AccountRoute />} />
          <Route path="support" element={<SupportPage />} />
          <Route path="help" element={<HelpPage />} />

          <Route
            path="*"
            element={
              <EmptyState
                title="Page not found"
                description="Let’s get you back to your connection."
                action={
                  <Link to="/" className="link-button">
                    Back to dashboard
                  </Link>
                }
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}
const router = createBrowserRouter([
  {
    path: '*',
    errorElement: <RouteErrorPage />,
    element: (
      <UnsavedChangesProvider>
        <PortalRoutes />
      </UnsavedChangesProvider>
    ),
  },
], { basename: import.meta.env.BASE_URL });
export function App() {
  return <RouterProvider router={router} />;
}
