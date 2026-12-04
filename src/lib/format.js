export const formatMoney = (value) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    maximumFractionDigits: 0,
  }).format(value);
export const formatDate = (value) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(value),
  );
export const daysRemaining = (expiresAt, now = Date.now()) =>
  Math.max(0, Math.ceil((expiresAt - now) / 86400000));
export const usagePercent = (used, total) =>
  used == null || total <= 0 ? null : Math.min(100, Math.max(0, (used / total) * 100));
export const paymentLabel = (method) =>
  ({ WALLET: 'Wallet', BANK_TRANSFER: 'Bank transfer', MOBILE_RELOAD: 'Mobile reload' })[method] ||
  method;
export function formatData(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 MB';
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export const formatWalletMoney = (value) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
