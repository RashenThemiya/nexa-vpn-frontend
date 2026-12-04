import { useCallback, useEffect, useState } from 'react';
import { subscribePortalEvents } from '../lib/portalEvents.js';
import { api } from '../lib/api.js';
export function useResource(path) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ key: null, path: null, data: null, error: null });
  const key = `${path}:${revision}`;
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, path, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState((previous) => ({
            key,
            path,
            data: previous.path === path ? previous.data : null,
            error,
          }));
      });
    return () => controller.abort();
  }, [path, key]);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(
    () =>
      subscribePortalEvents((type) => {
        if (type === 'DATA_CHANGED' && path) refresh();
      }),
    [path, refresh],
  );
  return {
    data: state.path === path ? state.data : null,
    error: state.path === path ? state.error : null,
    loading: Boolean(path) && state.key !== key,
    refresh,
  };
}
