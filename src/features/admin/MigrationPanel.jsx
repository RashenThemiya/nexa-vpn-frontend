import { ServerDestinationPicker } from './ServerDestinationPicker.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { useState } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
const bytes = (value) =>
  value === null
    ? 'Unlimited'
    : (value / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 3 }) + ' GB';
export function MigrationPanel({
  customerId,
  subscription,
  onChanged,
  selectionFirst = false,
  currentServerName,
}) {
  const [preview, setPreview] = useState(null),
    [target, setTarget] = useState(''),
    [mode, setMode] = useState('LIVE'),
    [reason, setReason] = useState('');
  const [fenced, setFenced] = useState(false),
    [acknowledged, setAcknowledged] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const path = `/admin/customers/${customerId}/subscriptions/${subscription.id}/migration`;
  const destinations = useResource(
    selectionFirst && !subscription.migrating ? path + '/targets' : null,
  );
  async function load() {
    setBusy(true);
    setError('');
    try {
      const result = await api(path + '/preview', { method: 'POST', body: {} });
      setPreview(result);
      if (!selectionFirst || !result.targets.some((row) => row.id === target)) setTarget('');
      setFenced(false);
      setAcknowledged(false);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(path, {
        method: 'POST',
        body: {
          previewId: preview.previewId,
          connectionId: target,
          mode,
          reason,
          sourceFenced: fenced,
          acceptCheckpoint: acknowledged,
        },
      });
      setPreview(null);
      onChanged();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }
  async function retry() {
    setBusy(true);
    setError('');
    try {
      await api(path + '/retry', { method: 'POST', body: {} });
      onChanged();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }
  const [offlineRecovery, setOfflineRecovery] = useState(false);
  async function continueOffline(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(path + '/offline', {
        method: 'POST',
        body: { sourceFenced: fenced, acceptCheckpoint: acknowledged, reason },
      });
      setOfflineRecovery(false);
      onChanged();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }
  const job = subscription.migration;
  return (
    <section className="migration-panel mt-4 space-y-3">
      {subscription.cleanupPending > 0 && (
        <p className="text-xs text-amber-300">
          {subscription.cleanupPending} old client cleanup(s) pending. Keep the old server isolated
          until cleanup completes.
        </p>
      )}
      {subscription.migrating ? (
        <div role="status" className="space-y-2">
          <p className="text-xs">
            Migration: {job?.state} / {job?.phase} / target: {job?.targetServerId}
          </p>
          {job?.errorCode && (
            <p className="text-xs text-amber-300">
              {job.errorMessage || job.errorCode}. Retry after resolving the panel or checkpoint
              issue.
            </p>
          )}
          {job?.state === 'BLOCKED' && (
            <Button busy={busy} onClick={retry}>
              Retry migration
            </Button>
          )}
        </div>
      ) : selectionFirst ? (
        !preview && (
          <ServerDestinationPicker
            resource={destinations}
            subscription={subscription}
            currentServerName={currentServerName}
            target={target}
            busy={busy}
            onSelect={(value) => {
              setTarget(value);
              setError('');
            }}
            onReview={load}
          />
        )
      ) : (
        <Button disabled={busy} onClick={load}>
          {busy ? 'Loading migration preview...' : 'Migrate connection'}
        </Button>
      )}
      {subscription.migrating &&
        job?.state === 'BLOCKED' &&
        job.phase === 'SOURCE' &&
        job.mode === 'LIVE' &&
        job.targetServerId !== job.sourceServerId && (
          <div className="space-y-3">
            <Button
              disabled={busy}
              onClick={() => {
                setOfflineRecovery(true);
                setFenced(false);
                setAcknowledged(false);
              }}
            >
              Source permanently unavailable? Continue offline
            </Button>
            {offlineRecovery && (
              <form
                onSubmit={continueOffline}
                className="space-y-3 rounded-lg border border-amber-400/20 p-3"
              >
                <p className="text-xs">
                  Saved remaining: {bytes(job.remainingBytes)}. Checkpoint:{' '}
                  {job.checkpointAt ? new Date(job.checkpointAt).toLocaleString() : 'Unavailable'}.
                </p>
                <label className="migration-confirm">
                  <input
                    type="checkbox"
                    required
                    checked={fenced}
                    onChange={(event) => setFenced(event.target.checked)}
                  />
                  I have terminated or firewalled the source server and will keep it isolated until
                  cleanup completes.
                </label>
                <label className="migration-confirm">
                  <input
                    type="checkbox"
                    required
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                  />
                  I accept the saved checkpoint and unknown traffic after it.
                </label>
                <label className="field">
                  Offline migration reason
                  <textarea
                    className="input"
                    rows={3}
                    required
                    minLength={3}
                    maxLength={300}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <Button
                  type="submit"
                  busy={busy}
                  disabled={!fenced || !acknowledged || reason.trim().length < 3}
                >
                  Confirm isolated source and continue
                </Button>
                <Button disabled={busy} onClick={() => setOfflineRecovery(false)}>
                  Cancel offline continuation
                </Button>
              </form>
            )}
          </div>
        )}
      {preview && (
        <form onSubmit={submit} className="space-y-4 border border-white/10 rounded-xl p-4">
          <h4 className="font-semibold">
            {selectionFirst ? 'Confirm server change' : 'Migration preview'}
          </h4>
          <p className="text-xs text-slate-400">
            Source: {preview.source.serverId} / inbound {preview.source.inboundId}
          </p>
          <dl className="migration-summary">
            <div>
              <dt>Used</dt>
              <dd>{bytes(preview.usage.usedBytes)}</dd>
            </div>
            <div>
              <dt>Remaining</dt>
              <dd>{bytes(preview.usage.remainingBytes)}</dd>
            </div>
            <div>
              <dt>Expiry preserved</dt>
              <dd>{new Date(preview.expiresAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Checkpoint</dt>
              <dd>{new Date(preview.usage.updatedAt).toLocaleString()}</dd>
            </div>
          </dl>
          {!preview.liveAvailable && (
            <p className="text-xs text-amber-300">
              Source traffic could not be refreshed. Saved usage may exclude traffic after the
              checkpoint.
            </p>
          )}
          <fieldset disabled={busy} className="space-y-4">
            <label className="field">
              Migration mode
              <select
                className="input"
                aria-label="Migration mode"
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value);
                  setTarget('');
                  setFenced(false);
                  setAcknowledged(false);
                }}
              >
                <option value="LIVE">Online source: disable first, then read final usage</option>
                <option value="OFFLINE">Offline / isolated source: use saved checkpoint</option>
              </select>
            </label>
            <div className="field">
              <span>Target package connection</span>
              <Select
                label="Target package connection"
                indicator="radio"
                value={target || '__current'}
                disabled={busy}
                onChange={(value) => setTarget(value === '__current' ? '' : value)}
                options={[
                  {
                    value: '__current',
                    label: currentServerName || preview.source.serverId,
                    description: 'Current server / Inbound ' + preview.source.inboundId,
                  },
                  ...preview.targets
                    .filter((row) => mode !== 'OFFLINE' || row.serverId !== preview.source.serverId)
                    .map((row) => ({
                      value: row.id,
                      label: row.serverName,
                      description:
                        'Inbound ' +
                        row.inboundId +
                        (row.packageProfileId ? ' / Package #' + row.packageProfileId : ''),
                      disabled: row.capacity?.full && row.serverId !== preview.source.serverId,
                    })),
                ]}
              />
            </div>
            {!preview.targets.length && (
              <p className="text-xs text-amber-300">
                Add another enabled connection to this package before migrating.
              </p>
            )}
            {mode === 'OFFLINE' && (
              <div className="space-y-3 rounded-lg border border-amber-400/20 p-3">
                <label className="migration-confirm">
                  <input
                    type="checkbox"
                    required
                    checked={fenced}
                    onChange={(event) => setFenced(event.target.checked)}
                  />
                  I have terminated or firewalled the old server so it cannot serve VPN traffic, and
                  will keep it isolated until cleanup completes. Being temporarily offline is not
                  enough.
                </label>
                <label className="migration-confirm">
                  <input
                    type="checkbox"
                    required
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                  />
                  I accept using the saved checkpoint; traffic used after that checkpoint is
                  unknown.
                </label>
              </div>
            )}
            <label className="field">
              Migration reason
              <textarea
                className="input"
                required
                minLength={3}
                maxLength={300}
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <p className="text-xs text-slate-400">
              A disabled target client is created first. Your customer must refresh their
              subscription URL or import the new config after completion. Existing data usage,
              expiry and suspension remain.
            </p>
            <div className="flex gap-2 flex-wrap">
              <Button
                type="submit"
                busy={busy}
                disabled={
                  !target ||
                  reason.trim().length < 3 ||
                  (mode === 'OFFLINE' && (!fenced || !acknowledged))
                }
              >
                Confirm migration
              </Button>
              <Button onClick={() => setPreview(null)} disabled={busy}>
                Cancel preview
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error === 'The request could not be completed.'
            ? 'The backend returned an unexpected response. Restart the backend, then retry the server change.'
            : error}
        </p>
      )}
    </section>
  );
}
