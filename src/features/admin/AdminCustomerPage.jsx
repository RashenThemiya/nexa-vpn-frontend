import { Wallet, Gift, UserCheck } from 'lucide-react';
import { formatWalletMoney } from '../../lib/format.js';
import { PaymentReviewDialog } from './PaymentReviewDialog.jsx';
import './payment-review.css';
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  FileText,
  Layers3,
  Mail,
  Pause,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { useToast } from '../../hooks/useToast.js';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { formatDate, formatMoney, paymentLabel } from '../../lib/format.js';
import { CustomerSubscriptionCard } from './CustomerSubscriptionCard.jsx';
import { accessLabels, isPending } from './customerAccess.js';
import './customers.css';
import './customerDetail.css';
const pageNumber = (value) => Math.min(100000, Math.max(1, Number.parseInt(value, 10) || 1));
function CustomerDetail({ id }) {
  const [params, setParams] = useSearchParams();
  const subPage = pageNumber(params.get('subscriptionPage')),
    orderPage = pageNumber(params.get('orderPage'));
  const status = Object.hasOwn(accessLabels, params.get('subscriptionStatus'))
    ? params.get('subscriptionStatus')
    : 'ALL';
  const tab = params.get('tab') === 'orders' ? 'orders' : 'subscriptions';
  const resource = useResource(
    '/admin/customers/' +
      encodeURIComponent(id) +
      '?' +
      new URLSearchParams({
        subscriptionPage: String(subPage),
        orderPage: String(orderPage),
        subscriptionStatus: status,
      }),
  );
  const servers = useResource('/admin/servers');
  const toast = useToast(),
    locked = useRef(false);
  const [change, setChange] = useState(null),
    [reason, setReason] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [reviewId, setReviewId] = useState(null),
    [paymentError, setPaymentError] = useState('');
  const [now] = useState(() => Date.now());
  const data = resource.data;
  const processing =
    data?.subscriptions?.some(
      (sub) => isPending(sub.control?.state) || isPending(sub.migration?.state),
    ) || data?.orders?.some((order) => isPending(order.provisioningState));
  const reviewOrder = data?.orders?.find((order) => order.id === reviewId);
  usePollWhile(true, resource.refresh, processing ? 3000 : 30000);
  function navigateQuery(key, value) {
    const next = new URLSearchParams(params);
    next.set(key, String(value));
    if (key === 'subscriptionStatus') next.set('subscriptionPage', '1');
    setParams(next, { replace: true });
  }
  async function apply(event) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await api(
        `/admin/customers/${encodeURIComponent(id)}/subscriptions/${encodeURIComponent(change.id)}/access`,
        { method: 'POST', body: { action: change.action, reason: reason.trim() } },
      );
      toast(
        result.state === 'COMPLETE'
          ? 'Subscription access updated.'
          : 'Access update queued. Waiting for the VPN server.',
      );
      setChange(null);
      setReason('');
      resource.refresh();
    } catch (cause) {
      setError(cause.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function openPayment(orderId) {
    if (busy || resource.loading) return;
    setReviewId(orderId);
    setPaymentError('');
  }
  async function managePayment(orderId, decision, connectionId) {
    if (locked.current || !data?.orders?.some((order) => order.id === orderId)) return false;
    locked.current = true;
    setBusy(true);
    setPaymentError('');
    try {
      const path = '/admin/orders/' + encodeURIComponent(orderId);
      const result = await api(
        decision ? path : path + '/receipt',
        decision
          ? { method: 'PATCH', body: { decision, ...(connectionId ? { connectionId } : {}) } }
          : { method: 'DELETE' },
      );
      toast(
        !decision
          ? 'Receipt removed. Order history and subscription were kept.'
          : decision === 'REJECT'
            ? 'Order rejected.'
            : result.order.provisioningState
              ? 'Payment approved. Activation is queued.'
              : 'Payment approved.',
      );
      setReviewId(null);
      resource.refresh();
      return true;
    } catch (cause) {
      setPaymentError(cause.message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function confirm(sub) {
    setChange(sub);
    setReason('');
    setError('');
  }
  return (
    <div className="customer-detail-page">
      <Link to="/admin?view=customers" className="customer-detail-back">
        <ArrowLeft size={15} aria-hidden="true" />
        All customers
      </Link>
      {resource.loading && !data ? (
        <LoadingState label="Loading customer details..." />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : (
        data && (
          <>
            <section className="customer-detail-hero">
              <div className="customer-detail-avatar" aria-hidden="true">
                {data.customer.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="admin-eyebrow">CUSTOMER WORKSPACE</p>
                <h1>{data.customer.name}</h1>
                <p>
                  <Mail size={13} aria-hidden="true" />
                  {data.customer.email}
                </p>
                <span>
                  <CalendarDays size={12} aria-hidden="true" />
                  Joined {formatDate(data.customer.createdAt)}
                </span>
              </div>
              <Button disabled={busy || resource.loading} onClick={resource.refresh}>
                <RefreshCw size={14} aria-hidden="true" />
                Refresh customer
              </Button>
            </section>
            <div className="customer-detail-stats">
              {[
                [Layers3, 'Subscriptions', data.totals.subscriptions],
                [ShieldCheck, 'Active', data.subscriptionCounts?.ACTIVE ?? 0],
                [Pause, 'Deactivated', data.subscriptionCounts?.SUSPENDED ?? 0],
                [ShoppingBag, 'Orders', data.totals.orders],
              ].map(([Icon, label, value]) => (
                <article key={label}>
                  <Icon size={18} aria-hidden="true" />
                  <div>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                </article>
              ))}
            </div>
            {data.finances && (
              <section
                className="customer-financial-summary"
                aria-label="Customer wallet and referrals"
              >
                {[
                  [
                    Wallet,
                    'Wallet balance',
                    formatWalletMoney(data.finances.walletBalanceLkr),
                    'Available for package purchases',
                  ],
                  [
                    Gift,
                    'Referral points earned',
                    data.finances.referralPoints.toLocaleString(),
                    'Automatically converted to wallet credit',
                  ],
                  [
                    Gift,
                    'Referral credit earned',
                    formatWalletMoney(data.finances.referralCreditLkr),
                    'Lifetime referral rewards',
                  ],
                  [
                    UserCheck,
                    'Qualified referrals',
                    data.finances.qualifiedReferrals,
                    data.finances.invitedUsers + ' invited users',
                  ],
                ].map(([Icon, label, value, note]) => (
                  <article key={label}>
                    <span className="customer-financial-icon">
                      <Icon size={18} />
                    </span>
                    <div>
                      <span>{label}</span>
                      <strong>{value}</strong>
                      <small>{note}</small>
                    </div>
                  </article>
                ))}
              </section>
            )}
            <div
              className="customer-detail-tabs"
              role="group"
              aria-label="Customer detail sections"
            >
              <button
                type="button"
                aria-pressed={tab === 'subscriptions'}
                onClick={() => navigateQuery('tab', 'subscriptions')}
              >
                <Layers3 size={15} aria-hidden="true" />
                Subscriptions<span>{data.totals.subscriptions}</span>
              </button>
              <button
                type="button"
                aria-pressed={tab === 'orders'}
                onClick={() => navigateQuery('tab', 'orders')}
              >
                <ShoppingBag size={15} aria-hidden="true" />
                Order history<span>{data.totals.orders}</span>
              </button>
              <code>{data.customer.id}</code>
            </div>
            {tab === 'subscriptions' ? (
              <section aria-labelledby="customer-packages-title">
                <div className="customer-detail-section-heading">
                  <div>
                    <h2 id="customer-packages-title">Packages &amp; access</h2>
                    <p>Active status and usage are based on the latest saved checkpoints.</p>
                  </div>
                  <Select
                    label="Filter customer subscriptions"
                    value={status}
                    onChange={(value) => navigateQuery('subscriptionStatus', value)}
                    className="customer-subscription-filter"
                    options={Object.entries(accessLabels).map(([value, label]) => ({
                      value,
                      label:
                        label +
                        ' (' +
                        (data.subscriptionCounts?.[value] ??
                          (value === 'ALL' ? data.totals.subscriptions : 0)) +
                        ')',
                    }))}
                  />
                </div>
                {!data.subscriptions.length ? (
                  <EmptyState
                    title="No subscriptions in this view"
                    description={
                      status === 'ALL'
                        ? 'This customer has no subscriptions yet. Check their order history for pending payments.'
                        : 'Choose another status to see this customer’s other packages.'
                    }
                  />
                ) : (
                  <div className="customer-detail-subscription-list">
                    {data.subscriptions.map((sub) => (
                      <CustomerSubscriptionCard
                        key={sub.id}
                        customerId={id}
                        subscription={sub}
                        now={now}
                        servers={servers.data?.servers}
                        busy={busy}
                        onAccess={confirm}
                        onChanged={resource.refresh}
                      />
                    ))}
                  </div>
                )}
                {data.pagination?.subscriptions && (
                  <Pagination
                    {...data.pagination.subscriptions}
                    onChange={(page) => navigateQuery('subscriptionPage', page)}
                  />
                )}
              </section>
            ) : (
              <section aria-labelledby="customer-orders-title">
                <div className="customer-detail-section-heading">
                  <div>
                    <h2 id="customer-orders-title">Purchase history</h2>
                    <p>All orders, including renewals and rejected payments.</p>
                  </div>
                  <Link to="/admin?view=payments">
                    Payments workspace
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                {data.totals.paymentTotals && (
                  <div className="customer-payment-summary" aria-label="Customer payment totals">
                    {[
                      ['APPROVED', 'Total paid', 'Approved orders only'],
                      ['PENDING', 'Pending payments', 'Awaiting approval or activation'],
                      ['REJECTED', 'Rejected payments', 'Excluded from total paid'],
                    ].map(([status, label, note]) => (
                      <section key={status} className={status === 'APPROVED' ? 'is-paid' : ''}>
                        <span>{label}</span>
                        <strong>{formatMoney(data.totals.paymentTotals[status].amountLkr)}</strong>
                        <small>
                          {data.totals.paymentTotals[status].count} orders / {note}
                        </small>
                      </section>
                    ))}
                  </div>
                )}
                {!data.orders.length ? (
                  <EmptyState
                    title="No orders yet"
                    description="This customer has not placed an order."
                  />
                ) : (
                  <div className="customer-detail-order-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Package / order</th>
                          <th>Payment</th>
                          <th>Status</th>
                          <th>Placed</th>
                          <th>Receipt</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.orders.map((order) => (
                          <tr key={order.id}>
                            <td>
                              <strong>{order.name}</strong>
                              <small>{order.id}</small>

                              {order.renewalSubscriptionId && <em>Renewal</em>}
                            </td>
                            <td>
                              <strong>{formatMoney(order.priceLkr)}</strong>
                              <small>
                                {paymentLabel(order.method)} / {order.reference || 'No reference'}
                              </small>
                            </td>
                            <td>
                              <span className={'customer-order-pill ' + order.status.toLowerCase()}>
                                {order.provisioningState === 'BLOCKED'
                                  ? 'Activation delayed'
                                  : isPending(order.provisioningState)
                                    ? 'Activating'
                                    : order.status}
                              </span>
                            </td>
                            <td>{formatDate(order.createdAt)}</td>
                            <td>
                              {order.receiptAvailable ? (
                                <button
                                  type="button"
                                  className="customer-detail-receipt-button"
                                  disabled={busy || resource.loading}
                                  onClick={() => openPayment(order.id)}
                                >
                                  <FileText size={14} aria-hidden="true" />
                                  View receipt
                                </button>
                              ) : (
                                <span className="customer-detail-note">Not available</span>
                              )}
                            </td>
                            <td>
                              <Button
                                disabled={busy || resource.loading}
                                className="customer-detail-review-button"
                                onClick={() => openPayment(order.id)}
                              >
                                {order.status === 'PENDING'
                                  ? order.provisioningState === 'BLOCKED'
                                    ? 'Review activation'
                                    : order.method === 'WALLET' && order.provisioningState
                                      ? 'View activation'
                                      : 'Review payment'
                                  : 'Manage order'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {data.pagination?.orders && (
                  <Pagination
                    {...data.pagination.orders}
                    onChange={(page) => navigateQuery('orderPage', page)}
                  />
                )}
              </section>
            )}
          </>
        )
      )}
      {reviewOrder && (
        <PaymentReviewDialog
          key={reviewOrder.id}
          order={{
            ...reviewOrder,
            customerName: data.customer.name,
            customerEmail: data.customer.email,
          }}
          onClose={() => {
            if (!busy) setReviewId(null);
          }}
          onReview={managePayment}
          onDeleteReceipt={(orderId) => managePayment(orderId)}
          busyId={busy ? reviewId : null}
          error={paymentError}
        />
      )}
      {change && (
        <Modal
          title={(change.action === 'SUSPEND' ? 'Deactivate' : 'Reactivate') + ' subscription'}
          description={change.name}
          onClose={() => {
            if (!busy) setChange(null);
          }}
          busy={busy}
        >
          <form onSubmit={apply} className="customer-access-confirm">
            <p>
              {change.action === 'SUSPEND'
                ? 'This disables only the selected subscription on the VPN server. Its quota, expiry and history are kept.'
                : 'This enables the existing client only if its expiry and remaining quota still allow access. No extra data or days are added.'}
            </p>
            <label className="field">
              Reason
              <textarea
                required
                minLength={3}
                maxLength={300}
                rows={3}
                value={reason}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="admin-error">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button disabled={busy} onClick={() => setChange(null)}>
                Cancel access change
              </Button>
              <Button
                type="submit"
                busy={busy}
                disabled={reason.trim().length < 3}
                variant={change.action === 'SUSPEND' ? 'danger' : 'primary'}
              >
                Confirm {change.action === 'SUSPEND' ? 'deactivation' : 'reactivation'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
export function AdminCustomerPage() {
  const { customerId } = useParams();
  return <CustomerDetail key={customerId} id={customerId} />;
}
