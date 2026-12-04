import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api.js';
import { Brand } from '../../components/layout/Brand.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function PasswordRecoveryPage({ reset = false }) {
  const [visible, setVisible] = useState({});
  const [token] = useState(
      () => new URLSearchParams(window.location.hash.slice(1)).get('token') || '',
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    if (reset && form.get('password') !== form.get('confirmation')) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api(reset ? '/auth/reset-password' : '/auth/forgot-password', {
        method: 'POST',
        body: reset ? { token, password: form.get('password') } : { email: form.get('email') },
      });
      if (reset) {
        window.history.replaceState(null, '', window.location.pathname);
        window.dispatchEvent(new Event('session-expired'));
      }
      setMessage(result.message);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  const invalid = reset && !/^[a-f0-9]{64}$/.test(token);
  return (
    <main className="customer-recovery mx-auto flex min-h-screen max-w-md flex-col justify-center gap-8 px-5 py-12">
      <Brand />
      <Card>
        <h1 className="text-2xl font-semibold">
          {reset ? 'Set a new password' : 'Forgot your password?'}
        </h1>
        <p className="my-5 text-sm leading-6 text-muted">
          {reset
            ? 'Choose a password with at least 12 characters. Your existing sessions will be signed out.'
            : 'Enter your account email and we will send you a reset link.'}
        </p>
        {message ? (
          <p role="status" className="notice">
            {message}
          </p>
        ) : invalid ? (
          <p role="alert" className="text-rose-300">
            This link is incomplete. Request a new password reset link.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <fieldset disabled={busy} className="space-y-5">
              {reset ? (
                <>
                  {[
                    ['password', 'New password'],
                    ['confirmation', 'Confirm password'],
                  ].map(([name, label]) => (
                    <div key={name} className="space-y-2">
                      <label className="field">
                        {label}
                        <input
                          name={name}
                          type={visible[name] ? 'text' : 'password'}
                          autoComplete="new-password"
                          minLength={12}
                          maxLength={128}
                          required
                        />
                      </label>
                      <button
                        type="button"
                        aria-pressed={Boolean(visible[name])}
                        onClick={() => setVisible((old) => ({ ...old, [name]: !old[name] }))}
                        className="text-xs text-violet-300"
                      >
                        {visible[name] ? 'Hide' : 'Show'} {label.toLowerCase()}
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                <label className="field">
                  Email address
                  <input name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
              )}
            </fieldset>
            {error && (
              <p role="alert" className="text-sm text-rose-300">
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" busy={busy}>
              {reset ? 'Update password' : 'Send reset link'}
            </Button>
          </form>
        )}
        <div className="mt-6 flex justify-between text-sm text-violet-300">
          <Link to="/login">Back to sign in</Link>
          {reset && <Link to="/forgot-password">Request a new link</Link>}
        </div>
      </Card>
    </main>
  );
}
