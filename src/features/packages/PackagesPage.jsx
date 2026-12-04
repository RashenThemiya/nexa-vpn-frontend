import { Select } from '../../components/ui/Select.jsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpRight,
  FileCheck2,
  KeyRound,
  Layers3,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { useResource } from '../../hooks/useResource.js';
import { PackageCard } from './PackageCard.jsx';
import { CheckoutDialog } from './CheckoutDialog.jsx';
import './packages.css';
export function PackagesPage() {
  const resource = useResource('/packages');
  const meta = useResource('/meta');
  const [network, setNetwork] = useState('All'),
    [search, setSearch] = useState(''),
    [selected, setSelected] = useState(null),
    [sort, setSort] = useState('DEFAULT'),
    [availableOnly, setAvailableOnly] = useState(false);
  const packages = resource.data?.packages;
  const networks = useMemo(
    () => ['All', ...new Set((packages || []).map((plan) => plan.network))],
    [packages],
  );
  const filtered = (packages || []).filter(
    (plan) =>
      (!availableOnly || (plan.available !== false && !plan.purchasesPaused)) &&
      (network === 'All' || plan.network === network) &&
      `${plan.name} ${plan.description || ''} ${plan.network} ${plan.server || ''}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const lowestPrice = (plan) => Math.min(...plan.tiers.map((t) => t.priceLkr));
  const sorted = [...filtered].sort((a, b) =>
    sort === 'LOW'
      ? lowestPrice(a) - lowestPrice(b)
      : sort === 'HIGH'
        ? lowestPrice(b) - lowestPrice(a)
        : 0,
  );
  const hasFilters = search || network !== 'All' || availableOnly;
  function clearFilters() {
    setSearch('');
    setNetwork('All');
    setAvailableOnly(false);
  }
  return (
    <div className="packages-catalog">
      <section className="catalog-intro" aria-labelledby="catalog-title">
        <div>
          <p className="catalog-eyebrow">NEXA PLANS</p>
          <h1 id="catalog-title">Find your next connection.</h1>
          <p>Choose your network, then pick the data allowance that fits your day.</p>
          <div className="catalog-intro-details">
            <span>
              <FileCheck2 size={14} aria-hidden="true" />
              Receipt-based payments
            </span>
            <span>
              <KeyRound size={14} aria-hidden="true" />
              Your own config link
            </span>
          </div>
        </div>
        <Link to="/help" className="catalog-help-link">
          How to get connected
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <Layers3 className="catalog-intro-icon" size={112} strokeWidth={0.7} aria-hidden="true" />
      </section>
      <section className="catalog-browser" aria-label="Package filters">
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Search packages"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search packages, networks or servers"
            />
          </label>
          <div className="catalog-options">
            <label className="catalog-availability">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Available only
            </label>
            <Select
              label="Sort packages"
              value={sort}
              onChange={setSort}
              icon={SlidersHorizontal}
              className="catalog-sort-select"
              options={[
                { value: 'DEFAULT', label: 'Default order' },
                { value: 'LOW', label: 'Price: low to high' },
                { value: 'HIGH', label: 'Price: high to low' },
              ]}
            />
          </div>
        </div>
        <div className="catalog-networks" role="group" aria-label="Filter by network">
          {networks.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={network === item}
              onClick={() => setNetwork(item)}
            >
              {item}
              <span>
                {(packages || []).filter((p) => item === 'All' || p.network === item).length}
              </span>
            </button>
          ))}
        </div>
      </section>
      {resource.loading ? (
        <LoadingState label="Loading packages..." />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : (
        <>
          <div className="catalog-results">
            <p aria-live="polite">
              <strong>{sorted.length}</strong> {sorted.length === 1 ? 'package' : 'packages'}
              {network !== 'All' ? ` on ${network}` : ' to explore'}
            </p>
            {hasFilters && (
              <button type="button" onClick={clearFilters}>
                <X size={13} aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
          {sorted.length ? (
            <div className="catalog-plan-grid">
              {sorted.map((plan) => (
                <PackageCard
                  key={plan.id}
                  plan={plan}
                  onSelect={(plan, tierId) => setSelected({ plan, tierId })}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching packages"
              description="Try a different search or network filter."
              action={
                hasFilters ? (
                  <button className="catalog-reset" type="button" onClick={clearFilters}>
                    Reset filters
                  </button>
                ) : undefined
              }
            />
          )}
          <p className="catalog-payment-note">
            <FileCheck2 size={15} aria-hidden="true" />
            Your package is activated after payment review. Check the plan details before buying.
          </p>
        </>
      )}
      {selected && (
        <CheckoutDialog
          plan={selected.plan}
          initialTierId={selected.tierId}
          mode={meta.data?.provisioningMode}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
