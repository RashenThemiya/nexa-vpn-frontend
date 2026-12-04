import { OrderConnectionManager } from './OrderConnectionManager.jsx';
import { useState } from 'react';
import { CreditCard, Check, X, RotateCw, ShieldCheck, Trash2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatDate, formatMoney, paymentLabel } from '../../lib/format.js';
import { ReceiptPreview } from './ReceiptPreview.jsx';
export function PaymentReviewDialog({ order, onClose, onReview, onDeleteReceipt, busyId, error }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [connectionId, setConnectionId] = useState('');
  const working = ['QUEUED', 'RUNNING', 'RETRY'].includes(order.provisioningState);
  return (
    <Modal
      title="Review payment"
      description="Compare the customer's receipt with the order before making a decision."
      className="payment-review-dialog"
      onClose={onClose}
      busy={Boolean(busyId)}
    >
      <div className="payment-review-body">
        <ReceiptPreview
          key={order.id + ':' + (order.receiptDeletedAt || 'available')}
          order={order}
        />
        <aside className="payment-review-summary">
          <div className="payment-review-amount">
            <span>
              <CreditCard size={16} />
              ORDER TOTAL
            </span>
            <strong>{formatMoney(order.priceLkr)}</strong>
            <p>{paymentLabel(order.method)}</p>
          </div>
          <section className="payment-review-package">
            <h3>{order.name}</h3>
            <p>
              {order.dataGb} GB <span>·</span> {order.days} days{' '}
              {order.renewalSubscriptionId ? '· Renewal' : ''}
            </p>
          </section>
          <dl>
            {[
              ['Customer', order.customerName || 'Customer'],
              ['Email address', order.customerEmail || '—'],
              ['Payment reference', order.reference],
              ['Order placed', formatDate(order.createdAt)],
              ['Order ID', order.id],
              [
                'Status',
                order.status === 'APPROVED'
                  ? 'Approved'
                  : order.status === 'REJECTED'
                    ? 'Rejected'
                    : order.provisioningState === 'BLOCKED'
                      ? 'Activation needs attention'
                      : working
                        ? 'Activation in progress'
                        : 'Awaiting payment review',
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <details className="payment-review-connection" open={order.status === 'PENDING'}>
            <summary>
              {order.status === 'PENDING' ? 'Activation server' : 'Manage server connection'}
            </summary>
            <OrderConnectionManager
              order={order}
              busy={Boolean(busyId)}
              connectionId={connectionId}
              onSelect={setConnectionId}
            />
          </details>
          <p className="payment-review-note">
            <ShieldCheck size={16} />
            <span>
              A receipt alone does not confirm payment. Check your bank or reload records before
              approval.
            </span>
          </p>
          {order.status === 'APPROVED' && order.receiptName && onDeleteReceipt && (
            <section className="receipt-removal-panel" aria-label="Receipt storage cleanup">
              {confirmDelete ? (
                <>
                  <div>
                    <strong>Delete this receipt permanently?</strong>
                    <p>
                      This removes the stored image/PDF and cannot be undone in the portal. The
                      order, payment history and VPN subscription will stay.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={Boolean(busyId)} onClick={() => setConfirmDelete(false)}>
                      Cancel removal
                    </Button>
                    <Button
                      variant="danger"
                      busy={busyId === order.id}
                      disabled={Boolean(busyId)}
                      onClick={async () => {
                        if (await onDeleteReceipt(order.id)) setConfirmDelete(false);
                      }}
                    >
                      <Trash2 size={14} />
                      Delete permanently
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <strong>Receipt storage</strong>
                    <p>Payment is approved. Remove the receipt file to free database space.</p>
                  </div>
                  <Button
                    variant="danger"
                    disabled={Boolean(busyId)}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={14} />
                    Remove receipt
                  </Button>
                </>
              )}
            </section>
          )}
        </aside>
      </div>
      <footer className="payment-review-footer">
        <div>
          {error ? (
            <p role="alert" className="payment-review-error">
              {error}
            </p>
          ) : (
            <p>
              {order.provisioningState === 'BLOCKED'
                ? 'Payment is approved. Check your server, then retry activation.'
                : working
                  ? order.method === 'WALLET'
                    ? 'Wallet payment was automatically approved. Your package is activating; no admin payment approval is needed.'
                    : 'Activation is running. You can check its status in the orders list.'
                  : order.status === 'PENDING'
                    ? 'Your decision updates this order and its activation status.'
                    : 'This payment has already been reviewed.'}
            </p>
          )}
        </div>
        <div>
          <Button disabled={Boolean(busyId)} onClick={onClose}>
            {order.status === 'PENDING' ? 'Close' : 'Done'}
          </Button>
          {order.status === 'PENDING' && !(order.method === 'WALLET' && working) && (
            <>
              <Button
                variant="danger"
                disabled={Boolean(busyId) || Boolean(order.provisioningState)}
                onClick={() => onReview(order.id, 'REJECT')}
              >
                <X size={14} />
                Reject
              </Button>
              <Button
                variant="primary"
                busy={busyId === order.id}
                disabled={Boolean(busyId) || working}
                onClick={() => onReview(order.id, 'APPROVE', connectionId || undefined)}
              >
                {order.provisioningState === 'BLOCKED' ? (
                  <RotateCw size={14} />
                ) : (
                  <Check size={14} />
                )}{' '}
                {order.provisioningState === 'BLOCKED' ? 'Retry activation' : 'Approve payment'}
              </Button>
            </>
          )}
        </div>
      </footer>
    </Modal>
  );
}
