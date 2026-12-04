import { useUnsavedChanges } from '../../hooks/useUnsavedChanges.js';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import { Link } from 'react-router';
import { useResource } from '../../hooks/useResource.js';
import { PaymentDetails } from './PaymentDetails.jsx';
import { ReceiptUpload } from '../../components/ui/ReceiptUpload.jsx';
import '../../styles/customer.css';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatMoney, formatWalletMoney, paymentLabel } from '../../lib/format.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../hooks/useToast.js';
export function CheckoutDialog({
  plan,
  onClose,
  mode = 'demo',
  renewalSubscriptionId,
  initialTierId,
}) {
  const [step, setStep] = useState(1),
    [tierId, setTierId] = useState(
      plan.tiers.some((t) => t.id === initialTierId) ? initialTierId : plan.tiers[0].id,
    ),
    [connectionId, setConnectionId] = useState(''),
    [selectedMethod, setMethod] = useState('BANK_TRANSFER'),
    [reference, setReference] = useState(''),
    [receipt, setReceipt] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const clearDraft = useUnsavedChanges(Boolean(receipt || reference || step > 1 || connectionId));
  const requestKey = useRef(crypto.randomUUID()),
    locked = useRef(false),
    navigate = useNavigate(),
    toast = useToast();
  const walletResource = useResource('/wallet');
  usePollWhile(true, walletResource.refresh, 30000);
  const chooseServer = mode === 'xui' && !renewalSubscriptionId;
  const serverResource = useResource(
    chooseServer ? `/packages/${encodeURIComponent(plan.id)}/servers` : null,
  );
  const selectedConnectionId =
    connectionId || serverResource.data?.servers?.find((row) => row.available)?.id || '';
  const chosenServer = serverResource.data?.servers?.find((row) => row.id === selectedConnectionId);
  const serverReady =
    !chooseServer || (!serverResource.loading && !serverResource.error && chosenServer?.available);
  const paymentResource = useResource(mode === 'xui' ? '/payment-details' : null);
  const paymentDetails = paymentResource.data?.paymentDetails;
  const manualMethods =
    mode === 'xui'
      ? ['BANK_TRANSFER', 'MOBILE_RELOAD'].filter(
          (value) => paymentDetails?.[value === 'BANK_TRANSFER' ? 'bankTransfer' : 'mobileReload'],
        )
      : ['BANK_TRANSFER', 'MOBILE_RELOAD'];
  const availableMethods = [
    ...manualMethods,
    ...(Number.isFinite(walletResource.data?.balanceLkr) ? ['WALLET'] : []),
  ];
  const method = availableMethods.includes(selectedMethod)
    ? selectedMethod
    : availableMethods[0] || '';
  const tier = plan.tiers.find((item) => item.id === tierId);
  function change(setter, value) {
    setter(value);
    requestKey.current = crypto.randomUUID();
    setError('');
  }
  async function next(event) {
    event.preventDefault();
    if (locked.current) return;
    if (!serverReady) {
      setError('Choose an available server before continuing.');
      return;
    }
    if (
      step >= 2 &&
      method !== 'WALLET' &&
      mode === 'xui' &&
      (!method || paymentResource.loading || paymentResource.error)
    ) {
      setError('Choose an available payment method before continuing.');
      return;
    }
    if (
      step >= 2 &&
      method === 'WALLET' &&
      (walletResource.loading ||
        walletResource.error ||
        !walletResource.data ||
        walletResource.data.balanceLkr < tier.priceLkr)
    ) {
      setError('Your wallet balance is not enough. Top up your wallet first.');
      return;
    }
    if (step >= 2 && method !== 'WALLET' && !receipt) {
      setError('Upload a payment receipt before continuing.');
      return;
    }
    if (step < 3) {
      setError('');
      setStep((value) => value + 1);
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    const form = new FormData();
    Object.entries({
      planId: plan.id,
      tierId,
      method,
      reference: method === 'WALLET' ? 'Wallet payment' : reference.trim(),
      requestKey: requestKey.current,
    }).forEach(([key, value]) => form.set(key, value));
    if (chooseServer) form.set('connectionId', selectedConnectionId);
    if (renewalSubscriptionId) form.set('renewalSubscriptionId', renewalSubscriptionId);
    if (receipt && method !== 'WALLET') form.set('receipt', receipt);
    try {
      await api('/orders', { method: 'POST', body: form });
      clearDraft();
      onClose();
      navigate('/orders');
      toast(
        method === 'WALLET'
          ? 'Wallet payment received. Your package activation is being processed.'
          : 'Order saved. Your payment is awaiting review.',
      );
    } catch (reason) {
      setError(reason.message);
      if (chooseServer) serverResource.refresh();
      walletResource.refresh();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={['', 'Select data allowance', 'Choose how to pay', 'Review your order'][step]}
      onClose={onClose}
      className="customer-checkout"
      busy={busy}
    >
      <ol className="customer-checkout-steps mb-5 flex gap-5 text-[11px] text-muted">
        {['Plan', 'Payment', 'Confirm'].map((label, index) => (
          <li
            key={label}
            className={`flex items-center gap-2 ${step === index + 1 ? 'text-violet-200' : ''}`}
          >
            <span className="grid size-5 place-items-center rounded-full border border-line">
              {step > index + 1 ? <Check size={12} /> : index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <div className="customer-checkout-plan mb-6 rounded-xl border border-violet-300/20 bg-gradient-to-r from-violet-500/20 to-cyan-400/10 p-5">
        <p className="eyebrow">{chosenServer?.name || plan.server}</p>
        <h3 className="mt-2 text-xl font-semibold">
          {plan.name}
          {step > 1 && ` · ${tier.dataGb} GB`}
        </h3>
        <p className="mt-2 text-xs text-slate-400">{tier.days} days · 1 personal subscription</p>
      </div>
      {renewalSubscriptionId && (
        <p className="notice mb-5">
          Renewal keeps your existing config, adds {tier.dataGb} GB to your allowance, and extends
          validity by {tier.days} days from the later of approval or current expiry. Usage counters
          stay unchanged. Payment approval is required.
        </p>
      )}
      <form onSubmit={next} className="customer-checkout-form">
        <fieldset disabled={busy} className="space-y-3">
          {step === 1 && chooseServer && (
            <fieldset className="customer-checkout-servers space-y-3">
              <legend className="text-sm font-semibold">Choose your server</legend>
              <p className="text-xs text-muted">
                Select a server, then choose your data allowance below.
              </p>
              {serverResource.loading && (
                <p role="status" className="notice">
                  Loading available servers...
                </p>
              )}
              {serverResource.error && (
                <p role="alert" className="notice">
                  Unable to load servers. Please retry.
                </p>
              )}
              {!serverResource.loading &&
                !serverResource.error &&
                !serverResource.data?.servers?.some((row) => row.available) && (
                  <p className="notice">No servers are accepting purchases for this package.</p>
                )}
              {serverResource.data?.servers?.map((row) => (
                <label
                  key={row.id}
                  className={`flex items-center gap-3 rounded-xl border p-4 ${selectedConnectionId === row.id ? 'border-violet-400/70 bg-violet-400/5' : 'border-line'} ${row.available ? 'cursor-pointer' : 'opacity-50'}`}
                >
                  <input
                    type="radio"
                    name="server"
                    checked={selectedConnectionId === row.id}
                    disabled={!row.available}
                    onChange={() => change(setConnectionId, row.id)}
                    className="accent-violet-400"
                  />
                  <span className="text-sm font-semibold">
                    {row.name}
                    <small className="mt-1 block text-xs font-normal text-muted">
                      {row.available
                        ? selectedConnectionId === row.id
                          ? 'Selected server'
                          : 'Available'
                        : row.reason}
                    </small>
                  </span>
                </label>
              ))}
              <Button onClick={serverResource.refresh} disabled={serverResource.loading}>
                Refresh servers
              </Button>
            </fieldset>
          )}
          {step === 1 && <h4 className="pt-2 text-sm font-semibold">Choose data allowance</h4>}
          {step === 1 &&
            plan.tiers.map((item) => (
              <label
                key={item.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${tierId === item.id ? 'border-violet-400/70 bg-violet-400/5' : 'border-line'}`}
              >
                <input
                  type="radio"
                  name="tier"
                  value={item.id}
                  checked={tierId === item.id}
                  onChange={() => change(setTierId, item.id)}
                  className="accent-violet-400"
                />
                <span className="text-sm font-semibold">
                  {item.dataGb.toLocaleString()} GB
                  <small className="mt-1 block text-[11px] font-normal text-muted">
                    {item.days} days
                  </small>
                </span>
                <strong className="ml-auto text-sm">{formatMoney(item.priceLkr)}</strong>
              </label>
            ))}
          {step === 2 && (
            <>
              <div>
                {mode !== 'xui' && (
                  <p className="notice">
                    Demo checkout: do not send money. This order is for testing only.
                  </p>
                )}
                {mode === 'xui' && paymentResource.loading && (
                  <p role="status" className="notice">
                    Loading payment methods...
                  </p>
                )}
                {mode === 'xui' && paymentResource.error && (
                  <div role="alert" className="notice">
                    Unable to load payment details.{' '}
                    <Button onClick={paymentResource.refresh}>Retry payment details</Button>
                  </div>
                )}
                {mode === 'xui' &&
                  !paymentResource.loading &&
                  !paymentResource.error &&
                  !availableMethods.length && (
                    <p className="notice">
                      No payment methods are currently available. Please contact support before
                      paying.
                    </p>
                  )}
              </div>
              {walletResource.error && (
                <div role="alert" className="notice">
                  Unable to load wallet balance.{' '}
                  <Button onClick={walletResource.refresh}>Retry wallet balance</Button>
                </div>
              )}
              {walletResource.loading && !walletResource.data && (
                <p role="status" className="notice">
                  Loading wallet balance...
                </p>
              )}
              {walletResource.data && walletResource.data.balanceLkr < tier.priceLkr && (
                <p className="notice">
                  Need more wallet credit?{' '}
                  <Link to="/wallet" className="underline">
                    Top up wallet
                  </Link>
                </p>
              )}
              {availableMethods.map((value) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${method === value ? 'border-violet-400/70 bg-violet-400/5' : 'border-line'}`}
                >
                  <input
                    name="method"
                    type="radio"
                    checked={method === value}
                    onChange={() => change(setMethod, value)}
                    className="accent-violet-400"
                    disabled={value === 'WALLET' && walletResource.data.balanceLkr < tier.priceLkr}
                  />
                  <span>
                    <strong className="text-sm">{paymentLabel(value)}</strong>
                    <small className="mt-1 block text-xs text-muted">
                      {value === 'WALLET'
                        ? 'Available: ' + formatWalletMoney(walletResource.data.balanceLkr)
                        : 'Reviewed by an administrator.'}
                    </small>
                  </span>
                </label>
              ))}
              {mode === 'xui' && method !== 'WALLET' && (
                <PaymentDetails
                  method={method}
                  amount={tier.priceLkr}
                  details={
                    paymentDetails?.[method === 'BANK_TRANSFER' ? 'bankTransfer' : 'mobileReload']
                  }
                />
              )}
              {method === 'WALLET' ? (
                <p className="notice">
                  {formatMoney(tier.priceLkr)} will be deducted from your wallet when you submit
                  this order. No receipt is required.
                </p>
              ) : (
                <>
                  <label className="field pt-3">
                    Payment reference
                    <input
                      autoFocus
                      required
                      maxLength={100}
                      value={reference}
                      onChange={(event) => change(setReference, event.target.value)}
                      placeholder={
                        mode === 'xui'
                          ? 'Enter the transfer or reload reference'
                          : 'For testing, use TEST-001'
                      }
                    />
                  </label>
                  <ReceiptUpload
                    file={receipt}
                    disabled={busy}
                    onSelect={(file) => change(setReceipt, file)}
                    onError={setError}
                  />
                </>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <dl className="space-y-4 text-sm">
                {[
                  ['Data allowance', `${tier.dataGb} GB`],
                  ...(chooseServer ? [['Server', chosenServer?.name]] : []),
                  ['Validity', `${tier.days} days`],
                  ['Payment method', paymentLabel(method)],
                  ['Payment reference', method === 'WALLET' ? 'Wallet payment' : reference],
                  [
                    'Payment receipt',
                    method === 'WALLET'
                      ? 'Not needed for wallet payment'
                      : receipt?.name || 'Required',
                  ],
                  ['Total', formatMoney(tier.priceLkr)],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-muted">{label}</dt>
                    <dd className="max-w-[60%] break-words text-right">{value}</dd>
                  </div>
                ))}
              </dl>
              {mode !== 'xui' && (
                <p className="notice">This is a demo order. No live VPN config is issued.</p>
              )}
            </>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="mt-4 text-xs text-rose-300">
            {error}
          </p>
        )}
        <div className="customer-checkout-footer mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
          {step > 1 ? (
            <Button
              disabled={busy}
              onClick={() => {
                setError('');
                setStep((value) => value - 1);
              }}
            >
              <ArrowLeft size={14} />
              Back
            </Button>
          ) : (
            <span className="text-[10px] text-muted" role="status">
              {chooseServer && !serverReady
                ? 'Select a server above to continue.'
                : 'Payment reviewed manually.'}
            </span>
          )}
          <Button
            type="submit"
            variant="primary"
            busy={busy}
            disabled={
              !serverReady ||
              (step >= 2 &&
                ((method === 'WALLET' && walletResource.data?.balanceLkr < tier.priceLkr) ||
                  (method !== 'WALLET' &&
                    mode === 'xui' &&
                    (!method || paymentResource.loading || Boolean(paymentResource.error)))))
            }
          >
            {step === 1
              ? 'Continue to payment'
              : step === 2
                ? 'Review order'
                : mode === 'xui'
                  ? 'Submit order'
                  : 'Place demo order'}
            <ArrowRight size={14} />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
