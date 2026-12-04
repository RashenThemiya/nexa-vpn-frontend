import { useEffect } from 'react';
import {
  ShieldCheck,
  Activity,
  Server,
  Database,
  RefreshCw,
  Clock,
  TriangleAlert,
  HardDrive,
  FileCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { useResource } from '../../hooks/useResource.js';
import { Button } from '../../components/ui/Button.jsx';
import { LoadingState, ErrorState } from '../../components/ui/States.jsx';
import './monitoring.css';
const labels = {
  RUNNING: 'Running',
  CONNECTED: 'Connected',
  DISABLED: 'Disabled',
  UNAVAILABLE: 'Unavailable',
  RECOVERY_REQUIRED: 'Recovery required',
  READY: 'Ready',
  RECOVERING: 'Recovering',
  NOT_INITIALIZED: 'Not initialized',
  HEALTHY: 'Healthy',
  FAILED: 'Failed',
  STALE: 'Stale',
  UNKNOWN: 'Not reported',
};
function time(value) {
  return value ? new Date(value).toLocaleString() : 'Not available';
}
function bytes(value) {
  if (value === null || value === undefined) return 'Unavailable';
  if (value < 1024) return value + ' B';
  const unit = value >= 1024 ** 3 ? 'GB' : 'MB',
    divisor = unit === 'GB' ? 1024 ** 3 : 1024 ** 2;
  return (value / divisor).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + unit;
}
function Status({ value }) {
  return (
    <span
      className={
        'monitor-status ' +
        (['CONNECTED', 'READY', 'HEALTHY'].includes(value)
          ? 'is-good'
          : ['UNAVAILABLE', 'FAILED', 'RECOVERY_REQUIRED'].includes(value)
            ? 'is-bad'
            : 'is-neutral')
      }
    >
      {labels[value] || value}
    </span>
  );
}
export function AdminMonitoring() {
  const resource = useResource('/admin/monitoring');
  const refresh = resource.refresh;
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  if (resource.loading && !resource.data) return <LoadingState />;
  if (resource.error) return <ErrorState error={resource.error} onRetry={resource.refresh} />;
  const data = resource.data?.monitoring;
  if (!data) return null;
  const storage = data.storage.database,
    receipt = data.storage.receipts,
    checkpoint = data.checkpoints,
    counts = data.jobs.counts;
  return (
    <div className="monitoring-dashboard">
      <div className="monitoring-toolbar">
        <p>
          Checked {time(data.checkedAt)} · Refreshes every 30 seconds while this page is visible.
        </p>
        <Button disabled={resource.loading} onClick={resource.refresh}>
          <RefreshCw size={14} />
          Refresh monitoring
        </Button>
      </div>
      {data.issues.length > 0 && (
        <section className="monitor-alerts" aria-label="Monitoring alerts">
          {data.issues.map((issue) => (
            <div key={issue.code} className={issue.level === 'error' ? 'is-error' : ''}>
              <TriangleAlert size={17} />
              <p>{issue.message}</p>
            </div>
          ))}
        </section>
      )}
      <div className="monitoring-cards">
        <section className="admin-panel monitor-card">
          <header>
            <Activity size={19} />
            <h2>API process</h2>
            <Status value={data.api.status} />
          </header>
          <strong className="monitor-value">
            {Math.floor(data.api.uptimeSeconds / 60)}
            <small> minutes up</small>
          </strong>
          <p>Uptime of the API process serving this request.</p>
        </section>
        <section className="admin-panel monitor-card">
          <header>
            <Server size={19} />
            <h2>VPN panel</h2>
            <Status value={data.panel.status} />
          </header>
          <strong className="monitor-value">
            {data.panel.latencyMs === null ? '—' : data.panel.latencyMs + ' ms'}
          </strong>
          <p>
            {data.panel.inboundCount === null
              ? 'Connection check did not return an inbound list.'
              : data.panel.inboundCount + ' inbound(s) returned by the panel.'}
          </p>
          {data.panel.errorCode && <code>{data.panel.errorCode}</code>}
          <div className="monitor-binding">
            <span>Recovery: {labels[data.recovery.status] || data.recovery.status}</span>
            <span>Generation: {data.recovery.serverId || 'Not initialized'}</span>
          </div>
        </section>
        <section className="admin-panel monitor-card">
          <header>
            <FileCheck size={19} />
            <h2>Activation jobs</h2>
          </header>
          <strong className="monitor-value">
            {counts.BLOCKED || 0}
            <small> blocked</small>
          </strong>
          <div className="monitor-counts">
            {[
              ['QUEUED', 'Queued'],
              ['RUNNING', 'Running'],
              ['RETRY', 'Retrying'],
              ['COMPLETE', 'Complete'],
            ].map(([key, label]) => (
              <span key={key}>
                {label}
                <b>{counts[key] || 0}</b>
              </span>
            ))}
          </div>
          <Link to="/admin?view=payments" className="admin-text-link">
            Review payments →
          </Link>
        </section>
        <section className="admin-panel monitor-card">
          <header>
            <Clock size={19} />
            <h2>Usage checkpoints</h2>
          </header>
          <strong className="monitor-value">
            {checkpoint.fresh}
            <small> / {checkpoint.total} recent</small>
          </strong>
          <div className="monitor-counts">
            <span>
              Stale<b>{checkpoint.stale}</b>
            </span>
            <span>
              Missing<b>{checkpoint.missing}</b>
            </span>
          </div>
          <p>
            Recent means saved within {checkpoint.staleAfterMs / 60000} minutes. Archived test
            subscriptions are excluded.
          </p>
          <p>
            Latest: {time(checkpoint.latestAt)}
            <br />
            Oldest: {time(checkpoint.oldestAt)}
          </p>
        </section>
      </div>
      <div className="monitoring-two-columns">
        <section className="admin-panel monitor-card">
          <header>
            <Database size={19} />
            <h2>MongoDB storage</h2>
          </header>
          <strong className="monitor-value">{bytes(storage.logicalBytes)}</strong>
          <p>Database documents + indexes (logical size).</p>
          {storage.percentUsed !== null ? (
            <>
              {data.servers?.length > 0 && (
                <section className="admin-panel p-5 mb-5">
                  <div className="flex justify-between gap-3">
                    <h2 className="font-semibold">VPN servers</h2>
                    <Link to="/admin/servers" className="text-xs text-violet-300">
                      Manage servers
                    </Link>
                  </div>
                  <div className="grid gap-3 mt-4 sm:grid-cols-2">
                    {data.servers.map((server) => (
                      <div
                        key={server.id}
                        className="flex flex-wrap justify-between gap-2 border border-white/10 rounded-lg p-3"
                      >
                        <span className="text-sm">
                          {server.name}
                          {server.capacity && (
                            <small className="block text-xs text-slate-400 mt-1">
                              {server.capacity.allocated} /{' '}
                              {server.capacity.maxClients || 'Unlimited'} slots
                            </small>
                          )}
                        </span>
                        <Status value={server.status} />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div
                className="monitor-storage-track"
                role="progressbar"
                aria-label="Configured storage usage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, storage.percentUsed)}
              >
                <span style={{ width: Math.min(100, storage.percentUsed) + '%' }} />
              </div>
              <p>
                {storage.percentUsed}% of configured {bytes(storage.capacityBytes)} allowance.
              </p>
            </>
          ) : (
            <p>
              {storage.available
                ? 'Set MONGODB_STORAGE_LIMIT_MB to show a capacity estimate.'
                : 'Database statistics are unavailable with the current permissions. Receipt counters are shown separately.'}
            </p>
          )}
          <dl className="monitor-facts">
            <div>
              <dt>Documents</dt>
              <dd>{bytes(storage.dataBytes)}</dd>
            </div>
            <div>
              <dt>Indexes</dt>
              <dd>{bytes(storage.indexBytes)}</dd>
            </div>
            <div>
              <dt>Allocated disk</dt>
              <dd>{bytes(storage.allocatedBytes)}</dd>
            </div>
          </dl>
          <p className="monitor-footnote">
            This database only. Atlas cluster limits can include other databases; confirm actual
            capacity in Atlas. Allocated disk may remain after receipt deletion.
          </p>
        </section>
        <section className="admin-panel monitor-card">
          <header>
            <HardDrive size={19} />
            <h2>Receipt storage</h2>
          </header>
          <strong className="monitor-value">{bytes(receipt.bytes)}</strong>
          <p>
            {receipt.files} receipt file(s) in MongoDB GridFS. Binary size excludes indexes and
            metadata.
          </p>
          <div className="monitor-counts">
            <span>
              Approved orders with receipts<b>{receipt.approvedReceipts}</b>
            </span>
          </div>
          <Link to="/admin?view=payments" className="admin-text-link">
            Review approved receipts →
          </Link>
          <p className="monitor-footnote">
            Remove reviewed receipt files from approved orders to free logical database space while
            retaining payment history.
          </p>
        </section>
      </div>
      <section className="admin-panel monitor-card">
        <header>
          <Activity size={19} />
          <h2>Background workers</h2>
        </header>
        <div className="monitor-workers">
          {Object.entries(data.workers).map(([name, row]) => (
            <article key={name}>
              <div>
                <h3>
                  {name === 'usage'
                    ? 'Usage checkpoints'
                    : name === 'notifications'
                      ? 'Notifications'
                      : 'VPN provisioning'}
                </h3>
                <Status value={row.status} />
              </div>
              <p>
                Last started: {time(row.lastStartedAt)}
                <br />
                Last finished: {time(row.lastFinishedAt)}
              </p>
              {row.saved !== null && row.saved !== undefined && (
                <p>
                  Last cycle: {row.saved} saved, {row.failed} failed.
                </p>
              )}
            </article>
          ))}
        </div>
        <p className="monitor-footnote">
          Worker heartbeat is shared in MongoDB. No heartbeat is reported as unknown; an old one is
          stale. A long checkpoint cycle may need review.
        </p>
      </section>
      {data.jobs.notificationDelivery && (
        <section className="admin-panel monitor-card">
          <header>
            <Activity size={19} />
            <h2>Notification email delivery</h2>
          </header>
          <div className="monitor-counts">
            {['PENDING', 'SENDING', 'RETRY', 'SENT', 'SKIPPED', 'FAILED', 'EXPIRED'].map(
              (state) => (
                <span key={state}>
                  {state.toLowerCase()}
                  <b>{data.jobs.notificationDelivery[state] || 0}</b>
                </span>
              ),
            )}
          </div>
          <p className="monitor-footnote">
            Email delivery is optional. Skipped messages include disabled delivery or customers who
            did not opt in. In-app notifications remain available.
          </p>
        </section>
      )}
      {data.jobs.accessCounts && (
        <section className="admin-panel monitor-card">
          <header>
            <ShieldCheck size={19} />
            <h2>Subscription access updates</h2>
          </header>
          <div className="monitor-counts">
            {['QUEUED', 'RUNNING', 'RETRY', 'BLOCKED', 'COMPLETE'].map((state) => (
              <span key={state}>
                {state.toLowerCase()}
                <b>{data.jobs.accessCounts[state] || 0}</b>
              </span>
            ))}
          </div>
          <Link className="admin-text-link" to="/admin?view=customers">
            Review customer access →
          </Link>
        </section>
      )}
      <section className="admin-panel monitor-card">
        <header>
          <TriangleAlert size={19} />
          <h2>Jobs needing attention</h2>
        </header>
        {data.jobs.failed.length ? (
          <div className="monitor-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>State</th>
                  <th>Attempts</th>
                  <th>Error code</th>
                  <th>Next attempt</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.failed.map((row) => (
                  <tr key={row.orderId}>
                    <td>{row.orderId}</td>
                    <td>{row.state}</td>
                    <td>{row.attempts}</td>
                    <td>{row.errorCode || 'Not available'}</td>
                    <td>{time(row.nextAttemptAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No blocked or retrying jobs.</p>
        )}
        <p className="monitor-footnote">
          Up to 10 jobs shown. Retry or review from Payments; monitoring does not change clients.
        </p>
      </section>
      {checkpoint.issues.length > 0 && (
        <section className="admin-panel monitor-card">
          <header>
            <Clock size={19} />
            <h2>Checkpoint gaps</h2>
          </header>
          <div className="monitor-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Subscription</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Last saved</th>
                </tr>
              </thead>
              <tbody>
                {checkpoint.issues.map((row) => (
                  <tr key={row.subscriptionId}>
                    <td>{row.subscriptionId}</td>
                    <td>{row.orderId}</td>
                    <td>{row.state}</td>
                    <td>{time(row.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="monitor-footnote">
            Up to 10 subscriptions shown. Missing checkpoints cannot be treated as zero usage during
            disaster recovery.
          </p>
        </section>
      )}
    </div>
  );
}
