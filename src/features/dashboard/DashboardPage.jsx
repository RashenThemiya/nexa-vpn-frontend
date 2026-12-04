import './subscription-dashboard.css';
import { NewCustomerDashboard } from './NewCustomerDashboard.jsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useSubscriptionUsage } from '../subscriptions/useSubscriptionUsage.js';
import { useResource } from '../../hooks/useResource.js';
import { PageHeading } from '../../components/ui/PageHeading.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
import { SubscriptionSelect } from '../subscriptions/SubscriptionSelect.jsx';
import { ConnectionCard } from '../subscriptions/ConnectionCard.jsx';
import { UsageCard } from '../subscriptions/UsageCard.jsx';
export function DashboardPage() {
  const resource = useResource('/subscriptions'),
    [selected, setSelected] = useState('');
  const subscriptions = resource.data?.subscriptions || [],
    sub = subscriptions.find((s) => s.id === selected) || subscriptions[0];
  const usage = useSubscriptionUsage(sub);
  const migrating = subscriptions.some((row) => row.migrating),
    refresh = resource.refresh;
  useEffect(() => {
    const timer = setInterval(
      () => {
        if (!document.hidden) refresh();
      },
      migrating ? 3000 : 30000,
    );
    return () => clearInterval(timer);
  }, [refresh, migrating]);
  return (
    <>
      {sub && (
        <PageHeading
          title="Your connection, at a glance"
          action={
            <Link className="link-button" to="/packages">
              Buy a package
            </Link>
          }
        />
      )}
      {resource.loading && !resource.data ? (
        <LoadingState />
      ) : resource.error ? (
        <ErrorState error={resource.error} onRetry={resource.refresh} />
      ) : !sub ? (
        <NewCustomerDashboard />
      ) : (
        <>
          <SubscriptionSelect subscriptions={subscriptions} value={sub.id} onChange={setSelected} />
          <div className="customer-essential-subscription">
            <ConnectionCard
              key={`${sub.id}:${sub.serverId}:${sub.connectionVersion || 0}`}
              subscription={sub}
            />
            <UsageCard subscription={sub} resource={usage} />
          </div>
        </>
      )}
    </>
  );
}
