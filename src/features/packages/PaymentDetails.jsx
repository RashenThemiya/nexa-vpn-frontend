import { formatMoney } from '../../lib/format.js';
import { Copy } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { useToast } from '../../hooks/useToast.js';
import '../../styles/payment-details.css';
export function PaymentDetails({ method, details, amount }) {
  const toast = useToast(),
    bank = method === 'BANK_TRANSFER';
  if (!details) return null;
  const fields = bank
    ? [
        ['Bank', details.bankName],
        ['Account holder', details.accountName],
        ['Account number', details.accountNumber, true],
        ['Branch', details.branch],
      ]
    : [
        ['Network', details.network],
        ['Reload number', details.phoneNumber, true],
        ['Recipient', details.recipientName],
      ];
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      toast('Payment detail copied.');
    } catch {
      toast('Unable to copy. Select and copy the number shown.');
    }
  }
  return (
    <section className="checkout-payment-details" aria-label="Payment instructions">
      <h4>{bank ? 'Bank transfer details' : 'Mobile reload details'}</h4>
      {Number.isFinite(amount) && (
        <p className="mb-4 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">Amount to pay</span>
          <strong className="text-violet-200">{formatMoney(amount)}</strong>
        </p>
      )}
      <dl>
        {fields
          .filter(([, value]) => value)
          .map(([label, value, canCopy]) => (
            <div key={label}>
              <div>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
              {canCopy && (
                <Button onClick={() => copy(value)} aria-label={'Copy ' + label.toLowerCase()}>
                  <Copy size={13} />
                  Copy
                </Button>
              )}
            </div>
          ))}
      </dl>
      {details.instructions && <p className="payment-instructions">{details.instructions}</p>}
      <p className="mt-3 text-xs text-muted">
        Pay the exact order total and upload your receipt. Approval is manual.
      </p>
    </section>
  );
}
