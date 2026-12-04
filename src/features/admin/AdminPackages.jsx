import { api } from '../../lib/api.js';
import './package-bulk-actions.css';
import { BulkPackageImport } from './BulkPackageImport.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { useState } from 'react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  Server,
  Package,
  ArrowUpRight,
  Layers,
} from 'lucide-react';
import { useToast } from '../../hooks/useToast.js';
import { Button } from '../../components/ui/Button.jsx';
import { ErrorState, LoadingState, EmptyState } from '../../components/ui/States.jsx';
import { formatMoney } from '../../lib/format.js';
import { PackageEditor } from './PackageEditor.jsx';
export function AdminPackages({ resource }) {
  const toast = useToast(),
    [editing, setEditing] = useState(null),
    [importing, setImporting] = useState(false),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('ALL'),
    [selected, setSelected] = useState([]),
    [bulkBusy, setBulkBusy] = useState(false),
    [bulkErrors, setBulkErrors] = useState([]);
  const plans = resource.data?.packages || [];
  const filtered = plans.filter(
    (p) =>
      (filter === 'ALL' || (filter === 'ENABLED' ? p.enabled : !p.enabled)) &&
      (p.name + ' ' + p.network + ' ' + p.server)
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const visibleSelected = filtered.filter((plan) => selected.includes(plan.id));
  async function visibility(enabled) {
    if (bulkBusy || !visibleSelected.length) return;
    setBulkBusy(true);
    setBulkErrors([]);
    try {
      const { results } = await api('/admin/packages/visibility', {
        method: 'PATCH',
        timeoutMs: 120000,
        body: { ids: visibleSelected.map((plan) => plan.id), enabled },
      });
      const succeeded = results.filter((row) => row.status === 'updated').map((row) => row.id);
      setSelected((old) => old.filter((id) => !succeeded.includes(id)));
      setBulkErrors(
        results
          .filter((row) => row.status === 'error')
          .map(
            (row) => `${plans.find((plan) => plan.id === row.id)?.name || row.id}: ${row.message}`,
          ),
      );
      toast(`${succeeded.length} packages ${enabled ? 'enabled' : 'hidden'}.`);
      resource.refresh();
    } catch (error) {
      setBulkErrors([error.message]);
      resource.refresh();
    } finally {
      setBulkBusy(false);
    }
  }
  return (
    <section>
      <div className="admin-catalog-summary">
        <div>
          <span className="admin-stat-icon violet">
            <Layers size={21} />
          </span>
          <div>
            <strong>
              {plans.length} package{plans.length === 1 ? '' : 's'}
            </strong>
            <p>
              {plans.filter((p) => p.enabled).length} enabled ·{' '}
              {plans.filter((p) => !p.enabled).length} hidden
            </p>
          </div>
        </div>
        <Button onClick={() => setImporting(true)}>Bulk import from 3X-UI</Button>
        <Button variant="primary" onClick={() => setEditing({ plan: null })}>
          <Plus size={16} />
          Add package
        </Button>
      </div>
      <div className="admin-catalog-toolbar">
        <label className="admin-search">
          <Search size={16} />
          <input
            aria-label="Search packages"
            placeholder="Search packages, networks or servers…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="admin-catalog-select">
          <Select
            label="Package visibility"
            value={filter}
            onChange={setFilter}
            icon={SlidersHorizontal}
            options={[
              { value: 'ALL', label: 'All packages' },
              { value: 'ENABLED', label: 'Enabled only' },
              { value: 'HIDDEN', label: 'Hidden only' },
            ]}
          />
        </div>
      </div>
      <div className="package-bulk-actions">
        <label>
          <input
            type="checkbox"
            aria-label="Select all shown packages"
            disabled={bulkBusy || !filtered.length}
            checked={filtered.length > 0 && visibleSelected.length === filtered.length}
            onChange={(e) => {
              setBulkErrors([]);
              setSelected(e.target.checked ? filtered.map((plan) => plan.id) : []);
            }}
          />{' '}
          Select all shown ({filtered.length})
        </label>
        <span>{visibleSelected.length} selected</span>
        <Button
          variant="primary"
          busy={bulkBusy}
          disabled={!visibleSelected.length}
          onClick={() => visibility(true)}
        >
          Enable selected
        </Button>
        <Button disabled={bulkBusy || !visibleSelected.length} onClick={() => visibility(false)}>
          Hide selected
        </Button>
        <Button disabled={bulkBusy || !selected.length} onClick={() => setSelected([])}>
          Clear selection
        </Button>
      </div>
      {bulkErrors.length > 0 && (
        <div role="alert" className="notice mb-4">
          {bulkErrors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}
      {resource.loading && !resource.data ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : !filtered.length ? (
        <EmptyState
          title="No matching packages"
          description="Try another search, change the visibility filter or create your first package."
        />
      ) : (
        <div className="admin-package-grid">
          {filtered.map((plan) => (
            <article className="admin-package-card" key={plan.id}>
              <label className="package-bulk-select">
                <input
                  type="checkbox"
                  aria-label={`Select ${plan.name}`}
                  checked={selected.includes(plan.id)}
                  disabled={bulkBusy}
                  onChange={(e) =>
                    setSelected((old) =>
                      e.target.checked ? [...old, plan.id] : old.filter((id) => id !== plan.id),
                    )
                  }
                />{' '}
                Select package
              </label>
              <div className="flex items-center justify-between gap-3">
                <span className="admin-network-tag">{plan.network}</span>
                <span className={'admin-status ' + (plan.enabled ? 'green' : 'neutral')}>
                  <i />
                  {plan.enabled ? 'Enabled' : 'Hidden'}
                </span>
              </div>
              <div className="admin-package-title">
                <span className="admin-package-icon">
                  <Package size={23} />
                </span>
                <h2>{plan.name}</h2>
              </div>
              <p className="admin-package-description">
                {plan.description || 'A flexible connection for your customers.'}
              </p>
              <div className="admin-package-price">
                <small>STARTING FROM</small>
                <strong>{formatMoney(Math.min(...plan.tiers.map((t) => t.priceLkr)))}</strong>
                <span>
                  {plan.tiers.length} pricing tier{plan.tiers.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="admin-package-data">
                {plan.tiers.slice(0, 4).map((t) => (
                  <span key={t.id}>{t.dataGb} GB</span>
                ))}
                {plan.tiers.length > 4 && <span>+{plan.tiers.length - 4} more</span>}
              </div>
              <div className="admin-package-server">
                <Server size={14} />
                <span>{plan.server}</span>
                <small>
                  {Array.isArray(plan.connections)
                    ? `${plan.connections.length} connection${plan.connections.length === 1 ? '' : 's'} / ${new Set(plan.connections.map((connection) => connection.serverId)).size} server${new Set(plan.connections.map((connection) => connection.serverId)).size === 1 ? '' : 's'}`
                    : plan.inboundId
                      ? '1 connection'
                      : 'Not connected'}
                </small>
              </div>
              <Button className="w-full" onClick={() => setEditing({ plan })}>
                Edit package & pricing
                <ArrowUpRight size={14} />
              </Button>
            </article>
          ))}
        </div>
      )}
      {importing && (
        <BulkPackageImport
          plans={plans}
          onClose={() => setImporting(false)}
          onSaved={() => resource.refresh()}
        />
      )}
      {editing && (
        <PackageEditor
          plan={editing.plan}
          onClose={() => setEditing(null)}
          onSaved={() => {
            resource.refresh();
            toast('Package saved. New orders will use these prices.');
          }}
        />
      )}
    </section>
  );
}
