export const accessLabels = {
  ALL: 'All packages',
  ACTIVE: 'Active',
  SUSPENDED: 'Deactivated',
  EXPIRED: 'Expired',
  ARCHIVED: 'Archived',
  MIGRATING: 'Migrating',
  EXHAUSTED: 'Data exhausted',
  UNVERIFIED: 'Usage not saved',
  UPDATING: 'Updating access',
};
export const isPending = (state) => ['QUEUED', 'RUNNING', 'RETRY'].includes(state);
export function subscriptionStatus(sub, now) {
  if (sub.status) return sub.status;
  if (sub.archivedAt) return 'ARCHIVED';
  if (sub.migrating) return 'MIGRATING';
  if (isPending(sub.control?.state)) return 'UPDATING';
  if (sub.suspended) return 'SUSPENDED';
  if (sub.expiresAt <= now) return 'EXPIRED';
  if (sub.usage?.remainingBytes === 0) return 'EXHAUSTED';
  if (sub.mode === 'xui' && !sub.usage?.updatedAt) return 'UNVERIFIED';
  return 'ACTIVE';
}
export const savedBytes = (value) =>
  Number.isFinite(value)
    ? (value / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' GB'
    : 'Not saved';
