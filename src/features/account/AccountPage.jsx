import { useUnsavedChanges } from '../../hooks/useUnsavedChanges.js';
import { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FileKey2,
  KeyRound,
  Layers3,
  LifeBuoy,
  LockKeyhole,
  Mail,
  Package,
  ShieldCheck,
  ShoppingBag,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { useResource } from '../../hooks/useResource.js';
import { Button } from '../../components/ui/Button.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { daysRemaining, formatDate } from '../../lib/format.js';
import './account.css';
function ProfileForm() {
  const { user, updateProfile } = useAuth(),
    toast = useToast();
  const locked = useRef(false);
  const [name, setName] = useState(user.name),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const dirty = name.trim() !== user.name;
  const clearDraft = useUnsavedChanges(dirty);
  async function submit(event) {
    event.preventDefault();
    if (locked.current || !dirty) return;
    const nextName = name.trim();
    if (!nextName) {
      setError('Enter your name.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await updateProfile({ name: nextName });
      clearDraft();
      setName(nextName);
      toast('Your profile has been updated.');
    } catch (reason) {
      setError(reason.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="account-profile-form">
      <fieldset disabled={busy}>
        <label htmlFor="account-name">Display name</label>
        <div className="account-input">
          <UserRound size={16} aria-hidden="true" />
          <input
            id="account-name"
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            required
            maxLength={60}
            autoComplete="name"
          />
        </div>
        <label htmlFor="account-email">
          Email address
          <span>
            <LockKeyhole size={11} aria-hidden="true" />
            Read only
          </span>
        </label>
        <div className="account-input is-readonly">
          <Mail size={16} aria-hidden="true" />
          <input
            id="account-email"
            type="email"
            value={user.email}
            readOnly
            aria-describedby="account-email-note"
          />
        </div>
        <p id="account-email-note">Your sign-in email cannot be changed here.</p>
      </fieldset>
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
      <div className="account-form-footer">
        <p>{dirty ? 'You have unsaved changes.' : 'Your profile is up to date.'}</p>
        <div>
          {dirty && (
            <button
              type="button"
              disabled={busy}
              className="account-discard"
              onClick={() => {
                setName(user.name);
                setError('');
              }}
            >
              Discard
            </button>
          )}
          <Button
            type="submit"
            busy={busy}
            disabled={!dirty}
            variant="primary"
            className="account-save"
          >
            Save changes
            <ArrowRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </form>
  );
}
function SubscriptionOverview() {
  const resource = useResource('/subscriptions');
  const [now] = useState(() => Date.now());
  const rows = resource.data?.subscriptions || [];
  return (
    <section
      className="account-panel account-subscriptions"
      aria-labelledby="account-subscriptions-title"
    >
      <div className="account-panel-heading">
        <span className="account-icon">
          <Layers3 size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 id="account-subscriptions-title">Your subscriptions</h2>
          <p>Your packages and their validity at a glance.</p>
        </div>
        {resource.data && !resource.error && <span className="account-count">{rows.length}</span>}
      </div>
      {resource.loading && !resource.data ? (
        <LoadingState label="Loading subscriptions..." />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : rows.length ? (
        <>
          <ul className="account-subscription-list">
            {rows.map((sub) => {
              const status = sub.migrating
                ? 'Moving connection'
                : sub.suspended
                  ? 'Suspended'
                  : daysRemaining(sub.expiresAt, now) === 0
                    ? 'Expired'
                    : `${daysRemaining(sub.expiresAt, now)} days left`;
              return (
                <li key={sub.id}>
                  <span className="account-package-icon">
                    <Package size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <h3>{sub.name}</h3>
                    <p>
                      {sub.dataGb} GB{sub.server && <> / {sub.server}</>}
                    </p>
                    <span className="account-expiry">
                      <CalendarDays size={12} aria-hidden="true" />
                      Ends {formatDate(sub.expiresAt)}
                    </span>
                  </div>
                  <span
                    className={`account-subscription-state${sub.migrating || sub.suspended ? ' needs-attention' : ''}`}
                  >
                    {status}
                  </span>
                </li>
              );
            })}
          </ul>
          <Link to="/" className="account-subscription-link">
            View configs and usage in your dashboard
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <div className="account-no-subscriptions">
          <span>
            <FileKey2 size={27} aria-hidden="true" />
          </span>
          <div>
            <h3>No subscriptions yet</h3>
            <p>Your package appears here after payment approval and activation.</p>
          </div>
          <Link to="/packages">
            Explore packages
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}
export function AccountPage({ administration = false }) {
  const { user } = useAuth();
  const parts = user.name.trim().split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <div className="account-page">
      <section className="account-hero" aria-labelledby="account-title">
        <div className="account-avatar" aria-hidden="true">
          {initials || 'N'}
        </div>
        <div className="account-identity">
          <p className="account-eyebrow">{administration ? 'ADMIN WORKSPACE' : 'MY ACCOUNT'}</p>
          <h1 id="account-title">
            {administration ? 'Admin account' : 'Hey, ' + (parts[0] || 'there') + '.'}
          </h1>
          <p>{user.email}</p>
          <span className="account-role">
            <UserRound size={12} aria-hidden="true" />
            {user.role === 'ADMIN' ? 'Administrator' : 'Personal account'}
          </span>
        </div>
        <Link to={administration ? '/admin' : '/'} className="account-dashboard-link">
          {administration ? 'Admin overview' : 'Your dashboard'}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </section>
      <div className="account-settings-grid">
        <section className="account-panel" aria-labelledby="profile-title">
          <div className="account-panel-heading">
            <span className="account-icon">
              <UserRound size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 id="profile-title">Profile details</h2>
              <p>Keep your display name up to date.</p>
            </div>
          </div>
          <ProfileForm key={user.id} />
        </section>
        <aside className="account-side">
          <section className="account-panel account-security" aria-labelledby="security-title">
            <div className="account-panel-heading">
              <span className="account-icon">
                <ShieldCheck size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 id="security-title">Sign-in &amp; security</h2>
                <p>Manage access to your account.</p>
              </div>
            </div>
            <div className="account-security-body">
              <span className="account-security-key">
                <KeyRound size={24} aria-hidden="true" />
              </span>
              <h3>A password that's yours.</h3>
              <p>
                Use a unique password for your NEXA account. Request a reset link by email when you
                need to change it.
              </p>
              <Link to="/forgot-password">
                Reset password
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <Link to={administration ? '/admin/support' : '/support'} className="account-help">
            <LifeBuoy size={22} aria-hidden="true" />
            <div>
              <h2>{administration ? 'Customer support' : 'Need a hand?'}</h2>
              <p>
                {administration
                  ? 'Manage customer conversations.'
                  : 'Open a conversation with support.'}
              </p>
            </div>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </aside>
      </div>
      {!administration && (
        <div className="flex gap-4 flex-wrap">
          <Link className="link-button" to="/wallet">
            Wallet & top-ups
          </Link>
          <Link className="link-button" to="/referrals">
            Refer & earn
          </Link>
        </div>
      )}
      {!administration && <SubscriptionOverview />}
      {!administration && (
        <Link to="/orders" className="account-orders-link">
          <ShoppingBag size={17} aria-hidden="true" />
          <div>
            <h2>Orders &amp; payment receipts</h2>
            <p>Review your purchases and payment history.</p>
          </div>
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
