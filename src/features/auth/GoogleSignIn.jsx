import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { useAuth } from './useAuth.js';
import { loadGoogleIdentity } from './googleIdentity.js';
import { Button } from '../../components/ui/Button.jsx';
export function GoogleSignIn({ disabled, onBusyChange, onSuccess }) {
  const { authenticate } = useAuth();
  const target = useRef(null),
    locked = useRef(false);
  const [status, setStatus] = useState('loading'),
    [revision, setRevision] = useState(0),
    [pending, setPending] = useState(null),
    [error, setError] = useState('');
  const signIn = useCallback(
    async (credential, password) => {
      if (locked.current) return;
      if (!credential) {
        setError('Google did not return a sign-in credential. Please try again.');
        return;
      }
      locked.current = true;
      onBusyChange(true);
      setError('');
      try {
        const user = await authenticate('google', {
          credential,
          ...(password ? { password } : {}),
        });
        setPending(null);
        onSuccess(user);
      } catch (reason) {
        if (reason.code === 'GOOGLE_LINK_REQUIRED') setPending(credential);
        if (reason.code === 'GOOGLE_CHALLENGE_EXPIRED') {
          setPending(null);
          setStatus('error');
        }
        setError(reason.message);
      } finally {
        locked.current = false;
        onBusyChange(false);
      }
    },
    [authenticate, onBusyChange, onSuccess],
  );
  const handleCredential = useEffectEvent((credential) => void signIn(credential));
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const slot = target.current;
    const buttonHost = document.createElement('div');
    slot.replaceChildren(buttonHost);
    // Download the SDK while the server creates a fresh, single-use challenge.
    const identity = loadGoogleIdentity().then(
      (google) => ({ google }),
      (error) => ({ error }),
    );
    async function setup() {
      try {
        const options = await api('/auth/google/challenge', { signal: controller.signal });
        if (cancelled) return;
        if (!options.clientId) {
          setStatus('disabled');
          return;
        }
        const loaded = await identity;
        if (loaded.error) throw loaded.error;
        const google = loaded.google;
        if (cancelled) return;
        google.initialize({
          client_id: options.clientId,
          nonce: options.nonce,
          auto_select: false,
          ux_mode: 'popup',
          callback: (response) => {
            if (!cancelled) handleCredential(response.credential);
          },
        });

        google.renderButton(buttonHost, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: Math.max(200, Math.min(360, target.current.clientWidth || 320)),
        });
        setStatus('ready');
      } catch (reason) {
        if (!cancelled && reason.name !== 'AbortError') {
          setStatus('error');
          setError(reason.message);
        }
      }
    }
    void setup();
    return () => {
      cancelled = true;
      controller.abort();
      buttonHost.remove();
    };
  }, [revision]);
  if (status === 'disabled') return null;
  function retry() {
    setPending(null);
    setError('');
    setStatus('loading');
    setRevision((r) => r + 1);
  }
  return (
    <section className="mt-6 border-t border-line pt-6" aria-label="Google sign-in">
      <p className="mb-4 text-center text-xs text-muted">Or continue with your Google account</p>
      <div className="relative min-h-11" aria-busy={status === 'loading'}>
        <div
          ref={target}
          inert={status !== 'ready' || disabled || Boolean(pending)}
          className={`${status === 'loading' ? 'invisible' : ''} flex min-h-11 justify-center ${disabled || pending ? 'opacity-50' : ''}`}
        />
        {status === 'loading' && (
          <span className="sr-only" role="status">
            Preparing Google sign-in
          </span>
        )}
      </div>
      {pending && (
        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const password = new FormData(event.currentTarget).get('password');
            void signIn(pending, password);
          }}
        >
          <p className="text-xs leading-6 text-muted">
            An account with this email already exists. Enter its current NEXA password once to
            connect Google and keep your subscriptions.
          </p>
          <label className="field">
            Current NEXA password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={1}
              maxLength={128}
              disabled={disabled}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="primary" busy={disabled}>
              Connect Google account
            </Button>
            <Button disabled={disabled} onClick={retry}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-rose-300">
          {error}
        </p>
      )}
      {status === 'error' && (
        <Button className="mt-3" disabled={disabled} onClick={retry}>
          Retry Google sign-in
        </Button>
      )}
    </section>
  );
}
