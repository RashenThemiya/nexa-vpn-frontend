import { useResource } from '../../hooks/useResource.js';
import { useState } from 'react';
import { Package, Server, Layers, Plus, Trash2, Check, Sparkles, Eye, Info } from 'lucide-react';
import { formatMoney } from '../../lib/format.js';
import './package-editor.css';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { api } from '../../lib/api.js';
import { InboundPicker } from './InboundPicker.jsx';
import { PanelPackagePicker } from './PanelPackagePicker.jsx';
const newTier = () => ({
  id: crypto.randomUUID().slice(0, 8),
  dataGb: 100,
  days: 30,
  priceLkr: 200,
});
export function PackageEditor({ plan, onClose, onSaved }) {
  const servers = useResource('/admin/servers');
  const [draft, setDraft] = useState(() =>
      plan
        ? {
            ...structuredClone(plan),
            tiers: [...plan.tiers].sort(
              (a, b) => a.dataGb - b.dataGb || a.days - b.days || a.priceLkr - b.priceLkr,
            ),
          }
        : {
            id: '',
            name: '',
            network: '',
            server: '',
            description: '',
            featured: false,
            enabled: true,
            inboundId: null,
            flow: '',
            tiers: [newTier()],
          },
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const change = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  function tierChange(index, key, value) {
    setDraft((d) => ({
      ...d,
      tiers: d.tiers.map((t, i) => (i === index ? { ...t, [key]: value } : t)),
    }));
  }
  const primaryId = servers.data?.servers?.find((server) => server.environment)?.id || '';
  const connections =
    draft.connections ??
    (draft.inboundId
      ? [
          {
            id: 'legacy',
            serverId: draft.serverId || primaryId,
            inboundId: draft.inboundId,
            ...(draft.packageProfileId ? { packageProfileId: draft.packageProfileId } : {}),
            flow: draft.flow || '',
            enabled: true,
            priority: 0,
          },
        ]
      : []);
  function connectionChange(index, key, value) {
    change(
      'connections',
      connections.map((connection, position) =>
        position === index
          ? {
              ...connection,
              [key]: value,
              ...(key === 'serverId' && connection.packageProfileId
                ? { packageProfileId: null, inboundId: '' }
                : {}),
            }
          : connection,
      ),
    );
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const {
        inboundId: _inboundId,
        packageProfileId: _packageProfileId,
        serverId: _serverId,
        flow: _flow,
        ...details
      } = draft;
      const payload = {
        ...details,
        tiers: details.tiers
          .map((tier) => ({
            ...tier,
            dataGb: Number(tier.dataGb),
            days: Number(tier.days),
            priceLkr: Number(tier.priceLkr),
          }))
          .sort((a, b) => a.dataGb - b.dataGb || a.days - b.days || a.priceLkr - b.priceLkr),
        connections: connections.map((connection) => ({
          ...connection,
          serverId: connection.serverId || primaryId,
        })),
      };
      await api(plan ? `/admin/packages/${plan.id}` : '/admin/packages', {
        method: plan ? 'PUT' : 'POST',
        body: payload,
      });
      onSaved();
      onClose();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  const minimumPrice = Math.min(...draft.tiers.map((t) => Number(t.priceLkr) || 0));
  return (
    <Modal
      title={plan ? 'Edit package' : 'Create a package'}
      description="Fine-tune your offer, pricing and connection settings."
      className="package-editor-dialog"
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit} className="package-editor-form">
        <div className="package-editor-scroll">
          <fieldset disabled={busy} className="package-editor-grid">
            <div className="package-editor-main">
              <section className="package-editor-section">
                <div className="package-editor-section-heading">
                  <span>
                    <Package size={17} />
                  </span>
                  <div>
                    <h3>Package details</h3>
                    <p>The information your customers will see.</p>
                  </div>
                </div>
                <div className="package-editor-fields">
                  <label className="field package-editor-wide">
                    Package name
                    <input
                      required
                      maxLength={100}
                      value={draft.name}
                      onChange={(e) => change('name', e.target.value)}
                      placeholder="e.g. Airtel YouTube"
                    />
                  </label>
                  <label className="field">
                    Network
                    <input
                      required
                      maxLength={40}
                      value={draft.network}
                      onChange={(e) => change('network', e.target.value)}
                      placeholder="e.g. Airtel"
                    />
                  </label>
                  <label className="field">
                    Location / display label
                    <input
                      required
                      maxLength={80}
                      value={draft.server}
                      onChange={(e) => change('server', e.target.value)}
                      placeholder="e.g. Singapore"
                    />
                  </label>
                  <label className="field package-editor-wide">
                    Description
                    <textarea
                      aria-label="Description"
                      rows={3}
                      maxLength={500}
                      value={draft.description}
                      onChange={(e) => change('description', e.target.value)}
                      placeholder="Tell customers what makes this package a good fit."
                    />
                    <small className="package-editor-counter">{draft.description.length}/500</small>
                  </label>
                  <label className="field package-editor-wide">
                    Package ID
                    <input
                      required
                      maxLength={60}
                      disabled={Boolean(plan)}
                      pattern="[a-z0-9][a-z0-9-]*"
                      aria-label="Package ID"
                      value={draft.id}
                      onChange={(e) => change('id', e.target.value)}
                      placeholder="e.g. airtel-youtube"
                    />
                    <small className="package-editor-help">
                      {plan
                        ? 'Permanent identifier. It stays the same when you edit a package.'
                        : 'Use lowercase letters, numbers and hyphens.'}
                    </small>
                  </label>
                </div>
              </section>
              <section className="package-editor-section">
                <div className="package-editor-section-heading">
                  <span>
                    <Layers size={17} />
                  </span>
                  <div>
                    <h3>
                      Data tiers & pricing <em>{draft.tiers.length}</em>
                    </h3>
                    <p>Set the allowance, duration and price for each option.</p>
                  </div>
                </div>
                <div className="package-editor-tiers">
                  {draft.tiers.map((tier, index) => (
                    <div className="package-editor-tier" key={tier.id}>
                      <div className="package-editor-tier-top">
                        <strong>
                          <span>{String(index + 1).padStart(2, '0')}</span>Data tier
                        </strong>
                        <button
                          type="button"
                          className="package-editor-remove"
                          disabled={draft.tiers.length === 1}
                          onClick={() =>
                            change(
                              'tiers',
                              draft.tiers.filter((_, i) => i !== index),
                            )
                          }
                          aria-label={'Remove tier ' + (index + 1)}
                          title={
                            draft.tiers.length === 1 ? 'Keep at least one tier' : 'Remove this tier'
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="package-editor-tier-fields">
                        {[
                          ['dataGb', 'Data (GB)', 100000],
                          ['days', 'Days', 3650],
                          ['priceLkr', 'Price (LKR)', 10000000],
                        ].map(([key, label, max]) => (
                          <label className="field" key={key}>
                            {label}
                            <input
                              type="number"
                              required
                              min={1}
                              max={max}
                              step={1}
                              value={tier[key]}
                              onChange={(e) => tierChange(index, key, e.target.value)}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="package-editor-add"
                  disabled={draft.tiers.length >= 20}
                  onClick={() => change('tiers', [...draft.tiers, newTier()])}
                >
                  <Plus size={15} />
                  Add data tier<span aria-hidden="true">{draft.tiers.length}/20</span>
                </button>
              </section>
            </div>
            <aside className="package-editor-aside">
              <section className="package-editor-preview">
                <p>
                  <Eye size={13} />
                  PACKAGE PREVIEW
                </p>
                <span className="package-editor-preview-network">
                  {draft.network || 'Your network'}
                </span>
                <h3>{draft.name || 'Your package name'}</h3>
                <p className="package-editor-preview-description">
                  {draft.description || 'Your package description will appear here.'}
                </p>
                <small>STARTING FROM</small>
                <strong>{formatMoney(minimumPrice)}</strong>
                <span className="package-editor-preview-tiers">
                  {draft.tiers.length} data option{draft.tiers.length === 1 ? '' : 's'} ·{' '}
                  {draft.server || 'Your server'}
                </span>
              </section>
              <section className="package-editor-section package-editor-visibility">
                <div className="package-editor-section-heading">
                  <span>
                    <Sparkles size={16} />
                  </span>
                  <div>
                    <h3>Visibility</h3>
                    <p>Choose how this offer appears.</p>
                  </div>
                </div>
                {[
                  ['enabled', 'Available for purchase', 'Show this package in the catalog.'],
                  ['featured', 'Featured', 'Highlight this offer to customers.'],
                ].map(([key, label, help]) => (
                  <label className="package-editor-toggle" key={key}>
                    <span>
                      <strong>{label}</strong>
                      <small>{help}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={draft[key]}
                      onChange={(e) => change(key, e.target.checked)}
                      aria-label={label}
                    />
                  </label>
                ))}
              </section>
              <section className="package-editor-section">
                <div className="package-editor-section-heading">
                  <span>
                    <Server size={16} />
                  </span>
                  <div>
                    <h3>Package connections</h3>
                    <p>Offer this package on multiple servers and inbounds.</p>
                  </div>
                </div>
                <div className="space-y-4">
                  {connections.map((connection, index) => (
                    <div className="package-connection-row" key={connection.id}>
                      <div className="flex justify-between items-center gap-2 mb-3">
                        <strong className="text-xs">Connection {index + 1}</strong>
                        <button
                          type="button"
                          className="package-editor-remove"
                          aria-label={`Remove connection ${index + 1}`}
                          onClick={() =>
                            change(
                              'connections',
                              connections.filter((_, position) => position !== index),
                            )
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <label className="field">
                        VPN server {index + 1}
                        <select
                          required
                          aria-label={`VPN server ${index + 1}`}
                          value={connection.serverId || primaryId}
                          onChange={(event) =>
                            connectionChange(index, 'serverId', event.target.value)
                          }
                        >
                          <option value="" disabled>
                            Select server
                          </option>
                          {servers.data?.servers?.map((server) => (
                            <option key={server.id} value={server.id}>
                              {server.name}
                              {server.acceptingOrders ? '' : ' (paused)'}
                            </option>
                          ))}
                        </select>
                      </label>
                      <InboundPicker
                        key={'inbound:' + (connection.serverId || primaryId) + ':' + connection.id}
                        serverId={connection.serverId || primaryId}
                        connection={connection}
                        index={index}
                        onChange={(value) =>
                          change(
                            'connections',
                            connections.map((row, position) => (position === index ? value : row)),
                          )
                        }
                      />
                      <PanelPackagePicker
                        key={(connection.serverId || primaryId) + ':' + connection.id}
                        serverId={connection.serverId || primaryId}
                        connection={connection}
                        index={index}
                        onChange={(value) =>
                          change(
                            'connections',
                            connections.map((row, position) => (position === index ? value : row)),
                          )
                        }
                      />
                      <label className="field">
                        Inbound ID {index + 1}
                        <input
                          type="number"
                          required
                          min={1}
                          step={1}
                          aria-label={`Inbound ID ${index + 1}`}
                          readOnly={Boolean(connection.packageProfileId)}
                          value={connection.inboundId ?? ''}
                          onChange={(event) =>
                            connectionChange(
                              index,
                              'inboundId',
                              event.target.value === '' ? '' : Number(event.target.value),
                            )
                          }
                        />
                      </label>
                      <label className="field">
                        VLESS flow {index + 1}
                        <select
                          aria-label={`VLESS flow ${index + 1}`}
                          disabled={Boolean(connection.packageProfileId)}
                          value={connection.flow}
                          onChange={(event) => connectionChange(index, 'flow', event.target.value)}
                        >
                          <option value="">None (standard VLESS)</option>
                          <option value="xtls-rprx-vision">XTLS Vision</option>
                        </select>
                      </label>
                      <label className="field">
                        Priority {index + 1}
                        <input
                          type="number"
                          required
                          min={0}
                          max={10000}
                          step={1}
                          aria-label={`Priority ${index + 1}`}
                          value={connection.priority}
                          onChange={(event) =>
                            connectionChange(
                              index,
                              'priority',
                              event.target.value === '' ? '' : Number(event.target.value),
                            )
                          }
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={connection.enabled}
                          onChange={(event) =>
                            connectionChange(index, 'enabled', event.target.checked)
                          }
                        />
                        Accept new purchases on this connection
                      </label>
                    </div>
                  ))}
                  {!connections.length && (
                    <p className="text-xs text-slate-400">
                      No connections configured. Live purchases will be unavailable.
                    </p>
                  )}
                  {servers.error && (
                    <p role="alert" className="text-xs text-rose-300">
                      Unable to load servers. Refresh this page before editing connections.
                    </p>
                  )}
                  <Button
                    disabled={!servers.data?.servers?.length || connections.length >= 30}
                    onClick={() =>
                      change('connections', [
                        ...connections,
                        {
                          id: crypto.randomUUID(),
                          serverId: primaryId || servers.data.servers[0].id,
                          inboundId: '',
                          flow: '',
                          enabled: true,
                          priority: connections.length,
                        },
                      ])
                    }
                  >
                    <Plus size={14} />
                    Add connection
                  </Button>
                </div>
                <p className="package-editor-note">
                  <Info size={14} />
                  <span>
                    Lower priority numbers are selected first. Paused connections are skipped for
                    new purchases. Existing clients and renewals keep their assigned connection.
                  </span>
                </p>
              </section>
            </aside>
          </fieldset>
        </div>
        <footer className="package-editor-footer">
          <div>
            {error ? (
              <p role="alert" className="package-editor-error">
                {error}
              </p>
            ) : (
              <p>
                <Info size={14} />
                Saved changes apply to new orders.
              </p>
            )}
          </div>
          <div>
            <Button onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" busy={busy}>
              <Check size={15} />
              Save package
            </Button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}
