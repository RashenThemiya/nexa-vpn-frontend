const key = 'nexa-referral';
export function captureReferral() {
  try {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (/^[a-f0-9]{20}$/.test(code || ''))
      sessionStorage.setItem(key, JSON.stringify({ code, expires: Date.now() + 30 * 86400000 }));
  } catch {
    /* Storage may be disabled. */
  }
}
export function referralInput() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null');
    return value?.expires > Date.now() && /^[a-f0-9]{20}$/.test(value.code)
      ? { referralCode: value.code }
      : {};
  } catch {
    return {};
  }
}
export function clearReferral() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage may be disabled. */
  }
}
