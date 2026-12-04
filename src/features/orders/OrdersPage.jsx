import { Pagination } from '../../components/ui/Pagination.jsx';
import {
  ArrowRight,
  Check,
  Clock3,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { useResource } from '../../hooks/useResource.js';
import { OrderCard } from './OrderCard.jsx';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import './orders.css';
const filters = [
  ['ALL', 'All orders'],
  ['PENDING', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
];
export function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const focusedOrder = params.get('order') || '';
  const [page, setPage] = useState(1),
    [filter, setFilter] = useState('ALL'),
    [search, setSearch] = useState(''),
    [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const resource = useResource(
    `/orders?page=${page}&status=${focusedOrder ? 'ALL' : filter}&search=${encodeURIComponent(focusedOrder || debouncedSearch)}`,
  );
  const orders = resource.data?.orders || [];
  usePollWhile(
    orders.some(
      (order) =>
        order.status === 'PENDING' ||
        ['QUEUED', 'RUNNING', 'RETRY'].includes(order.provisioningState),
    ),
    resource.refresh,
  );
  const filtered = focusedOrder || filter !== 'ALL' || search.trim();
  function reset() {
    setParams({});
    setDebouncedSearch('');
    setFilter('ALL');
    setSearch('');
    setPage(1);
  }
  return (
    <div className="orders-page">
      <section className="orders-intro" aria-labelledby="orders-title">
        <div>
          <p className="orders-eyebrow">YOUR PURCHASES</p>
          <h1 id="orders-title">My orders</h1>
          <p>From payment to connection. Follow every order in one place.</p>
          <>
            <div className="orders-summary">
              <span>
                <ShoppingBag size={13} aria-hidden="true" />
                <strong>{resource.data?.counts?.ALL ?? '-'}</strong> orders
              </span>
              <span>
                <Clock3 size={13} aria-hidden="true" />
                <strong>{resource.data?.counts?.PENDING ?? '-'}</strong> pending
              </span>
              <span>
                <Check size={13} aria-hidden="true" />
                <strong>{resource.data?.counts?.APPROVED ?? '-'}</strong> approved
              </span>
            </div>
          </>
        </div>
        <Link to="/packages" className="orders-buy">
          <Package size={16} aria-hidden="true" />
          Buy a plan
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </section>
      {focusedOrder && (
        <p className="notice" role="status">
          Showing the order from your notification.{' '}
          <button type="button" onClick={reset} className="underline">
            Show all orders
          </button>
        </p>
      )}
      <div className="orders-tools">
        <label className="orders-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search my orders"
            placeholder="Search package or payment reference"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <button
          type="button"
          className="orders-refresh"
          onClick={resource.refresh}
          disabled={resource.loading}
        >
          <RefreshCw
            size={14}
            aria-hidden="true"
            className={resource.loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>
      <div className="orders-filter-row">
        <div className="orders-filters" role="group" aria-label="Filter orders by status">
          {filters.map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {label}
              <span>{resource.data?.counts?.[value] ?? 0}</span>
            </button>
          ))}
        </div>
        {filtered && (
          <button type="button" className="orders-reset" onClick={reset}>
            <X size={13} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>
      {resource.loading && !resource.data ? (
        <LoadingState label="Loading your orders..." />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : orders.length ? (
        <>
          <div className="orders-list">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
          {resource.data?.pagination && (
            <Pagination {...resource.data.pagination} onChange={setPage} />
          )}
        </>
      ) : (
        <div className="orders-empty">
          <EmptyState
            title={filtered ? 'No matching orders' : 'Your first order starts here'}
            description={
              filtered
                ? 'Try a different payment reference, package name or status.'
                : 'Choose your package, upload your payment receipt and follow its progress here.'
            }
            action={
              filtered ? (
                <button type="button" className="orders-buy" onClick={reset}>
                  Reset filters
                </button>
              ) : (
                <Link className="orders-buy" to="/packages">
                  Browse packages
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              )
            }
          />
        </div>
      )}
    </div>
  );
}
