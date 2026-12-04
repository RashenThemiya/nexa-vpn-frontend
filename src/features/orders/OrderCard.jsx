import { OrderConfig } from './OrderConfig.jsx';
import {
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  CreditCard,
  Database,
  FileText,
  ArrowUpRight,
  Package,
  Server,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatDate, formatMoney, paymentLabel } from '../../lib/format.js';
function orderState(order) {
  if (order.status === 'REJECTED') return { label: 'Rejected', tone: 'rejected', Icon: X };
  if (order.provisioningState === 'BLOCKED')
    return { label: 'Activation delayed', tone: 'delayed', Icon: ShieldAlert };
  if (['QUEUED', 'RUNNING', 'RETRY'].includes(order.provisioningState))
    return { label: 'Activating', tone: 'activating', Icon: Clock3 };
  if (order.status === 'APPROVED')
    return {
      label: order.provisioningState === 'COMPLETE' ? 'Activated' : 'Approved',
      tone: 'approved',
      Icon: CircleCheck,
    };
  return { label: 'Awaiting review', tone: 'pending', Icon: Clock3 };
}
export function OrderCard({ order, children, showCustomer = false }) {
  const { label, tone, Icon } = orderState(order);
  const approved = order.status === 'APPROVED' || Boolean(order.provisioningState);
  const issued = order.status === 'APPROVED' && order.provisioningState === 'COMPLETE';
  const rejected = order.status === 'REJECTED';
  const steps = [
    { label: 'Order placed', done: true },
    { label: 'Payment approved', done: approved },
    { label: 'Plan issued', done: issued },
  ];
  return (
    <article className={`order-entry order-entry--${tone}`}>
      <header className="order-entry-header">
        <span className="order-entry-icon">
          <Package size={22} aria-hidden="true" />
        </span>
        <div className="order-entry-title">
          <div>
            <h2>{order.name}</h2>
            <span className={`order-entry-status ${tone}`}>
              <Icon size={12} aria-hidden="true" />
              {label}
            </span>
            {order.renewalSubscriptionId && <span className="order-renewal">Renewal</span>}
          </div>
          <p>
            Order{' '}
            <span title={order.id}>
              {order.id.length > 22 ? order.id.slice(0, 19) + '...' : order.id}
            </span>
          </p>
        </div>
        <div className="order-entry-total">
          <small>ORDER TOTAL</small>
          <strong>{formatMoney(order.priceLkr)}</strong>
        </div>
      </header>
      <div className="order-entry-meta">
        <span>
          <Database size={13} aria-hidden="true" />
          {order.dataGb} GB
        </span>
        <span>
          <Clock3 size={13} aria-hidden="true" />
          {order.days} days
        </span>
        <span>
          <CreditCard size={13} aria-hidden="true" />
          {paymentLabel(order.method)}
        </span>
        <span>
          <FileText size={13} aria-hidden="true" />
          {formatDate(order.createdAt)}
        </span>
        {order.server && (
          <span>
            <Server size={13} aria-hidden="true" />
            {order.server}
          </span>
        )}
      </div>
      {showCustomer && (
        <p className="order-entry-customer">
          {order.customerName} / {order.customerEmail}
        </p>
      )}
      {!rejected && (
        <ol className="order-progress" aria-label="Order progress">
          {steps.map((step, index) => (
            <li
              key={step.label}
              className={step.done ? 'is-done' : index === 1 || approved ? 'is-current' : ''}
            >
              <span aria-hidden="true">{step.done ? <Check size={12} /> : index + 1}</span>
              <p>{step.label}</p>
            </li>
          ))}
        </ol>
      )}
      {tone === 'delayed' && (
        <p className="order-entry-notice">
          <ShieldAlert size={16} aria-hidden="true" />
          Your payment is approved. We are checking the activation; no additional payment is needed.
        </p>
      )}
      {rejected && (
        <p className="order-entry-notice">
          This order was not approved. Contact support if you need help.
        </p>
      )}
      <footer className="order-entry-footer">
        <div>
          {order.receiptName ? (
            <a
              href={'/api/orders/' + encodeURIComponent(order.id) + '/receipt'}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText size={14} aria-hidden="true" />
              View receipt
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          ) : (
            <span className="order-receipt-unavailable">
              {order.receiptDeletedAt ? 'Receipt removed after approval' : 'No receipt available'}
            </span>
          )}
        </div>
        {order.status === 'APPROVED' ? (
          <div className="flex flex-wrap items-center gap-3">
            {order.subscriptionId &&
              (!order.provisioningState || order.provisioningState === 'COMPLETE') && (
                <OrderConfig subscriptionId={order.subscriptionId} />
              )}
            <Link className="order-view-subscription" to="/">
              View subscription
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <Link to="/support">
            Contact support
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        )}
      </footer>
      <details className="order-entry-details">
        <summary>
          Payment &amp; order details
          <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <dl>
          {[
            ['Order ID', order.id],
            ['Payment reference', order.reference || 'Not provided'],
            ['Payment method', paymentLabel(order.method)],
            ['Placed on', formatDate(order.createdAt)],
          ].map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </details>
      {children}
    </article>
  );
}
