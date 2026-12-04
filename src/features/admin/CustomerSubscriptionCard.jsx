import {
  CalendarDays,
  Database,
  FileKey2,
  Pause,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatDate } from '../../lib/format.js';
import { MigrationPanel } from './MigrationPanel.jsx';
import { accessLabels, isPending, savedBytes, subscriptionStatus } from './customerAccess.js';
export function CustomerSubscriptionCard({
  customerId,
  subscription: sub,
  now,
  servers,
  busy,
  onAccess,
  onChanged,
}) {
  const [serverDialog, setServerDialog] = useState(false);
  const status = subscriptionStatus(sub, now),
    job = sub.control,
    inProgress = isPending(job?.state),
    blocked = job?.state === 'BLOCKED';
  const action = blocked ? job.action : sub.suspended ? 'REACTIVATE' : 'SUSPEND';
  const cannotReactivate =
    status === 'EXPIRED' || sub.expiresAt <= now || sub.usage?.remainingBytes === 0;
  const remaining = sub.usage?.remainingBytes;
  const total =
    Number.isFinite(remaining) && Number.isFinite(sub.usage?.usedBytes)
      ? remaining + sub.usage.usedBytes
      : null;
  const percent =
    total > 0 ? Math.max(0, Math.min(100, (sub.usage.usedBytes / total) * 100)) : null;
  return (
    <article className="customer-detail-subscription">
      <header>
        <span className="customer-detail-package-icon">
          <FileKey2 size={21} aria-hidden="true" />
        </span>
        <div>
          <h3>{sub.name}</h3>
          <p>{sub.id}</p>
        </div>
        <span className={`customer-state customer-state--${status.toLowerCase()}`}>
          {accessLabels[status] || status}
        </span>
      </header>
      <div className="customer-detail-binding">
        <span>
          <Server size={14} aria-hidden="true" />
          {servers?.find((server) => server.id === sub.serverId)?.name || sub.serverId || 'primary'}
        </span>
        <span>
          <Database size={14} aria-hidden="true" />
          {sub.dataGb} GB total allowance
        </span>
        <span>
          <CalendarDays size={14} aria-hidden="true" />
          Expires {formatDate(sub.expiresAt)}
        </span>
        <span className="customer-mode">{sub.mode === 'xui' ? '3X-UI' : 'Demo'}</span>
      </div>
      <div className="customer-detail-usage">
        <div>
          <span>Saved usage</span>
          <strong>{savedBytes(sub.usage?.usedBytes)}</strong>
        </div>
        <div>
          <span>Saved remaining</span>
          <strong>{remaining === null ? 'Unlimited' : savedBytes(remaining)}</strong>
        </div>
        <div>
          <span>Started</span>
          <strong>{sub.startsAt ? formatDate(sub.startsAt) : 'Not recorded'}</strong>
        </div>
        <div>
          <span>Last checkpoint</span>
          <strong>
            {sub.usage?.updatedAt
              ? new Date(sub.usage.updatedAt).toLocaleString()
              : 'No checkpoint yet'}
          </strong>
        </div>
      </div>
      {percent !== null && (
        <div
          className="customer-detail-meter"
          aria-label={`${percent.toFixed(1)} percent of saved allowance used`}
        >
          <span style={{ width: percent + '%' }} />
        </div>
      )}
      {job && job.state !== 'COMPLETE' && (
        <p className="customer-detail-job" role="status">
          <RefreshCw size={13} aria-hidden="true" />
          {job.action === 'SUSPEND' ? 'Deactivation' : 'Reactivation'}: {job.state.toLowerCase()}
          {job.errorCode ? ' / ' + job.errorCode : ''}
        </p>
      )}
      {sub.suspended && job?.reason && (
        <p className="customer-detail-reason">Reason: {job.reason}</p>
      )}
      {!sub.archivedAt && (
        <div className="customer-detail-access">
          <div>
            <ShieldCheck size={15} aria-hidden="true" />
            <p>Control this package only. Customer history, quota and expiry are preserved.</p>
          </div>
          <div className="customer-detail-access-buttons">
            {sub.mode === 'xui' && (
              <Button disabled={busy || inProgress} onClick={() => setServerDialog(true)}>
                <Server size={14} /> Change server / connection
              </Button>
            )}
            <Button
              disabled={
                busy || sub.migrating || inProgress || (action === 'REACTIVATE' && cannotReactivate)
              }
              variant={action === 'SUSPEND' ? 'danger' : 'secondary'}
              onClick={() => onAccess({ ...sub, action })}
            >
              {action === 'SUSPEND' ? <Pause size={14} /> : <Play size={14} />}
              {inProgress
                ? 'Updating access...'
                : blocked
                  ? 'Retry ' + (action === 'SUSPEND' ? 'deactivation' : 'reactivation')
                  : action === 'SUSPEND'
                    ? 'Deactivate subscription'
                    : 'Reactivate subscription'}
            </Button>
            {blocked && job.action === 'REACTIVATE' && sub.suspended && (
              <Button
                disabled={busy || sub.migrating}
                onClick={() => onAccess({ ...sub, action: 'SUSPEND' })}
              >
                Keep deactivated
              </Button>
            )}
          </div>
        </div>
      )}
      {serverDialog && !sub.archivedAt && (
        <Modal
          className="server-change-dialog"
          title="Change server / connection"
          description={sub.name}
          onClose={() => setServerDialog(false)}
        >
          <MigrationPanel
            customerId={customerId}
            subscription={sub}
            onChanged={onChanged}
            currentServerName={
              servers?.find((server) => server.id === sub.serverId)?.name || sub.serverId
            }
            selectionFirst
          />
        </Modal>
      )}
    </article>
  );
}
