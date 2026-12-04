import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { Select } from '../../components/ui/Select.jsx';

export function InboundPicker({ serverId, connection, index, onChange }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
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
      const result = await api(`/admin/servers/${encodeURIComponent(serverId)}/inbounds`);
      if (!Array.isArray(result.inbounds)) throw new Error('Invalid inbound list.');
      if (request === revision.current) {
        setRows(result.inbounds.filter((row) => row.protocol === 'vless'));
        setLoaded(true);
      }
    } catch (reason) {
      if (request === revision.current) setError(reason.message);
    } finally {
      if (request === revision.current) setBusy(false);
    }
  }
  const options = [{ value: '', label: 'Select an inbound' }];
  if (connection.inboundId && !rows.some((row) => row.id === connection.inboundId))
    options.push({
      value: String(connection.inboundId),
      label: `Saved inbound #${connection.inboundId}`,
    });
  options.push(
    ...rows
      .filter((row) => row.enabled || row.id === connection.inboundId)
      .map((row) => ({
        value: String(row.id),
        label: row.remark || `Inbound #${row.id}`,
        description: `Port ${row.port} / ${row.enabled ? 'Enabled' : 'Disabled'}`,
      })),
  );
  return (
    <div className="space-y-2 my-3">
      <button
        type="button"
        className="btn btn-ghost text-xs"
        disabled={!serverId || busy}
        onClick={load}
      >
        {busy ? 'Loading inbounds...' : 'Load server inbounds'}
      </button>
      <Select
        label={`Server inbound ${index + 1}`}
        indicator="radio"
        options={options}
        value={connection.inboundId ? String(connection.inboundId) : ''}
        disabled={busy || Boolean(connection.packageProfileId)}
        onChange={(value) => {
          const selected = rows.find((row) => row.id === Number(value));
          if (selected?.enabled)
            onChange({ ...connection, inboundId: selected.id, packageProfileId: null });
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error} Existing mapping was kept.
        </p>
      )}
      {loaded && rows.length === 0 && (
        <p className="text-xs text-muted">
          Connected. Create a VLESS inbound in 3X-UI, then load the list again.
        </p>
      )}
    </div>
  );
}
