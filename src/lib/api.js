import { publishPortalEvent } from './portalEvents.js';
export const apiOrigin = import.meta.env.VITE_API_ORIGIN || '';
export const apiCredentials = apiOrigin ? 'include' : 'same-origin';
let csrfToken = null;
export const setCsrfToken = (token) => {
  csrfToken = token;
};
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export async function api(path, { method = 'GET', body, signal, timeoutMs = 30000 } = {}) {
  const headers = { Accept: 'application/json' };
  const multipart = body instanceof FormData;
  if (body && !multipart) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const deadline = AbortSignal.timeout(timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  let response;
  let data;
  try {
    response = await fetch(`${apiOrigin}/api${path}`, {
      method,
      headers,
      body: body ? (multipart ? body : JSON.stringify(body)) : undefined,
      credentials: apiCredentials,
      signal: requestSignal,
    });
    if (response.status !== 204)
      data = await response.json().catch((error) => {
        if (requestSignal.aborted) throw error;
        return null;
      });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (deadline.aborted)
      throw new ApiError(
        'The server took too long to respond. Check the result before retrying a payment.',
        0,
        'REQUEST_TIMEOUT',
      );
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to reach the server. Check your connection and retry.',
      0,
      'NETWORK_ERROR',
    );
  }
  if (response.ok && method !== 'GET' && !path.startsWith('/auth/'))
    publishPortalEvent('DATA_CHANGED');
  if (response.status === 204) return null;
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/'))
      window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(
      data?.error?.message || 'The request could not be completed.',
      response.status,
      data?.error?.code,
    );
  }
  if (data === null)
    throw new ApiError(
      'The server returned an invalid response.',
      response.status,
      'INVALID_RESPONSE',
    );
  return data;
}
