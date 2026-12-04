import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { useAuth } from './useAuth.js';
export function RegistrationVerification({ registration, onSuccess, onBusyChange, onBack }) {
  const { authenticate } = useAuth();
  const locked = useRef(false);
  const [details, setDetails] = useState(registration);
  const [time, setTime] = useState(() => Date.now());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const wait = Math.max(0, Math.ceil((details.resendAfter - time) / 1000));
  const expired = time >= details.expiresAt;
  async function perform(resend) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      if (resend) {
        const result = await api('/auth/register/resend', { method: 'POST' });
        setDetails(result);
        setTime(Date.now());
        setCode('');
        setNotice('A new code has been sent. Use the latest code.');
      } else {
        const user = await authenticate('register/verify', { code });
        onSuccess(user);
      }
    } catch (reason) {
      setError(reason.message);
    } finally {
      locked.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  return (
    <div className="auth-verification">
      <p className="auth-verification-address">
        Enter the 6-digit code sent to <strong>{details.email}</strong>. Check your spam folder too.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void perform(false);
        }}
      >
        <div className="auth-field">
          <label htmlFor="registration-code">Verification code</label>
          <div className="auth-input-wrap">
            <input
              id="registration-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              minLength={6}
              required
              value={code}
              disabled={busy || expired}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              placeholder="000000"
              aria-describedby="registration-code-hint"
            />
          </div>
        </div>
        <p id="registration-code-hint" className="auth-hint">
          {expired
            ? 'This code has expired. Go back and register again.'
            : 'The code expires in 10 minutes. Never share it.'}
        </p>
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="auth-hint">
            {notice}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          className="auth-submit"
          busy={busy}
          disabled={busy || expired || code.length !== 6}
        >
          Verify email
        </Button>
      </form>
      <div className="auth-verification-actions">
        <button
          type="button"
          disabled={busy || expired || wait > 0}
          onClick={() => void perform(true)}
        >
          {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        </button>
        <button type="button" disabled={busy} onClick={onBack}>
          Change email
        </button>
      </div>
    </div>
  );
}
