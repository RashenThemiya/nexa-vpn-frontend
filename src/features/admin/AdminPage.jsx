import { AdminPageHeader } from './AdminPageHeader.jsx';
import { LayoutDashboard, Users, Activity, CreditCard, Package, Landmark } from 'lucide-react';
import { AdminCustomers } from './AdminCustomers.jsx';
import { AdminMonitoring } from './AdminMonitoring.jsx';
import { AdminPaymentSettings } from './AdminPaymentSettings.jsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { RefreshCw, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router';
import { useResource } from '../../hooks/useResource.js';
import { useToast } from '../../hooks/useToast.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import { AdminOverview } from './AdminOverview.jsx';
import { AdminOrders } from './AdminOrders.jsx';
import { AdminPackages } from './AdminPackages.jsx';
export function AdminPage() {
  const [routeParams] = useSearchParams();
  const [orderQuery, setOrderQuery] = useState(() => ({
    page: 1,
    status: routeParams.get('search') ? 'ALL' : 'PENDING',
    search: routeParams.get('search') || '',
  }));
  const requested = routeParams.get('view');
  const view = ['payments', 'packages', 'payment-details', 'monitoring', 'customers'].includes(
    requested,
  )
    ? requested
    : 'overview';
  const resource = useResource(
    view === 'overview'
      ? '/admin/overview'
      : view === 'payments'
        ? `/admin/orders?page=${orderQuery.page}&status=${orderQuery.status}&search=${encodeURIComponent(orderQuery.search)}`
        : null,
  );
  const catalog = useResource(view === 'packages' ? '/admin/packages' : null);
  const toast = useToast();
  const [busyId, setBusyId] = useState(null),
    [error, setError] = useState('');
  const orders = resource.data?.orders || [];
  const blocked =
    view === 'overview'
      ? resource.data?.summary?.blocked || 0
      : orders.filter((o) => o.provisioningState === 'BLOCKED').length;
  usePollWhile(
    Boolean(resource.data?.summary?.working) ||
      orders.some((o) => ['QUEUED', 'RUNNING', 'RETRY'].includes(o.provisioningState)),
    resource.refresh,
  );
  async function review(id, decision, connectionId) {
    if (busyId) return;
    setBusyId(id);
    setError('');
    try {
      const result = await api('/admin/orders/' + id, {
        method: 'PATCH',
        body: { decision, ...(connectionId ? { connectionId } : {}) },
      });
      toast(
        decision === 'REJECT'
          ? 'Order rejected.'
          : result.order.provisioningState
            ? 'Payment approved. Activation is queued.'
            : result.order.renewalSubscriptionId
              ? 'Demo subscription renewed.'
              : 'Demo subscription created.',
      );
      resource.refresh();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusyId(null);
    }
  }
  async function deleteReceipt(id) {
    if (busyId) return false;
    setBusyId(id);
    setError('');
    try {
      await api('/admin/orders/' + id + '/receipt', { method: 'DELETE' });
      toast('Receipt removed. Order history and VPN subscription were kept.');
      resource.refresh();
      return true;
    } catch (reason) {
      setError(reason.message);
      return false;
    } finally {
      setBusyId(null);
    }
  }
  const pageIcons = {
    overview: LayoutDashboard,
    customers: Users,
    monitoring: Activity,
    payments: CreditCard,
    packages: Package,
    'payment-details': Landmark,
  };
  const headings = {
    customers: [
      'Customer management',
      'Find customer accounts, review subscriptions and manage VPN access.',
    ],
    monitoring: [
      'System monitoring',
      'Panel health, usage checkpoints, background jobs and storage.',
    ],
    'payment-details': [
      'Payment details',
      'Manage the receiving details customers see at checkout.',
    ],
    overview: ['Business overview', 'A clear view of your connections, orders and next steps.'],
    payments: ['Payments & orders', 'Keep payments moving and customers connected.'],
    packages: [
      'Your package catalog',
      'Shape your offers. Set the right price for every connection.',
    ],
  };
  return (
    <>
      <AdminPageHeader
        title={headings[view][0]}
        description={headings[view][1]}
        icon={pageIcons[view]}
      >
        {!['monitoring', 'customers'].includes(view) && (
          <Button
            disabled={resource.loading || catalog.loading}
            onClick={() => {
              resource.refresh();
              catalog.refresh();
            }}
          >
            <RefreshCw size={14} />
            Refresh
          </Button>
        )}
        {view === 'overview' && (
          <Link to="/admin?view=packages" className="link-button">
            Manage packages
            <ArrowUpRight size={14} />
          </Link>
        )}{' '}
      </AdminPageHeader>
      {blocked > 0 && (
        <Link to="/admin?view=payments" className="admin-attention">
          <AlertTriangle size={18} />
          <span>
            <strong>
              {blocked} activation{blocked === 1 ? '' : 's'} need attention
            </strong>
            Review the payment queue and retry after checking the server.
          </span>
          <ArrowUpRight size={17} />
        </Link>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {view === 'overview' && (
        <>
          <AdminOverview
            orders={resource.data?.recentOrders || []}
            packages={[]}
            summary={resource.data?.summary}
            activityDays={resource.data?.days}
            loading={(resource.loading && !resource.data) || (catalog.loading && !catalog.data)}
            error={resource.error || catalog.error}
          />
          {(resource.error || catalog.error) && (
            <div className="admin-error" role="alert">
              {resource.error?.message || catalog.error?.message} Use Refresh to try again.
            </div>
          )}
          <AdminOrders
            resource={resource}
            busyId={busyId}
            onReview={review}
            onDeleteReceipt={deleteReceipt}
            reviewError={error}
            preview
          />
        </>
      )}
      {view === 'payments' && (
        <AdminOrders
          resource={resource}
          query={orderQuery}
          onQuery={setOrderQuery}
          busyId={busyId}
          onReview={review}
          onDeleteReceipt={deleteReceipt}
          reviewError={error}
        />
      )}
      {view === 'customers' && <AdminCustomers />}
      {view === 'monitoring' && <AdminMonitoring />}
      {view === 'payment-details' && <AdminPaymentSettings />}
      {view === 'packages' && <AdminPackages resource={catalog} />}
    </>
  );
}
