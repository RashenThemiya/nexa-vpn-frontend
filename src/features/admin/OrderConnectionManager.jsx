import { Select } from '../../components/ui/Select.jsx';
import { usePollWhile } from '../../hooks/usePollWhile.js';
import { useResource } from '../../hooks/useResource.js';
import { MigrationPanel } from './MigrationPanel.jsx';
function ApprovedConnection({ order }) {
  const resource = useResource(
    '/admin/customers/' +
      encodeURIComponent(order.userId) +
      '?subscriptionId=' +
      encodeURIComponent(order.subscriptionId),
  );
  const servers = useResource('/admin/servers');
  const subscription = resource.data?.subscriptions?.[0];
  usePollWhile(Boolean(subscription?.migrating), resource.refresh, 3000);
  if (resource.error)
    return <p role="alert">{resource.error.message || 'Could not load connection.'}</p>;
  if (!subscription)
    return (
      <p>
        {resource.loading
          ? 'Loading current connection...'
          : 'Linked subscription is unavailable. Refresh customer details and try again.'}
      </p>
    );
  if (subscription.mode !== 'xui') return <p>This subscription has no live VPN connection.</p>;
  return (
    <>
      <MigrationPanel
        customerId={order.userId}
        subscription={subscription}
        onChanged={resource.refresh}
        currentServerName={
          servers.data?.servers?.find((server) => server.id === subscription.serverId)?.name ||
          subscription.serverId
        }
        selectionFirst
      />
    </>
  );
}
export function OrderConnectionManager({ order, busy, connectionId, onSelect }) {
  const resource = useResource('/admin/orders/' + encodeURIComponent(order.id) + '/connections');
  const editable = resource.data?.editable;
  const assigned = resource.data?.connections?.find(
    (connection) => connection.id === order.connectionId,
  );
  return (
    <section className="payment-review-package">
      <h3>VPN server / connection</h3>
      {resource.error && (
        <p role="alert">
          Could not load server choices.{' '}
          <button type="button" onClick={resource.refresh}>
            Retry
          </button>
        </p>
      )}
      {editable && (
        <div className="field">
          <span>Activation server</span>
          <Select
            label="Activation server"
            indicator="radio"
            value={connectionId}
            disabled={busy}
            onChange={onSelect}
            options={[
              {
                value: '',
                label: assigned?.name || 'Assigned server',
                description:
                  'Current server' +
                  (assigned
                    ? ' / Inbound ' +
                      assigned.inboundId +
                      (assigned.packageProfileId ? ' / Package #' + assigned.packageProfileId : '')
                    : ''),
              },
              ...resource.data.connections
                .filter((row) => row.id !== order.connectionId)
                .map((row) => ({
                  value: row.id,
                  label: row.name,
                  description:
                    'Inbound ' +
                    row.inboundId +
                    (row.packageProfileId ? ' / Package #' + row.packageProfileId : '') +
                    (row.full ? ' / Full' : '') +
                    (!row.acceptingOrders ? ' / Paused' : ''),
                  disabled: !row.acceptingOrders || (row.full && row.serverId !== order.serverId),
                })),
            ]}
          />
          <span>The selected server is applied when you approve payment.</span>
        </div>
      )}
      {resource.loading && <p>Loading server choices...</p>}
      {!resource.loading && !editable && order.status === 'PENDING' && (
        <p>
          Renewals keep the existing connection. Once activation starts, use subscription migration
          to change servers.
        </p>
      )}
      {order.status === 'APPROVED' && order.subscriptionId && order.userId && (
        <ApprovedConnection order={order} />
      )}
    </section>
  );
}
