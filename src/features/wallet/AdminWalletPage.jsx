import { ReceiptPreview } from '../admin/ReceiptPreview.jsx';
import '../admin/payment-review.css';
import { useRef, useState } from 'react';
import { Wallet, RefreshCw } from 'lucide-react';
import { AdminPageHeader } from '../admin/AdminPageHeader.jsx';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { formatWalletMoney as formatMoney, formatDate, paymentLabel } from '../../lib/format.js';
import './wallet.css';
export function AdminWalletPage() {
  const [page, setPage] = useState(1),
    [status, setStatus] = useState('PENDING'),
    [selected, setSelected] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const locked = useRef(false),
    resource = useResource('/admin/wallet/topups?page=' + page + '&status=' + status);
  async function review(decision) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api('/admin/wallet/topups/' + selected.id, { method: 'PATCH', body: { decision } });
      setSelected(null);
      resource.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  async function removeReceipt() {
    if (
      locked.current ||
      !window.confirm(
        'Permanently delete this approved receipt? Wallet balance and transaction history will be preserved.',
      )
    )
      return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await api('/admin/wallet/topups/' + selected.id + '/receipt', { method: 'DELETE' });
      setSelected(null);
      resource.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <AdminPageHeader
        title="Wallet top-ups"
        description="Verify receipts before crediting customer balances."
        icon={Wallet}
      >
        <Button onClick={resource.refresh} disabled={resource.loading}>
          <RefreshCw size={14} />
          Refresh
        </Button>
      </AdminPageHeader>
      <section className="wallet-panel">
        <Select
          label="Top-up status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((value) => ({
            value,
            label: value,
          }))}
        />
        {resource.error ? (
          <ErrorState error={resource.error} onRetry={resource.refresh} />
        ) : resource.loading && !resource.data ? (
          <LoadingState />
        ) : (
          <>
            <div className="wallet-table">
              <table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data?.topups.map((t) => (
                    <tr key={t.id}>
                      <td>
                        {t.customerName}
                        <small>{t.customerEmail}</small>
                      </td>
                      <td>{formatMoney(t.amountLkr)}</td>
                      <td>{t.status}</td>
                      <td>{formatDate(t.createdAt)}</td>
                      <td>
                        <Button
                          onClick={() => {
                            setSelected(t);
                            setError('');
                          }}
                        >
                          Review top-up
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!resource.data?.topups.length && <p>No matching top-ups.</p>}
            {resource.data && <Pagination {...resource.data.pagination} onChange={setPage} />}
          </>
        )}
      </section>
      {selected && (
        <Modal title="Review wallet top-up" onClose={() => setSelected(null)} busy={busy}>
          <div className="wallet-form">
            <ReceiptPreview order={selected} source="wallet" />
            <h3>
              {selected.customerName} / {formatMoney(selected.amountLkr)}
            </h3>
            <p>
              {paymentLabel(selected.method)} / Reference: {selected.reference}
            </p>
            {selected.receiptName && (
              <a
                className="link-button"
                href={'/api/admin/wallet/topups/' + selected.id + '/receipt'}
                target="_blank"
                rel="noreferrer"
              >
                Open original receipt
              </a>
            )}
            {selected.status === 'APPROVED' && selected.receiptName && (
              <Button variant="danger" busy={busy} onClick={removeReceipt}>
                Delete approved receipt
              </Button>
            )}
            <p>
              Check the payment in your receiving account before approval. Approval adds this amount
              to the wallet exactly once.
            </p>
            {error && <p role="alert">{error}</p>}
            {selected.status === 'PENDING' && (
              <div className="flex gap-3">
                <Button variant="danger" disabled={busy} onClick={() => review('REJECT')}>
                  Reject top-up
                </Button>
                <Button variant="primary" busy={busy} onClick={() => review('APPROVE')}>
                  Approve & credit wallet
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
