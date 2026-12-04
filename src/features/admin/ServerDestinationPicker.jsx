import { ArrowRight, ArrowUpRight, RefreshCw, Server, ShieldCheck, Unplug } from 'lucide-react';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
import './server-destination.css';
export function ServerDestinationPicker({
  resource,
  subscription,
  currentServerName,
  target,
  busy,
  onSelect,
  onReview,
}) {
  const targets = resource.data?.targets || [];
  const selected = targets.find((row) => row.id === target);
  const full = (row) => row.capacity?.full && row.serverId !== subscription.serverId;
  const eligible = selected && !full(selected);
  const current = currentServerName || subscription.serverId || 'Current server';
  return (
    <div className="server-destination">
      <section className="server-destination-current" aria-label="Current connection">
        <span className="server-destination-icon">
          <Server size={20} />
        </span>
        <div>
          <small>CURRENT CONNECTION</small>
          <strong>{current}</strong>
          <p>
            {resource.data?.source?.inboundId
              ? 'Inbound ' + resource.data.source.inboundId
              : 'Assigned to this subscription'}
          </p>
        </div>
        <span className="server-destination-badge">Current</span>
      </section>
      <div className="server-destination-toolbar">
        <div>
          <h3>Choose a destination</h3>
          <p>
            {resource.loading
              ? 'Fetching package connections...'
              : resource.error
                ? 'Server list unavailable'
                : targets.length + ' alternative connection' + (targets.length === 1 ? '' : 's')}
          </p>
        </div>
        <Button
          disabled={busy || resource.loading}
          onClick={resource.refresh}
          aria-label="Refresh server list"
          className="server-destination-refresh"
        >
          <RefreshCw size={14} className={resource.loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>
      <Select
        label="New server"
        indicator="radio"
        value={selected ? target : '__current'}
        disabled={busy || resource.loading || Boolean(resource.error)}
        onChange={(value) => onSelect(value === '__current' ? '' : value)}
        options={[
          {
            value: '__current',
            label: current,
            description: 'Current server / Keep this connection',
          },
          ...targets.map((row) => ({
            value: row.id,
            label: row.serverName,
            description:
              'Inbound ' +
              row.inboundId +
              (row.packageProfileId ? ' / Package #' + row.packageProfileId : '') +
              (full(row)
                ? ' / Full'
                : row.capacity?.availableSlots != null
                  ? ' / ' + row.capacity.availableSlots + ' slots available'
                  : ''),
            disabled: full(row),
          })),
        ]}
      />
      {resource.error ? (
        <div role="alert" className="server-destination-notice is-error">
          <Unplug size={18} />
          <div>
            <strong>Could not load servers</strong>
            <p>{resource.error.message || 'Check the backend connection and refresh the list.'}</p>
            <button type="button" disabled={busy || resource.loading} onClick={resource.refresh}>
              Retry server list
            </button>
          </div>
        </div>
      ) : !resource.loading && !targets.length ? (
        <div className="server-destination-notice">
          <Server size={19} />
          <div>
            <strong>No alternative connections yet</strong>
            <p>
              No other server connections are configured for this package. Add an enabled connection
              in Packages &amp; pricing first, then refresh this list.
            </p>
            <div className="server-destination-links">
              <a href="/admin?view=packages" target="_blank" rel="noopener noreferrer">
                Package connections <ArrowUpRight size={13} />
              </a>
              <a href="/admin/servers" target="_blank" rel="noopener noreferrer">
                VPN servers <ArrowUpRight size={13} />
              </a>
            </div>
          </div>
        </div>
      ) : (
        selected && (
          <div className="server-destination-selection">
            <span>Selected destination</span>
            <strong>{selected.serverName}</strong>
            <small>Inbound {selected.inboundId}</small>
          </div>
        )
      )}
      <footer className="server-destination-footer">
        <p>
          <ShieldCheck size={15} />
          <span>Usage and expiry are preserved. Review the change before applying.</span>
        </p>
        <Button
          variant="primary"
          busy={busy}
          disabled={!eligible || resource.loading || Boolean(resource.error)}
          onClick={onReview}
        >
          Review server change <ArrowRight size={14} />
        </Button>
      </footer>
    </div>
  );
}
