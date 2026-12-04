import { ApiError, apiOrigin, apiCredentials } from '../../lib/api.js';
export async function loadReceipt(orderId, signal, source = 'orders') {
  let response;
  try {
    response = await fetch(
      `${apiOrigin}/api/${source === 'wallet' ? 'admin/wallet/topups' : 'orders'}/${encodeURIComponent(orderId)}/receipt`,
      {
        credentials: apiCredentials,
        signal,
        headers: { Accept: 'image/png,image/jpeg,application/pdf' },
      },
    );
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to load the receipt. Check your connection and retry.',
      0,
      'NETWORK_ERROR',
    );
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('session-expired'));
    const data = await response.json().catch(() => null);
    throw new ApiError(
      data?.error?.message || 'This receipt could not be loaded.',
      response.status,
      data?.error?.code,
    );
  }
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (!['image/png', 'image/jpeg', 'application/pdf'].includes(type))
    throw new ApiError('This file type cannot be previewed.', 415, 'UNSUPPORTED_RECEIPT');
  const blob = await response.blob();
  if (blob.size > 5 * 1024 * 1024)
    throw new ApiError('This receipt is too large to preview.', 413, 'RECEIPT_TOO_LARGE');
  return new Blob([blob], { type });
}
