import { publishPortalEvent, subscribePortalEvents } from '../../lib/portalEvents.js';
import { captureReferral, referralInput, clearReferral } from './referralAttribution.js';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { api, setCsrfToken } from '../../lib/api.js';
import { AuthContext } from './AuthContext.js';
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(null),
    [revision, setRevision] = useState(0);
  const epoch = useRef(0);
  useEffect(() => {
    const generation = epoch.current;
    captureReferral();
    const controller = new AbortController();
    api('/auth/session', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted && generation === epoch.current) {
          setCsrfToken(result.csrfToken);
          setUser(result.user);
          setError(null);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted && generation === epoch.current) setError(reason);
      })
      .finally(() => {
        if (!controller.signal.aborted && generation === epoch.current) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    const expired = () => {
      setCsrfToken(null);
      epoch.current++;
      setUser(null);
      setError(null);
      setLoading(false);
      publishPortalEvent('SIGNED_OUT');
    };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  useEffect(
    () =>
      subscribePortalEvents((type) => {
        if (type === 'SIGNED_OUT') {
          epoch.current++;
          setCsrfToken(null);
          setUser(null);
          setError(null);
          setLoading(false);
        } else if (type === 'PROFILE_CHANGED') {
          setRevision((value) => value + 1);
        } else if (type === 'SIGNED_IN') {
          epoch.current++;
          setCsrfToken(null);
          setUser(null);
          setLoading(true);
          setRevision((value) => value + 1);
        }
      }),
    [],
  );
  const authenticate = useCallback(async (mode, input) => {
    const body = ['register', 'google'].includes(mode) ? { ...input, ...referralInput() } : input;
    const result = await api(`/auth/${mode}`, { method: 'POST', body });
    if (result.verificationRequired) return result;
    if (mode === 'google' || mode === 'register/verify') clearReferral();
    setCsrfToken(result.csrfToken);
    epoch.current++;
    setUser(result.user);
    publishPortalEvent('SIGNED_IN');
    return result.user;
  }, []);
  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    epoch.current++;
    setCsrfToken(null);
    setUser(null);
    publishPortalEvent('SIGNED_OUT');
  }, []);
  const updateProfile = useCallback(async (input) => {
    const result = await api('/auth/profile', { method: 'PATCH', body: input });
    setUser(result.user);
    publishPortalEvent('PROFILE_CHANGED');
  }, []);
  const retry = useCallback(() => {
    setLoading(true);
    setRevision((value) => value + 1);
  }, []);
  const value = useMemo(
    () => ({ user, loading, error, authenticate, logout, updateProfile, retry }),
    [user, loading, error, authenticate, logout, updateProfile, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
