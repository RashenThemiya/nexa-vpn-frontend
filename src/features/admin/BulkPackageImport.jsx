import { useState, useRef, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import './bulk-package-import.css';

export function BulkPackageImport({ plans, onClose, onSaved }) {
  const servers = useResource('/admin/servers');
  const [serverId, setServerId] = useState('');
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState({});
  const [tiers, setTiers] = useState([
    { id: '100gb', dataGb: 100, days: 30, priceLkr: 200 },
    { id: '150gb', dataGb: 150, days: 30, priceLkr: 250 },
    { id: '200gb', dataGb: 200, days: 30, priceLkr: 350 },
    { id: '250gb', dataGb: 250, days: 30, priceLkr: 450 },
    { id: '300gb', dataGb: 300, days: 30, priceLkr: 550 },
    { id: '400gb', dataGb: 400, days: 30, priceLkr: 650 },
    { id: '500gb', dataGb: 500, days: 30, priceLkr: 750 },
    { id: '1000gb', dataGb: 1000, days: 30, priceLkr: 1250 },
  ]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [results, setResults] = useState(null),
    [review, setReview] = useState(false);
  const revision = useRef(0);
  useEffect(
    () => () => {
      revision.current++;
    },
    [],
  );
  const matched = (row) =>
    plans.find((plan) =>
      plan.connections?.some((c) => c.serverId === serverId && c.packageProfileId === row.id),
    );
  const chosen = rows.filter((row) => selected[row.id] !== undefined);
  async function load() {
    const version = ++revision.current;
    setBusy(true);
    setError('');
    setResults(null);
    setReview(false);
    try {
      const data = await api(`/admin/servers/${encodeURIComponent(serverId)}/packages`);
      if (!Array.isArray(data.packages))
        throw new Error('The panel did not return named packages.');
      if (version === revision.current) {
        setRows(data.packages);
        setSelected({});
      }
    } catch (reason) {
      if (version === revision.current) setError(reason.message);
    } finally {
      if (version === revision.current) setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError('');
    try {
      const data = await api('/admin/packages/import', {
        method: 'POST',
        timeoutMs: 120000,
        body: {
          serverId,
          tiers,
          items: chosen.map((row) => ({
            profileId: row.id,
            ...(selected[row.id] ? { targetId: selected[row.id] } : {}),
          })),
        },
      });
      setResults(data.results);
      onSaved();
      setReview(false);
    } catch (reason) {
      setError(reason.message + ' Refresh packages before retrying to check saved results.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Import packages from 3X-UI"
      onClose={onClose}
      busy={busy}
      className="bulk-package-modal"
      description="Select named packages, set shared prices and review the import. Existing package prices are preserved."
    >
      <div className="bulk-package-source">
        <Select
          label="Source server"
          value={serverId}
          disabled={busy}
          options={[
            { value: '', label: 'Select a server' },
            ...(servers.data?.servers || []).map((s) => ({ value: s.id, label: s.name })),
          ]}
          onChange={(value) => {
            revision.current++;
            setServerId(value);
            setRows([]);
            setSelected({});
            setResults(null);
            setReview(false);
          }}
        />
        <Button disabled={!serverId || busy} busy={busy} onClick={load}>
          Load packages
        </Button>
      </div>
      {servers.error && <p role="alert">{servers.error.message}</p>}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {!!rows.length && (
        <>
          <section className="bulk-package-section">
            <h3>Common pricing for new packages</h3>
            <p>
              New packages are imported as hidden. Review their details before enabling purchases.
            </p>
            <div className="bulk-tier-head">
              <span>Data (GB)</span>
              <span>Days</span>
              <span>Price (LKR)</span>
              <span />
            </div>
            {tiers.map((tier, index) => (
              <div className="bulk-tier-row" key={tier.id}>
                {['dataGb', 'days', 'priceLkr'].map((key) => (
                  <input
                    key={key}
                    className="input"
                    type="number"
                    min="1"
                    aria-label={`${key} tier ${index + 1}`}
                    disabled={busy || review}
                    value={tier[key]}
                    onChange={(e) =>
                      setTiers((old) =>
                        old.map((t, i) =>
                          i === index
                            ? { ...t, [key]: e.target.value === '' ? '' : Number(e.target.value) }
                            : t,
                        ),
                      )
                    }
                  />
                ))}
                <Button
                  disabled={busy || review || tiers.length === 1}
                  onClick={() => setTiers((old) => old.filter((_, i) => i !== index))}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              disabled={busy || review || tiers.length >= 20}
              onClick={() =>
                setTiers((old) => [
                  ...old,
                  { id: crypto.randomUUID().slice(0, 8), dataGb: 500, days: 30, priceLkr: 750 },
                ])
              }
            >
              Add pricing tier
            </Button>
          </section>
          <section className="bulk-package-section">
            <div className="bulk-package-source">
              <h3>
                {review ? 'Review selection' : 'Choose packages'} ({chosen.length})
              </h3>
              {!review && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    setSelected(
                      Object.fromEntries(
                        rows
                          .filter((row) => row.enabled && !matched(row))
                          .map((row) => [row.id, '']),
                      ),
                    )
                  }
                >
                  Select all available
                </Button>
              )}
              {!review && (
                <Button disabled={busy} onClick={() => setSelected({})}>
                  Clear
                </Button>
              )}
            </div>
            {(review ? chosen : rows).map((row) => {
              const existing = matched(row);
              const result = results?.find((r) => r.profileId === row.id);
              return (
                <div className="bulk-package-row" key={row.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selected[row.id] !== undefined}
                      disabled={busy || review || !row.enabled || !!existing}
                      onChange={(e) =>
                        setSelected((old) => {
                          const next = { ...old };
                          if (e.target.checked) next[row.id] = '';
                          else delete next[row.id];
                          return next;
                        })
                      }
                    />
                    <span>
                      <strong>{row.name}</strong>
                      <small>
                        Port {row.publicPort} / {row.sni} / inbound {row.inboundId}
                      </small>
                    </span>
                  </label>
                  {existing ? (
                    <p>Already connected: {existing.name}</p>
                  ) : !row.enabled ? (
                    <p>Unavailable in 3X-UI</p>
                  ) : (
                    selected[row.id] !== undefined && (
                      <Select
                        label={`Import destination for ${row.name}`}
                        disabled={busy || review}
                        value={selected[row.id]}
                        onChange={(value) => setSelected((old) => ({ ...old, [row.id]: value }))}
                        options={[
                          { value: '', label: 'Create new hidden package' },
                          ...plans.map((plan) => ({
                            value: plan.id,
                            label: `Connect to ${plan.name}`,
                            description: 'Keep existing prices and details',
                          })),
                        ]}
                      />
                    )
                  )}
                  {result && (
                    <p
                      role="status"
                      className={result.status === 'error' ? 'text-rose-300' : 'text-emerald-300'}
                    >
                      {result.status}: {result.message}
                    </p>
                  )}
                </div>
              );
            })}
          </section>
          <div className="bulk-package-footer">
            {review ? (
              <>
                <Button disabled={busy} onClick={() => setReview(false)}>
                  Back to selection
                </Button>
                <Button variant="primary" busy={busy} onClick={submit}>
                  Import {chosen.length} packages
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                disabled={
                  busy ||
                  !chosen.length ||
                  tiers.some(
                    (t) =>
                      !Number.isInteger(t.dataGb) ||
                      t.dataGb < 1 ||
                      !Number.isInteger(t.days) ||
                      t.days < 1 ||
                      !Number.isInteger(t.priceLkr) ||
                      t.priceLkr < 1,
                  )
                }
                onClick={() => {
                  setResults(null);
                  setReview(true);
                }}
              >
                Review import
              </Button>
            )}
          </div>
        </>
      )}
      {!busy && serverId && !rows.length && (
        <p className="mt-4 text-sm text-muted">
          Load this server's named packages. Configure them in 3X-UI first if the list is empty.
        </p>
      )}
    </Modal>
  );
}
