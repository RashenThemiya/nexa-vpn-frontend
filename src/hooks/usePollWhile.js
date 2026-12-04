import { useEffect } from 'react';
export function usePollWhile(enabled, refresh, intervalMs = 5000) {
  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => {
      if (!document.hidden && navigator.onLine) refresh();
    };
    const timer = setInterval(tick, intervalMs);
    window.addEventListener('online', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', tick);
      window.removeEventListener('focus', tick);
    };
  }, [enabled, refresh, intervalMs]);
}
