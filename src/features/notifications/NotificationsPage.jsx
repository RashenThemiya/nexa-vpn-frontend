import { AdminPageHeader } from '../admin/AdminPageHeader.jsx';
import { useAuth } from '../auth/useAuth.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Bell, CheckCheck, Check, ChevronLeft, ChevronRight, Mail, RefreshCw } from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx';
import './notifications.css';
function EmailPreference({ initial, onChanged }) {
  const [email, setEmail] = useState(initial.email),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function change(value) {
    setBusy(true);
    setError('');
    try {
      const result = await api('/notifications/preferences', {
        method: 'PATCH',
        body: { email: value },
      });
      setEmail(result.email);
      onChanged();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="notification-preferences">
      <div>
        <Mail size={18} />
        <div>
          <h2>Email notifications</h2>
          <p>
            {initial.emailAvailable
              ? 'Also send future updates to your account email.'
              : 'Email delivery is not enabled by the administrator. In-app notifications still work.'}
          </p>
        </div>
      </div>
      <label>
        <input
          type="checkbox"
          checked={email}
          disabled={busy || (!initial.emailAvailable && !email)}
          onChange={(event) => change(event.target.checked)}
        />
        Send me email updates
      </label>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function NotificationsPage() {
  const admin = useAuth().user.role === 'ADMIN';
  const [page, setPage] = useState(1),
    [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const resource = useResource('/notifications?page=' + page),
    preferences = useResource('/notifications/preferences'),
    refresh = resource.refresh;
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  async function read(id) {
    if (busy) return;
    setBusy(id);
    setError('');
    try {
      await api(id === 'all' ? '/notifications/read-all' : '/notifications/' + id + '/read', {
        method: id === 'all' ? 'POST' : 'PATCH',
      });
      refresh();
      window.dispatchEvent(new Event('notifications-changed'));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }
  const data = resource.data;
  return (
    <div className="notifications-page">
      {admin ? (
        <AdminPageHeader
          title="Notifications"
          description="Payment, connection and subscription updates in one place."
          icon={Bell}
        >
          <Button disabled={resource.loading} onClick={refresh}>
            <RefreshCw size={14} />
            Refresh notifications
          </Button>
          <Button disabled={Boolean(busy) || !data?.unread} onClick={() => read('all')}>
            <CheckCheck size={15} />
            Mark all read
          </Button>{' '}
        </AdminPageHeader>
      ) : (
        <header>
          <div>
            <p className="eyebrow">UPDATES</p>
            <h1>Notifications</h1>
            <p>Payment, connection and subscription updates in one place.</p>
          </div>
          <div>
            <Button disabled={resource.loading} onClick={refresh}>
              <RefreshCw size={14} />
              Refresh notifications
            </Button>
            <Button disabled={Boolean(busy) || !data?.unread} onClick={() => read('all')}>
              <CheckCheck size={15} />
              Mark all read
            </Button>
          </div>
        </header>
      )}

      {preferences.data && (
        <EmailPreference
          key={JSON.stringify(preferences.data)}
          initial={preferences.data}
          onChanged={preferences.refresh}
        />
      )}
      {preferences.error && (
        <p className="notice">
          Unable to load email preferences.{' '}
          <Button onClick={preferences.refresh}>Retry preferences</Button>
        </p>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {resource.loading && !data ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={refresh} />
      ) : !data?.notifications.length ? (
        <EmptyState
          title="No notifications yet"
          description="New payment and subscription updates will appear here."
        />
      ) : (
        <>
          <p className="notification-count">
            {data.unread} unread · {data.total} total
          </p>
          <div className="notification-list">
            {data.notifications.map((item) => (
              <article key={item.id} className={item.readAt ? '' : 'is-unread'}>
                <div className="notification-symbol">
                  <Bell size={18} />
                </div>
                <div className="notification-content">
                  <div>
                    <h2>{item.title}</h2>
                    {!item.readAt && <span className="notification-new">New</span>}
                  </div>
                  <p>{item.message}</p>
                  <time dateTime={new Date(item.createdAt).toISOString()}>
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                  <div className="notification-actions">
                    <Link
                      to={item.path}
                      onClick={() => {
                        if (!item.readAt) void read(item.id);
                      }}
                    >
                      View details →
                    </Link>
                    {!item.readAt && (
                      <Button
                        busy={busy === item.id}
                        disabled={Boolean(busy)}
                        onClick={() => read(item.id)}
                      >
                        <Check size={13} />
                        Mark read
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <footer>
            <p>
              Page {page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}
            </p>
            <div>
              <Button
                aria-label="Previous notifications page"
                disabled={page <= 1 || resource.loading}
                onClick={() => setPage((value) => value - 1)}
              >
                <ChevronLeft size={15} />
              </Button>
              <Button
                aria-label="Next notifications page"
                disabled={page * data.pageSize >= data.total || resource.loading}
                onClick={() => setPage((value) => value + 1)}
              >
                <ChevronRight size={15} />
              </Button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
