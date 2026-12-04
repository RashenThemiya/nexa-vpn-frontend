import { useRef, useState } from 'react';
import {
  Landmark,
  Smartphone,
  Save,
  ShieldCheck,
  Eye,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { useToast } from '../../hooks/useToast.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { LoadingState, ErrorState } from '../../components/ui/States.jsx';
import './payment-settings.css';
const fields = {
  bankTransfer: [
    ['bankName', 'Bank name', 100],
    ['accountName', 'Account holder name', 120],
    ['accountNumber', 'Account number', 40],
    ['branch', 'Branch (optional)', 100],
  ],
  mobileReload: [
    ['network', 'Mobile network', 60],
    ['phoneNumber', 'Reload number', 25],
    ['recipientName', 'Recipient name (optional)', 120],
  ],
};
function PaymentSettingsForm({ initial, onSaved }) {
  const [value, setValue] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const toast = useToast();
  const locked = useRef(false);
  const dirty = JSON.stringify(initial) !== JSON.stringify(value);
  function change(section, key, next) {
    setValue((old) => ({ ...old, [section]: { ...old[section], [key]: next } }));
    setError('');
  }
  async function save(event) {
    event.preventDefault();
    if (locked.current || !dirty) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await api('/admin/payment-details', { method: 'PUT', body: value });
      setValue(result.paymentDetails);
      onSaved();
      toast('Payment details saved. Customers will see enabled methods at checkout.');
    } catch (reason) {
      setError(reason.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="payment-settings-form" onSubmit={save}>
      <div className="payment-settings-intro">
        <ShieldCheck size={20} />
        <div>
          <strong>Customer payment methods</strong>
          <p>Set where customers send payments. Enabled methods appear at checkout after saving.</p>
        </div>
        <span>{Object.values(value).filter((method) => method.enabled).length} / 2 enabled</span>
      </div>
      <fieldset disabled={busy} className="payment-settings-grid">
        {Object.entries(fields).map(([section, inputs]) => {
          const bank = section === 'bankTransfer',
            Icon = bank ? Landmark : Smartphone;
          return (
            <section
              key={section}
              className="admin-panel payment-settings-card"
              data-enabled={value[section].enabled}
            >
              <header>
                <span className="payment-settings-icon">
                  <Icon size={21} />
                </span>
                <div>
                  <h2>{bank ? 'Bank transfer' : 'Mobile reload'}</h2>
                  <p>
                    {bank
                      ? 'Where customers send their bank payment.'
                      : 'Where customers send their mobile reload.'}
                  </p>
                </div>
              </header>
              <label className="payment-settings-toggle">
                <input
                  type="checkbox"
                  checked={value[section].enabled}
                  onChange={(e) => change(section, 'enabled', e.target.checked)}
                />
                <span className="payment-settings-switch" aria-hidden="true" />
                <span>Enable {bank ? 'bank transfer' : 'mobile reload'}</span>
                <small>
                  {value[section].enabled ? 'Visible at checkout' : 'Hidden at checkout'}
                </small>
              </label>
              <div className="payment-settings-fields">
                <p className="payment-settings-field-note">
                  {bank ? 'RECEIVING ACCOUNT' : 'RELOAD RECIPIENT'}
                </p>
                {inputs.map(([key, label, max]) => (
                  <label key={key} className="field">
                    {label}
                    <input
                      value={value[section][key]}
                      maxLength={max}
                      required={
                        value[section].enabled && !['branch', 'recipientName'].includes(key)
                      }
                      inputMode={['phoneNumber', 'accountNumber'].includes(key) ? 'tel' : undefined}
                      onChange={(e) => change(section, key, e.target.value)}
                    />
                  </label>
                ))}
                <label className="field payment-settings-instructions">
                  Payment instructions (optional)
                  <textarea
                    rows={4}
                    maxLength={600}
                    value={value[section].instructions}
                    onChange={(e) => change(section, 'instructions', e.target.value)}
                    placeholder="For example, include your order reference and upload the payment receipt."
                  />
                  <small>{value[section].instructions.length}/600</small>
                </label>
              </div>
              <aside
                className="payment-settings-preview"
                aria-label={(bank ? 'Bank transfer' : 'Mobile reload') + ' checkout preview'}
              >
                <div>
                  <Eye size={14} />
                  <span>CHECKOUT PREVIEW</span>
                  <small>{value[section].enabled ? 'Enabled in draft' : 'Hidden in draft'}</small>
                </div>
                <strong>
                  {bank
                    ? value[section].bankName || 'Bank name'
                    : value[section].network || 'Mobile network'}
                </strong>
                <p className="payment-settings-preview-number">
                  {bank
                    ? value[section].accountNumber || 'Account number'
                    : value[section].phoneNumber || 'Reload number'}
                </p>
                <p>
                  {bank
                    ? value[section].accountName || 'Account holder name'
                    : value[section].recipientName || 'Recipient name'}
                </p>
                {bank && value[section].branch && <p>{value[section].branch}</p>}
                {value[section].instructions && (
                  <p className="payment-settings-preview-note">{value[section].instructions}</p>
                )}
              </aside>
            </section>
          );
        })}
      </fieldset>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <footer className="payment-settings-footer">
        <p>
          <CheckCircle2 size={16} />
          {dirty ? 'You have unsaved changes.' : 'Payment settings are up to date.'}
        </p>
        <div className="payment-settings-save-actions">
          {dirty && (
            <Button
              disabled={busy}
              onClick={() => {
                setValue(initial);
                setError('');
              }}
            >
              <RotateCcw size={14} /> Discard changes
            </Button>
          )}
          <Button type="submit" variant="primary" busy={busy} disabled={busy || !dirty}>
            <Save size={15} />
            Save payment details
          </Button>
        </div>
      </footer>
    </form>
  );
}
export function AdminPaymentSettings() {
  const resource = useResource('/admin/payment-details');
  if (resource.loading && !resource.data) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.refresh} />;
  if (!resource.data) return null;
  return (
    <PaymentSettingsForm
      key={JSON.stringify(resource.data.paymentDetails)}
      initial={resource.data.paymentDetails}
      onSaved={resource.refresh}
    />
  );
}
