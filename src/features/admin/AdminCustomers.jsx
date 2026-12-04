import { useState } from 'react';
import { Link } from 'react-router';
import { Users, Search, ChevronLeft, ChevronRight, RefreshCw, ArrowUpRight } from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { Button } from '../../components/ui/Button.jsx';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx';
import { formatDate } from '../../lib/format.js';
import './customers.css';
export function AdminCustomers() {
  const [search, setSearch] = useState(''),
    [query, setQuery] = useState(''),
    [page, setPage] = useState(1);
  const resource = useResource(
      '/admin/customers?' + new URLSearchParams({ search: query, page: String(page) }),
    ),
    data = resource.data;
  return (
    <section className="admin-panel admin-customers">
      <header>
        <div>
          <h2>
            <Users size={19} />
            Customer accounts
          </h2>
          <p>Find customers and manage their existing VPN subscriptions.</p>
        </div>
        <Button disabled={resource.loading} onClick={resource.refresh}>
          <RefreshCw size={14} />
          Refresh customers
        </Button>
      </header>
      <form
        className="customer-search-form"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search.trim());
        }}
      >
        <label>
          <Search size={16} />
          <input
            aria-label="Search customers"
            placeholder="Name, email or customer ID"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Button type="submit">Search</Button>
      </form>
      {resource.loading ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : !data?.customers.length ? (
        <EmptyState title="No customers found" description="Try another name or email address." />
      ) : (
        <div className="customer-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.customers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="customer-account-cell">
                      <span>{user.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    <Link
                      className="customer-manage-link"
                      to={'/admin/customers/' + encodeURIComponent(user.id)}
                      aria-label={'Manage ' + user.email}
                    >
                      View customer <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (
        <footer>
          <p>
            {data.total} customer{data.total === 1 ? '' : 's'} · Page {data.page} of{' '}
            {Math.max(1, Math.ceil(data.total / data.pageSize))}
          </p>
          <div className="flex gap-2">
            <Button
              aria-label="Previous customers page"
              disabled={page <= 1 || resource.loading}
              onClick={() => setPage((old) => old - 1)}
            >
              <ChevronLeft size={15} />
            </Button>
            <Button
              aria-label="Next customers page"
              disabled={page * data.pageSize >= data.total || resource.loading}
              onClick={() => setPage((old) => old + 1)}
            >
              <ChevronRight size={15} />
            </Button>
          </div>
        </footer>
      )}
    </section>
  );
}
