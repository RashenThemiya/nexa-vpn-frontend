import { useEffect } from 'react';
import { useResource } from '../../hooks/useResource.js';
import { usePollWhile } from '../../hooks/usePollWhile.js';
export function useSubscriptionUsage(subscription) {
  const live = subscription?.mode === 'xui';
  const resource = useResource(live ? `/subscriptions/${subscription.id}/usage` : null);
  usePollWhile(live, resource.refresh, 20000);
  const refresh = resource.refresh,
    version = subscription?.connectionVersion || 0;
  useEffect(() => {
    if (live) refresh();
  }, [live, version, refresh]);
  const data =
    resource.error && resource.data?.updatedAt != null
      ? {
          ...resource.data,
          status: 'stale',
          message: 'Connection interrupted. Showing the last received counters.',
        }
      : resource.data;
  return { ...resource, data };
}
