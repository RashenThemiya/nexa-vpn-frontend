import { useUnsavedChanges } from '../../hooks/useUnsavedChanges.js';
import { useToast } from '../../hooks/useToast.js';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  Wallet,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Clock3,
  ReceiptText,
  ShieldCheck,
  Gift,
} from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ReceiptUpload } from '../../components/ui/ReceiptUpload.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { LoadingState, ErrorState } from '../../components/ui/States.jsx';
import { PaymentDetails } from '../packages/PaymentDetails.jsx';
import { formatWalletMoney as formatMoney, formatDate, paymentLabel } from '../../lib/format.js';
import './wallet.css';
function TopupForm({ onClose, onSaved }) {
  const details = useResource('/payment-details');
  const [amount, setAmount] = useState(''),
    [method, setMethod] = useState('BANK_TRANSFER'),
    [reference, setReference] = useState(''),
    [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const clearDraft = useUnsavedChanges(Boolean(amount || reference || file));
  const key = useRef(crypto.randomUUID()),
    locked = useRef(false);
  const methods = ['BANK_TRANSFER', 'MOBILE_RELOAD'].filter(
    (m) => details.data?.paymentDetails?.[m === 'BANK_TRANSFER' ? 'bankTransfer' : 'mobileReload'],
  );
  const selected = methods.includes(method) ? method : methods[0] || '';
  async function submit(e) {
    e.preventDefault();
    if (locked.current) return;
    if (!file || !selected) {
      setError('Choose a payment method and upload your receipt.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      Object.entries({
        amountLkr: amount,
        method: selected,
        reference,
        requestKey: key.current,
      }).forEach(([k, v]) => body.set(k, v));
      body.set('receipt', file);
      await api('/wallet/topups', { method: 'POST', body });
      clearDraft();
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function closeDraft() {
    if (
      (!amount && !reference && !file) ||
      window.confirm('Discard this top-up draft and receipt?')
    )
      onClose();
  }
  return (
    <Modal
      title="Top up wallet"
      className="wallet-topup-dialog"
      description="Your balance is credited only after an administrator verifies the receipt."
      onClose={closeDraft}
      busy={busy}
    >
      <form className="wallet-form" onSubmit={submit}>
        <fieldset disabled={busy} className="wallet-topup-grid">
          <div className="wallet-topup-fields">
            <label className="field">
              Amount (LKR)
              <input
                type="number"
                min="1"
                max="1000000"
                step="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            {details.loading ? (
              <LoadingState />
            ) : details.error ? (
              <ErrorState error={details.error} onRetry={details.refresh} />
            ) : !methods.length ? (
              <p>No top-up methods are available. Contact support.</p>
            ) : (
              <Select
                label="Payment method"
                value={selected}
                onChange={setMethod}
                options={methods.map((m) => ({ value: m, label: paymentLabel(m) }))}
              />
            )}
            <label className="field">
              Payment reference
              <input
                required
                maxLength={100}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            <ReceiptUpload file={file} onSelect={setFile} onError={setError} disabled={busy} />
          </div>
          <aside className="wallet-topup-instructions">
            {selected && (
              <PaymentDetails
                method={selected}
                amount={Number(amount) || 0}
                details={
                  details.data?.paymentDetails?.[
                    selected === 'BANK_TRANSFER' ? 'bankTransfer' : 'mobileReload'
                  ]
                }
              />
            )}
          </aside>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="wallet-dialog-actions">
          <Button type="button" disabled={busy} onClick={closeDraft}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            busy={busy}
            disabled={!file || !selected || details.loading}
          >
            Submit top-up receipt
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function WalletPage() {
  const [page, setPage] = useState(1),
    [topupPage, setTopupPage] = useState(1),
    [open, setOpen] = useState(false);
  const wallet = useResource('/wallet?page=' + page),
    topups = useResource('/wallet/topups?page=' + topupPage);
  usePollWhile(true, wallet.refresh, 30000);
  usePollWhile(
    Boolean(topups.data?.topups.some((t) => t.status === 'PENDING')),
    topups.refresh,
    5000,
  );
  const toast = useToast();
  const refresh = () => {
    wallet.refresh();
    topups.refresh();
  };
  return (
    <div className="wallet-page wallet-page--customer">
      <header className="wallet-hero">
        <div>
          <p className="account-eyebrow">YOUR WALLET</p>
          <h1>Wallet & payments</h1>
          <p>Top up, track credits and pay for packages.</p>
        </div>
        <Button onClick={refresh} disabled={wallet.loading || topups.loading}>
          <RefreshCw size={15} /> Refresh wallet
        </Button>
      </header>
      <section className="wallet-overview" aria-label="Wallet overview">
        <div className="wallet-balance">
          <div className="wallet-balance-icon">
            <Wallet size={23} />
          </div>
          <div className="wallet-balance-value">
            <span>Available balance</span>
            <strong>{wallet.data ? formatMoney(wallet.data.balanceLkr) : '...'}</strong>
            <p>Ready to use on your next package.</p>
          </div>
          <div className="wallet-balance-actions">
            <Button variant="primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Top up wallet
            </Button>
            <Link to="/packages">
              Browse packages <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
        <aside className="wallet-pending-card">
          <span className="wallet-section-icon">
            <Clock3 size={19} />
          </span>
          <h2>Top up with a receipt</h2>
          <p>Make your payment, upload the receipt and submit it for review.</p>
          <span className="wallet-review-note">
            <ShieldCheck size={14} /> Balance updates after approval
          </span>
        </aside>
      </section>
      <nav className="customer-wallet-links" aria-label="Wallet shortcuts">
        <Link to="/referrals">
          <Gift size={15} /> Refer &amp; earn
        </Link>
        <Link to="/orders">
          <ReceiptText size={15} /> My orders
        </Link>
      </nav>
      {wallet.error && <ErrorState error={wallet.error} onRetry={wallet.refresh} />}
      <section className="wallet-panel">
        <h2>
          <ReceiptText size={19} /> Top-up requests
        </h2>
        <p>Pending requests are not included in your available balance.</p>
        {topups.error ? (
          <ErrorState error={topups.error} onRetry={topups.refresh} />
        ) : topups.loading && !topups.data ? (
          <LoadingState />
        ) : (
          <>
            <div className="wallet-table">
              <table>
                <thead>
                  <tr>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {topups.data?.topups.map((t) => (
                    <tr key={t.id}>
                      <td>{formatMoney(t.amountLkr)}</td>
                      <td>{paymentLabel(t.method)}</td>
                      <td>
                        <span className={`wallet-status wallet-status--${t.status.toLowerCase()}`}>
                          {t.status.charAt(0) + t.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td>{formatDate(t.createdAt)}</td>
                      <td>
                        {t.receiptName ? (
                          <a
                            href={'/api/wallet/topups/' + t.id + '/receipt'}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View receipt
                          </a>
                        ) : (
                          <span>
                            {t.receiptDeletedAt ? 'Removed after approval' : 'No attachment'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!topups.data?.topups.length && (
              <div className="wallet-empty">
                <ReceiptText size={25} />
                <h3>No top-ups yet</h3>
                <p>Your submitted receipts and approval status will appear here.</p>
              </div>
            )}
            {topups.data && <Pagination {...topups.data.pagination} onChange={setTopupPage} />}
          </>
        )}
      </section>
      <section className="wallet-panel">
        <h2>
          <ArrowDownLeft size={19} /> Transactions
        </h2>
        <p>Credits and purchases recorded against your wallet.</p>
        {wallet.loading && !wallet.data && !wallet.error && <LoadingState />}
        <div className="wallet-transactions">
          {wallet.data?.transactions.map((t, i) => (
            <div key={t.id || i}>
              <span className={`wallet-transaction-icon ${t.amountMinor > 0 ? 'is-credit' : ''}`}>
                {t.amountMinor > 0 ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
              </span>
              <span className="wallet-transaction-description">
                {{
                  TOPUP: 'Wallet top-up',
                  PURCHASE: 'Package purchase',
                  REFERRAL: 'Referral reward',
                  REFERRAL_REWARD: 'Referral reward',
                  REFUND: 'Refund',
                }[t.type] || t.type.replaceAll('_', ' ').toLowerCase()}
                <small>{formatDate(t.createdAt)}</small>
              </span>
              <strong className={t.amountMinor > 0 ? 'is-credit' : ''}>
                {t.amountMinor > 0 ? '+' : ''}
                {formatMoney(t.amountMinor / 100)}
              </strong>
            </div>
          ))}
          {wallet.data && !wallet.data.transactions.length && (
            <div className="wallet-empty">
              <Wallet size={25} />
              <h3>No transactions yet</h3>
              <p>Your wallet credits and package payments will appear here.</p>
            </div>
          )}
        </div>
        {wallet.data && <Pagination {...wallet.data.pagination} onChange={setPage} />}
      </section>
      {open && (
        <TopupForm
          onClose={() => setOpen(false)}
          onSaved={() => {
            refresh();
            toast('Top-up receipt submitted. Your balance updates after approval.');
          }}
        />
      )}
    </div>
  );
}
