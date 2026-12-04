import { Link } from 'react-router';
import { useState } from 'react';
import { Gift, Copy, RefreshCw } from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { AdminPageHeader } from '../admin/AdminPageHeader.jsx';
import { formatWalletMoney as formatMoney } from '../../lib/format.js';
import './wallet.css';
export function ReferralsPage() {
  const resource = useResource('/referrals'),
    [copied, setCopied] = useState(false),
    [error, setError] = useState('');
  if (resource.loading && !resource.data) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.refresh} />;
  if (!resource.data) return null;
  const { settings, code, stats } = resource.data;
  const link = window.location.origin + '/register?ref=' + code;
  return (
    <div className="wallet-page wallet-page--customer">
      <header className="wallet-hero">
        <div>
          <p className="account-eyebrow">REFER & EARN</p>
          <h1>Invite friends. Earn rewards.</h1>
          <p>Earn wallet credit when a new friend's first package payment is approved.</p>
        </div>
        <Gift size={35} />
      </header>
      <section className="wallet-panel">
        <h2>{settings.enabled ? 'Referral program is active' : 'Referral program is paused'}</h2>
        <p>
          {settings.pointsPerReferral} points per qualified referral / 1 point ={' '}
          {formatMoney(settings.rupeesPerPoint)}. Rewards are converted to wallet credit at the rate
          in effect when approved.
        </p>
        <p>Existing customers, top-ups and repeat purchases do not earn another referral reward.</p>
        <p>
          Minimum qualifying package: {formatMoney(settings.minPurchaseLkr ?? 0)}. Maximum{' '}
          {settings.maxRewardsPerDay ?? 10} rewards per inviter per Sri Lanka calendar day. Your
          friend's first paid package must qualify; skipped rewards are not paid on later purchases.
        </p>
        <div className="wallet-form mt-5">
          <label className="field">
            Your referral link
            <input readOnly value={link} />
          </label>
          <Button
            disabled={!settings.enabled}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setError('Copy the link from the field above.');
              }
            }}
          >
            <Copy size={14} />
            {copied ? 'Copied' : 'Copy referral link'}
          </Button>
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
      <section className="wallet-balance">
        <div>
          <span>Invited users</span>
          <strong>{stats.invited}</strong>
        </div>
        <div>
          <span>Rewarded referrals</span>
          <strong>{stats.qualified}</strong>
        </div>
        <div>
          <span>Points earned</span>
          <strong>{stats.points}</strong>
        </div>
        <div>
          <span>Wallet credit earned</span>
          <strong>{formatMoney(stats.creditLkr)}</strong>
        </div>
      </section>
      <nav className="customer-wallet-links" aria-label="Referral shortcuts">
        <Link to="/wallet">View wallet balance</Link>
        <Link to="/account">My account</Link>
      </nav>
      <Button disabled={resource.loading} onClick={resource.refresh}>
        <RefreshCw size={14} />
        Refresh referrals
      </Button>
    </div>
  );
}
function ReferralSettingsForm({ initial, onSaved }) {
  const [value, setValue] = useState({ minPurchaseLkr: 0, maxRewardsPerDay: 10, ...initial }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const saved = { minPurchaseLkr: 0, maxRewardsPerDay: 10, ...initial };
  const dirty = Object.keys(value).some((key) => value[key] !== saved[key]);
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api('/admin/referrals', { method: 'PUT', body: value });
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="wallet-panel wallet-form" onSubmit={save}>
      <fieldset disabled={busy} className="wallet-form">
        <label className="flex gap-3">
          <input
            type="checkbox"
            checked={value.enabled}
            onChange={(e) => setValue({ ...value, enabled: e.target.checked })}
          />
          Enable referral program
        </label>
        <label className="field">
          Points per qualified referral
          <input
            required
            type="number"
            min="0"
            max="100000"
            step="1"
            value={value.pointsPerReferral}
            onChange={(e) => setValue({ ...value, pointsPerReferral: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Rupees per point
          <input
            required
            type="number"
            min="0.01"
            max="1000"
            step="0.01"
            value={value.rupeesPerPoint}
            onChange={(e) => setValue({ ...value, rupeesPerPoint: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Minimum qualifying package price (LKR)
          <input
            type="number"
            required
            min="0"
            max="1000000"
            step="1"
            value={value.minPurchaseLkr}
            onChange={(e) => setValue({ ...value, minPurchaseLkr: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Maximum rewards per inviter per day
          <input
            type="number"
            required
            min="1"
            max="10000"
            step="1"
            value={value.maxRewardsPerDay}
            onChange={(e) => setValue({ ...value, maxRewardsPerDay: Number(e.target.value) })}
          />
        </label>
        <p>
          Daily limits reset at midnight in Sri Lanka. The first paid package consumes eligibility
          even when below the minimum, over the daily limit, or while paused. These controls limit
          abuse; they do not identify multiple accounts belonging to one person.
        </p>
        <p>
          Reward: {formatMoney(value.pointsPerReferral * value.rupeesPerPoint)} wallet credit per
          qualified referral. Paid to the inviter once, when the new user's first package payment is
          approved. Top-ups do not qualify.
        </p>
        <p>
          Changes apply to future approvals. Existing credits retain their original value. When
          paused, approvals do not earn referral rewards.
        </p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <Button variant="primary" type="submit" busy={busy} disabled={!dirty}>
        Save referral settings
      </Button>
    </form>
  );
}
export function AdminReferralsPage() {
  const resource = useResource('/admin/referrals');
  return (
    <>
      <AdminPageHeader
        title="Referral program"
        description="Control referral rewards and their wallet conversion rate."
        icon={Gift}
      />
      {resource.loading && !resource.data ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : (
        resource.data && (
          <ReferralSettingsForm
            key={JSON.stringify(resource.data.settings)}
            initial={resource.data.settings}
            onSaved={resource.refresh}
          />
        )
      )}
    </>
  );
}
