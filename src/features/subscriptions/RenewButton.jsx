import { useState } from 'react';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { CheckoutDialog } from '../packages/CheckoutDialog.jsx';
export function RenewButton({ subscription }) {
  const [plan, setPlan] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function open() {
    setBusy(true);
    setError('');
    try {
      const { packages } = await api('/packages');
      const found = packages.find(
        (p) => p.id === subscription.planId && (p.renewable ?? p.available),
      );
      if (!found)
        throw new Error('This package is currently unavailable for renewal. Contact support.');
      setPlan(found);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-4 space-y-3">
      <Button
        busy={busy}
        disabled={subscription.suspended || subscription.migrating}
        onClick={open}
      >
        Renew subscription
      </Button>
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
      {plan && (
        <CheckoutDialog
          plan={plan}
          mode={subscription.mode}
          renewalSubscriptionId={subscription.id}
          onClose={() => setPlan(null)}
        />
      )}
    </div>
  );
}
