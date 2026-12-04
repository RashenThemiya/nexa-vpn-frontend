import { PackageCopyPanel } from './PackageCopyPanel.jsx';
import { AdminPageHeader } from './AdminPageHeader.jsx';
import { Server, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
export function AdminServers() {
  const resource = useResource('/admin/servers');
  const [draft, setDraft] = useState(null),
    [editing, setEditing] = useState(false),
    [capacityOnly, setCapacityOnly] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [results, setResults] = useState({});
  const refresh = resource.refresh;
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  function change(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  function open(server, capacity = false) {
    setEditing(true);
    setCapacityOnly(capacity);
    setError('');
    setDraft({ ...server, token: '', maxClients: server.capacity?.maxClients || 0 });
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id, name, baseUrl, token, acceptingOrders, maxClients } = draft;
      if (capacityOnly)
        await api(`/admin/servers/${id}/capacity`, {
          method: 'PATCH',
          body: { maxClients, acceptingOrders },
        });
      else
        await api('/admin/servers/' + id, {
          method: 'PUT',
          body: { name, baseUrl, token, acceptingOrders, maxClients },
        });
      setDraft(null);
      resource.refresh();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  async function test(id) {
    setBusy(true);
    setError('');
    try {
      const result = await api(`/admin/servers/${id}/test`, { method: 'POST' });
      setResults((previous) => ({ ...previous, [id]: result.inbounds }));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-servers-page space-y-5">
      <AdminPageHeader
        title="VPN servers"
        description="Manage panels, client capacity and new purchases."
        icon={Server}
      >
        <Button disabled={busy || resource.loading} onClick={refresh}>
          <RefreshCw size={14} /> Refresh capacity
        </Button>
        <Button
          onClick={() => {
            setEditing(false);
            setCapacityOnly(false);
            setError('');
            setDraft({
              id: '',
              name: '',
              baseUrl: '',
              token: '',
              acceptingOrders: true,
              maxClients: 0,
            });
          }}
        >
          <Plus size={14} /> Add server
        </Button>{' '}
      </AdminPageHeader>
      <PackageCopyPanel servers={resource.data?.servers || []} />
      <p className="text-xs text-slate-400">
        Limits count portal-managed subscription slots, not simultaneous connections. One customer
        with three packages uses three slots. Pending purchases and incoming migrations reserve
        slots. Suspended and expired subscriptions retain their slot until archived.
      </p>
      {error && !draft && (
        <p role="alert" className="text-rose-300">
          {error}
        </p>
      )}
      {resource.error && <ErrorState error={resource.error} onRetry={resource.refresh} />}
      {resource.loading && !resource.data && <LoadingState />}
      <div className="grid gap-4 lg:grid-cols-2">
        {resource.data?.servers.map((server) => {
          const capacity = server.capacity;
          return (
            <article key={server.id} className="admin-panel p-5 min-w-0 space-y-4">
              <div>
                <h2 className="font-semibold">{server.name}</h2>
                <p className="text-xs text-slate-400 mt-2 break-all">
                  {server.id} / {server.baseUrl}
                </p>
                <p className="text-xs mt-2">
                  {server.acceptingOrders
                    ? capacity?.full
                      ? 'New purchases blocked: capacity full'
                      : 'Accepting new purchases'
                    : 'New purchases paused; existing clients remain managed'}
                </p>
              </div>
              {capacity && (
                <div className="rounded-lg border border-white/10 p-4 space-y-3">
                  <div className="flex justify-between flex-wrap gap-2">
                    <strong className="text-sm">
                      {capacity.allocated} / {capacity.maxClients || 'Unlimited'} slots
                    </strong>
                    <span
                      className={`text-xs ${capacity.full ? 'text-amber-300' : 'text-emerald-300'}`}
                    >
                      {capacity.overCapacity
                        ? 'Over capacity'
                        : capacity.full
                          ? 'Full'
                          : capacity.availableSlots === null
                            ? 'No limit set'
                            : `${capacity.availableSlots} slots available`}
                    </span>
                  </div>
                  {capacity.maxClients > 0 && (
                    <div
                      role="progressbar"
                      aria-label={`${server.name} client capacity`}
                      aria-valuemin={0}
                      aria-valuemax={capacity.maxClients}
                      aria-valuenow={Math.min(capacity.allocated, capacity.maxClients)}
                      className="h-2 rounded bg-white/10 overflow-hidden"
                    >
                      <div
                        className={`h-full ${capacity.full ? 'bg-amber-400' : 'bg-violet-400'}`}
                        style={{
                          width:
                            Math.min(100, (capacity.allocated / capacity.maxClients) * 100) + '%',
                        }}
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-400">
                    <span>{capacity.assigned} assigned</span>
                    <span>{capacity.pendingOrders} pending purchases</span>
                    <span>{capacity.incomingMigrations} incoming migrations</span>
                  </div>
                </div>
              )}
              <div className="flex gap-2 flex-wrap">
                <Button busy={busy} onClick={() => test(server.id)}>
                  Test connection / inbounds
                </Button>
                <Button disabled={busy} onClick={() => open(server, true)}>
                  Capacity settings
                </Button>
                {!server.environment && (
                  <Button disabled={busy} onClick={() => open(server)}>
                    Edit
                  </Button>
                )}
              </div>
              {server.environment && (
                <p className="text-xs text-slate-400">
                  Panel credentials come from backend environment settings. Capacity and
                  availability can be edited here.
                </p>
              )}
              {results[server.id] && (
                <div className="space-y-2">
                  <p className="text-xs text-emerald-300">
                    Connection successful / {results[server.id].length} inbounds
                    {results[server.id].length === 0 && ' — create inbounds in 3X-UI when ready.'}
                  </p>
                  {results[server.id].map((inbound) => (
                    <p className="text-xs" key={inbound.id}>
                      ID {inbound.id} / {inbound.remark} / {inbound.protocol} / port {inbound.port}{' '}
                      {inbound.enabled ? '' : '/ disabled'}
                    </p>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {draft && (
        <Modal
          title={capacityOnly ? 'Capacity settings' : editing ? 'Edit server' : 'Add server'}
          description={
            capacityOnly
              ? `${draft.name}: set the limit without interrupting existing subscriptions.`
              : 'Enter the full HTTPS panel URL, including its web base path.'
          }
          onClose={() => setDraft(null)}
          busy={busy}
        >
          <form onSubmit={save} className="space-y-4">
            {!capacityOnly && (
              <>
                <label className="field">
                  Server ID
                  <input
                    className="input"
                    required
                    disabled={editing}
                    pattern="[a-z0-9][a-z0-9-]*"
                    maxLength={60}
                    value={draft.id}
                    onChange={(e) => change('id', e.target.value)}
                    placeholder="singapore-2"
                  />
                </label>
                <label className="field">
                  Name
                  <input
                    className="input"
                    required
                    maxLength={80}
                    value={draft.name}
                    onChange={(e) => change('name', e.target.value)}
                  />
                </label>
                <label className="field">
                  Panel URL
                  <input
                    className="input"
                    type="url"
                    required
                    disabled={editing}
                    value={draft.baseUrl}
                    onChange={(e) => change('baseUrl', e.target.value)}
                    placeholder="https://panel.example.com:8080/base-path/"
                  />
                </label>
                <label className="field">
                  API token
                  <input
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    required={!editing}
                    value={draft.token}
                    onChange={(e) => change('token', e.target.value)}
                    placeholder={editing ? 'Leave blank to keep existing token' : ''}
                  />
                </label>
              </>
            )}
            <label className="field">
              Maximum clients
              <input
                className="input"
                type="number"
                required
                min={0}
                max={1000000}
                step={1}
                value={draft.maxClients}
                onChange={(e) =>
                  change('maxClients', e.target.value === '' ? '' : Number(e.target.value))
                }
              />
            </label>
            <p className="text-xs text-slate-400">
              0 means unlimited. Lowering the limit never disconnects existing clients; it stops
              additional assignments until space is available. Clients created directly in 3X-UI are
              not counted.
            </p>
            <label className="flex gap-2 items-center text-sm">
              <input
                type="checkbox"
                checked={draft.acceptingOrders}
                onChange={(e) => change('acceptingOrders', e.target.checked)}
              />
              Accept new purchases
            </label>
            {!capacityOnly && (
              <p className="text-xs text-slate-400">
                Panel addresses cannot be changed after saving. Add another server for a different
                panel.
              </p>
            )}
            {error && (
              <p role="alert" className="text-rose-300">
                {error}
              </p>
            )}
            <Button type="submit" busy={busy}>
              {capacityOnly ? 'Save capacity' : 'Save server'}
            </Button>
          </form>
        </Modal>
      )}
    </section>
  );
}
