import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { Select } from '../../components/ui/Select.jsx';

/** Optional named-package mapping; legacy panels never require this endpoint. */
export function PanelPackagePicker({ serverId, connection, index, onChange }) {
  const [rows, setRows] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const revision = useRef(0);
  useEffect(
    () => () => {
      revision.current++;
    },
    [serverId],
  );
  async function load() {
    const request = ++revision.current;
    setBusy(true);
    setError('');
    try {
      const result = await api(`/admin/servers/${encodeURIComponent(serverId)}/packages`);
      if (!Array.isArray(result.packages))
        throw new Error('This panel did not return named packages.');
      if (request === revision.current) setRows(result.packages);
    } catch (reason) {
      if (request === revision.current) setError(reason.message);
    } finally {
      if (request === revision.current) setBusy(false);
    }
  }
  const mapped = connection.packageProfileId;
  const options = [
    { value: '', label: 'Legacy inbound mapping', description: 'Use the inbound ID below' },
  ];
  if (mapped && !rows.some((row) => row.id === mapped))
    options.push({
      value: String(mapped),
      label: `3X-UI package #${mapped}`,
      description: `Saved mapping / inbound ${connection.inboundId}`,
    });
  options.push(
    ...rows
      .filter((row) => row.enabled || row.id === mapped)
      .map((row) => ({
        value: String(row.id),
        label: row.name,
        description: `Main port ${row.publicPort ?? '?'} / ${row.sni} / inbound ${row.inboundId}${row.enabled ? '' : ' / unavailable'}`,
      })),
  );
  return (
    <div className="space-y-2 my-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">Named sub-package (optional)</span>
        <button
          type="button"
          className="btn btn-ghost text-xs"
          disabled={!serverId || busy}
          onClick={load}
        >
          <RefreshCw size={13} />
          {busy ? 'Loading packages...' : 'Load 3X-UI packages'}
        </button>
      </div>
      <Select
        label={`3X-UI package ${index + 1}`}
        indicator="radio"
        value={mapped ? String(mapped) : ''}
        options={options}
        disabled={busy}
        onChange={(value) => {
          if (!value) {
            onChange({ ...connection, packageProfileId: null });
            return;
          }
          const selected = rows.find((row) => row.id === Number(value));
          if (selected?.enabled)
            onChange({
              ...connection,
              packageProfileId: selected.id,
              inboundId: selected.inboundId,
              flow: '',
            });
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error} Existing mapping was kept.
        </p>
      )}
      {!busy && !error && rows.length === 0 && (
        <p className="text-xs text-muted">
          Load packages from the custom panel, or keep a legacy inbound mapping.
        </p>
      )}
    </div>
  );
}
