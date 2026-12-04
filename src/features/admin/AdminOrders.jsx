import { Pagination } from '../../components/ui/Pagination.jsx';
import { PaymentReviewDialog } from './PaymentReviewDialog.jsx';
import './payment-review.css';
import { Fragment, useState } from 'react';
import {
  Search,
  ChevronDown,
  Check,
  X,
  FileText,
  ArrowUpRight,
  CreditCard,
  RotateCw,
} from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { formatMoney, formatDate, paymentLabel } from '../../lib/format.js';
const working = ['QUEUED', 'RUNNING', 'RETRY'];
function statusFor(order) {
  if (order.method === 'WALLET' && working.includes(order.provisioningState))
    return ['Paid / activating', 'violet'];
  if (order.status === 'APPROVED') return ['Approved', 'green'];
  if (order.status === 'REJECTED') return ['Rejected', 'neutral'];
  if (order.provisioningState === 'BLOCKED') return ['Needs attention', 'amber'];
  if (working.includes(order.provisioningState)) return ['Activating', 'violet'];
  return ['Awaiting review', 'amber'];
}
export function AdminOrders({
  resource,
  busyId,
  onReview,
  onDeleteReceipt,
  preview = false,
  reviewError,
  query,
  onQuery,
}) {
  const [filter, setFilter] = useState(query?.status || 'PENDING'),
    [search, setSearch] = useState(query?.search || ''),
    [expanded, setExpanded] = useState(null),
    [reviewId, setReviewId] = useState(null);
  const [page, setPage] = useState(1);
  const orders = resource.data?.orders || [];
  const matches = orders.filter(
    (o) =>
      (filter === 'ALL' || o.status === filter) &&
      (preview ? o.status === 'PENDING' : true) &&
      `${o.customerName} ${o.customerEmail} ${o.name} ${o.id} ${o.reference}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const selectedOrder = orders.find((order) => order.id === reviewId);
  const pages = Math.max(1, Math.ceil(matches.length / 10));
  const currentPage = Math.min(page, pages);
  const rows =
    query && !preview
      ? orders
      : preview
        ? matches.slice(0, 5)
        : matches.slice((currentPage - 1) * 10, currentPage * 10);
  return (
    <section className="admin-panel admin-orders-panel">
      <div className="admin-panel-heading">
        <div>
          <h2>
            {preview ? 'Payment queue' : 'Customer orders'}
            <span className="admin-count">
              {resource.data?.counts?.PENDING ??
                orders.filter((o) => o.status === 'PENDING').length}{' '}
              pending
            </span>
          </h2>
          <p>
            {preview
              ? 'A little attention keeps your customers connected.'
              : 'Verify payments, review receipts and manage activations.'}
          </p>
        </div>
        {preview ? (
          <Link className="admin-text-link" to="/admin?view=payments">
            View all
            <ArrowUpRight size={14} />
          </Link>
        ) : (
          <CreditCard size={19} className="text-violet-300" />
        )}
      </div>
      {!preview && (
        <div className="admin-orders-toolbar">
          <div className="admin-filter-group" aria-label="Filter orders">
            {[
              ['PENDING', 'Pending'],
              ['APPROVED', 'Approved'],
              ['REJECTED', 'Rejected'],
              ['ALL', 'All orders'],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => {
                  setFilter(id);
                  setPage(1);
                  onQuery?.({ page: 1, status: id, search });
                }}
                className={filter === id ? 'is-active' : ''}
              >
                {label}
                <span>
                  {resource.data?.counts?.[id] ??
                    orders.filter((o) => id === 'ALL' || o.status === id).length}
                </span>
              </button>
            ))}
          </div>
          <label className="admin-search">
            <Search size={15} />
            <input
              aria-label="Search orders"
              placeholder="Search name, email, reference…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                onQuery?.({ page: 1, status: filter, search: e.target.value });
              }}
            />
          </label>
        </div>
      )}
      {resource.loading && !resource.data ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : !rows.length ? (
        <EmptyState
          title={
            search
              ? 'No matching orders'
              : filter === 'PENDING'
                ? 'You’re all caught up'
                : 'No orders here yet'
          }
          description={
            search
              ? 'Try another name, email or payment reference.'
              : 'Orders in this category will appear here.'
          }
        />
      ) : (
        <div
          className="admin-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Orders table; scroll horizontally on smaller screens"
        >
          <table className="admin-orders-table">
            <thead>
              <tr>
                <th>Customer / package</th>
                <th>Amount</th>
                <th>Receipt</th>
                <th>Status</th>
                <th>Placed</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((order) => {
                const [label, tone] = statusFor(order);
                return (
                  <Fragment key={order.id}>
                    <tr>
                      <td>
                        <div className="admin-table-customer">
                          <span className="admin-customer-avatar">
                            {(order.customerName || 'C')[0].toUpperCase()}
                          </span>
                          <div>
                            <strong>{order.customerName || 'Customer'}</strong>
                            <span>
                              {order.name} · {order.dataGb} GB{' '}
                              {order.renewalSubscriptionId && <em>Renewal</em>}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="whitespace-nowrap">{formatMoney(order.priceLkr)}</strong>
                        <span className="admin-cell-small">{paymentLabel(order.method)}</span>
                      </td>
                      <td>
                        {order.receiptName ? (
                          <button
                            type="button"
                            className="payment-receipt-link"
                            onClick={() => setReviewId(order.id)}
                          >
                            <FileText size={15} />
                            View receipt
                          </button>
                        ) : (
                          <span className="payment-no-receipt">
                            {order.receiptDeletedAt ? 'Removed after approval' : 'Not uploaded'}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`admin-status ${tone}`}>
                          <i />
                          {label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-muted">
                        {formatDate(order.createdAt)}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          {order.status === 'PENDING' &&
                            !(
                              order.method === 'WALLET' && working.includes(order.provisioningState)
                            ) && (
                              <>
                                <button
                                  className="admin-reject"
                                  aria-label={`Reject order for ${order.customerName || 'customer'}`}
                                  title="Reject payment"
                                  disabled={Boolean(busyId) || Boolean(order.provisioningState)}
                                  onClick={() => onReview(order.id, 'REJECT')}
                                >
                                  <X size={15} />
                                </button>
                                <Button
                                  className="!min-h-8 !px-3 !py-2"
                                  variant="primary"
                                  busy={busyId === order.id}
                                  disabled={
                                    Boolean(busyId) || working.includes(order.provisioningState)
                                  }
                                  onClick={() => onReview(order.id, 'APPROVE')}
                                >
                                  {order.provisioningState === 'BLOCKED' ? (
                                    <RotateCw size={13} />
                                  ) : (
                                    <Check size={13} />
                                  )}{' '}
                                  {order.provisioningState === 'BLOCKED' ? 'Retry' : 'Approve'}
                                </Button>
                              </>
                            )}
                          <button
                            className="payment-details-button"
                            title="Order details"
                            aria-label={`Details for ${order.customerName || 'customer'} ${order.id}`}
                            aria-expanded={expanded === order.id}
                            onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                          >
                            Details
                            <ChevronDown
                              size={16}
                              className={expanded === order.id ? 'rotate-180' : ''}
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expanded === order.id && (
                      <tr className="admin-detail-row">
                        <td colSpan={6}>
                          <div className="admin-order-details">
                            <div>
                              <small>Order ID</small>
                              <p className="font-mono">{order.id}</p>
                            </div>
                            <div>
                              <small>Customer email</small>
                              <p>{order.customerEmail || '—'}</p>
                            </div>
                            <div>
                              <small>Payment reference</small>
                              <p>{order.reference}</p>
                            </div>
                            <div>
                              <small>Duration</small>
                              <p>{order.days} days</p>
                            </div>
                            <div className="payment-expanded-receipt">
                              <FileText size={21} />
                              <div>
                                <strong>
                                  {order.receiptName ? 'Receipt attached' : 'No receipt uploaded'}
                                </strong>
                                <p>
                                  {order.receiptName ||
                                    'The customer did not attach a receipt to this order.'}
                                </p>
                              </div>
                              <Button onClick={() => setReviewId(order.id)}>
                                {order.receiptName ? 'Review receipt' : 'Review order'}
                              </Button>
                            </div>
                            {order.provisioningState === 'BLOCKED' && (
                              <p className="admin-detail-warning">
                                Payment is approved. Review the server configuration, then retry
                                activation. No new payment is needed.
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {selectedOrder && (
        <PaymentReviewDialog
          order={selectedOrder}
          onClose={() => setReviewId(null)}
          onReview={onReview}
          onDeleteReceipt={onDeleteReceipt}
          busyId={busyId}
          error={reviewError}
        />
      )}
      {!preview && (
        <div className="admin-table-footer">
          <span>
            Showing {rows.length} of {resource.data?.pagination?.total ?? orders.length} orders
          </span>
          <span>Amounts in LKR</span>
        </div>
      )}
      {!preview && (
        <Pagination
          page={resource.data?.pagination?.page ?? currentPage}
          pages={resource.data?.pagination?.pages ?? pages}
          total={resource.data?.pagination?.total ?? matches.length}
          onChange={(next) => {
            setPage(next);
            onQuery?.({ ...query, page: next });
          }}
        />
      )}
    </section>
  );
}
