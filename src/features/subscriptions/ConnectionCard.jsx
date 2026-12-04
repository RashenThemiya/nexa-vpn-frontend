import { ImportConfig } from './ImportConfig.jsx';
import { RenewButton } from './RenewButton.jsx';
import { FileKey2, Copy, CalendarDays, Database, Server, ChevronUp } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { daysRemaining, formatDate } from '../../lib/format.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useEffect, useState, useId } from 'react';
import { api } from '../../lib/api.js';
import { useToast } from '../../hooks/useToast.js';
export function ConnectionCard({ subscription }) {
  const [links, setLinks] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [expanded, setExpanded] = useState(false);
  const configId = useId();
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const expiry = new Date(subscription.expiresAt).getTime();
  const hasExpiry = subscription.expiresAt != null && Number.isFinite(expiry) && expiry > 0;
  const days = hasExpiry ? daysRemaining(expiry, now) : null;
  const expired = hasExpiry && expiry <= now;
  const expiring = hasExpiry && !expired && days <= 3;
  const duration = expiry - new Date(subscription.startsAt).getTime();
  const remaining =
    duration > 0 ? Math.max(0, Math.min(100, ((expiry - now) / duration) * 100)) : 0;
  async function load() {
    setBusy(true);
    setError('');
    try {
      const result = await api(`/subscriptions/${subscription.id}/config`);
      setLinks(result.links);
      return result.links;
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  async function toggleConfig() {
    if (expanded) {
      setExpanded(false);
      return;
    }
    if (links || (await load())) setExpanded(true);
  }
  async function copy() {
    const configs = links || (await load());
    if (!configs) return;
    try {
      await navigator.clipboard.writeText(configs.join('\n'));
      toast('VPN config copied. Import it into your VPN app.');
    } catch {
      setExpanded(true);
      toast('Clipboard unavailable. Select and copy the config text below.');
    }
  }
  return (
    <Card className="customer-config-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-sm font-semibold">Your package</h2>
        <Badge
          tone={
            subscription.migrating || subscription.suspended
              ? 'orange'
              : subscription.mode === 'demo'
                ? 'purple'
                : hasExpiry && !expired
                  ? 'green'
                  : 'orange'
          }
        >
          {subscription.migrating
            ? 'Migrating'
            : subscription.suspended
              ? subscription.accessState && subscription.accessState !== 'COMPLETE'
                ? 'Suspension pending'
                : 'Suspended'
              : subscription.mode === 'demo'
                ? 'Demo'
                : hasExpiry && !expired
                  ? 'Active'
                  : hasExpiry
                    ? 'Expired'
                    : 'Status unavailable'}
        </Badge>
      </div>
      {subscription.migrating && (
        <p role="status" className="notice mt-4">
          Your connection is being migrated. The updated config will appear after completion.
        </p>
      )}
      {subscription.suspended && (
        <p className="notice mt-4">
          Access to this subscription is restricted. Contact support for assistance.
        </p>
      )}
      <div className="subscription-plan-body">
        <div>
          <h3 className="text-sm font-semibold">{subscription.name}</h3>
          <div className="subscription-plan-specs">
            <span>
              <Database size={14} />
              {subscription.dataGb === 0 ? 'Unlimited data' : `${subscription.dataGb} GB`}
            </span>
            <span>
              <Server size={14} />
              {subscription.server}
            </span>
          </div>
          <section
            className={`dashboard-validity ${expired ? 'is-expired' : expiring ? 'is-expiring' : ''}`}
            aria-label="Package validity"
          >
            <div className="dashboard-validity-countdown">
              <div>
                <span className="dashboard-validity-label">
                  <CalendarDays size={15} /> Time remaining
                </span>
                <p className="dashboard-validity-number">
                  <strong>{days ?? '—'}</strong>
                  <span>{days === 1 ? 'day left' : 'days left'}</span>
                </p>
              </div>
              <div className="dashboard-validity-date">
                <span className="dashboard-validity-calendar">
                  <CalendarDays size={20} />
                </span>
                <div>
                  <span>{expired ? 'Expired on' : 'Expiry date'}</span>
                  <time dateTime={hasExpiry ? new Date(expiry).toISOString() : undefined}>
                    {hasExpiry ? formatDate(expiry) : 'Not available'}
                  </time>
                  {hasExpiry && (
                    <small>
                      {new Intl.DateTimeFormat('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZoneName: 'short',
                      }).format(expiry)}
                    </small>
                  )}
                </div>
              </div>
            </div>
            {hasExpiry && (
              <div
                className="dashboard-validity-progress"
                role="progressbar"
                aria-label="Subscription validity remaining"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(remaining)}
              >
                <span style={{ width: remaining + '%' }} />
              </div>
            )}
            <p className="dashboard-validity-note">
              {expired
                ? 'This package has expired. Renew it to restore access.'
                : expiring
                  ? days === 1
                    ? 'Less than 24 hours remaining. Renew soon to keep access.'
                    : 'Your package expires soon. Renew before it ends.'
                  : hasExpiry
                    ? 'Your remaining package validity'
                    : 'Expiry details are unavailable. Refresh the dashboard to try again.'}
            </p>
          </section>
        </div>
        <div className="subscription-config-actions">
          <Button
            disabled={!subscription.configAvailable}
            busy={busy}
            onClick={toggleConfig}
            aria-expanded={expanded}
            aria-controls={configId}
            title={
              subscription.configAvailable
                ? 'Load your personal config'
                : 'Live VPN provisioning is not configured'
            }
          >
            {expanded ? <ChevronUp size={14} /> : <FileKey2 size={14} />}
            {subscription.configAvailable
              ? expanded
                ? 'Hide config'
                : 'View config'
              : 'Config unavailable'}
          </Button>
          <Button disabled={!subscription.configAvailable || busy} onClick={copy}>
            <Copy size={14} />
            Copy config
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-xs text-rose-300">
          {error}
        </p>
      )}
      {expanded && links && subscription.configAvailable && !subscription.migrating && (
        <section
          id={configId}
          className="dashboard-config-reveal"
          aria-label="Your private configuration"
        >
          <div className="dashboard-config-reveal-heading">
            <div>
              <h3>Connect your device</h3>
              <p>Copy the configuration or scan its QR code in your VPN app.</p>
            </div>
            <Button onClick={() => setExpanded(false)} aria-label="Collapse configuration">
              <ChevronUp size={14} />
              Hide
            </Button>
          </div>
          <label className="field">
            Your VLESS configuration
            <textarea
              readOnly
              rows={3}
              value={links.join('\n')}
              className="input resize-y font-mono text-[10px]"
              aria-label="Your VLESS configuration"
            />
          </label>
          <ImportConfig subscriptionId={subscription.id} links={links} />
        </section>
      )}
      <RenewButton subscription={subscription} />
    </Card>
  );
}
