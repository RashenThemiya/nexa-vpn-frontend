import { RegistrationVerification } from './RegistrationVerification.jsx';
import { GoogleSignIn } from './GoogleSignIn.jsx';
import { useState, useRef, useCallback } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  ShieldCheck,
  Layers3,
  Activity,
  KeyRound,
} from 'lucide-react';
import { useAuth } from './useAuth.js';
import { Brand } from '../../components/layout/Brand.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { destinationAfterLogin } from './authRouting.js';
import './auth.css';
function AuthScreen({ mode }) {
  const { user, authenticate } = useAuth();
  const navigate = useNavigate(),
    location = useLocation(),
    locked = useRef(false);
  const [showPassword, setShowPassword] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [verification, setVerification] = useState(null);
  const registering = mode === 'register';
  const googleSuccess = useCallback(
    (signedInUser) => {
      navigate(
        destinationAfterLogin(
          signedInUser,
          location.state?.from
            ? location.state.from.pathname +
                (location.state.from.search || '') +
                (location.state.from.hash || '')
            : undefined,
        ),
        {
          replace: true,
        },
      );
    },
    [navigate, location.state],
  );
  if (user)
    return (
      <Navigate
        to={destinationAfterLogin(
          user,
          location.state?.from
            ? location.state.from.pathname +
                (location.state.from.search || '') +
                (location.state.from.hash || '')
            : undefined,
        )}
        replace
      />
    );
  async function submit(event) {
    event.preventDefault();
    if (locked.current || busy) return;
    const fields = new FormData(event.currentTarget);
    const body = { email: fields.get('email').trim(), password: fields.get('password') };
    if (registering && body.password !== fields.get('confirmation')) {
      setError('Passwords do not match.');
      return;
    }
    if (registering) body.name = fields.get('name').trim();
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const signedInUser = await authenticate(mode, body);
      if (signedInUser.verificationRequired) setVerification(signedInUser);
      else googleSuccess(signedInUser);
    } catch (reason) {
      setError(reason.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const destination = registering ? '/login' : '/register';
  function guardNavigation(event) {
    if (busy) event.preventDefault();
  }
  return (
    <main className="nexa-auth">
      <header className="auth-topbar">
        <Brand />
        <span className="auth-topbar-label">YOUR NEXA ACCOUNT</span>
      </header>
      <div className="auth-shell">
        <section className="auth-visual" aria-labelledby="auth-introduction">
          <p className="auth-eyebrow">
            <span /> A LITTLE MORE CONNECTED
          </p>
          <p className="auth-hero-title" id="auth-introduction">
            Your connection,
            <br />
            <span>all in one place.</span>
          </p>
          <p className="auth-intro">
            Your packages, data usage and VPN configs. One account to keep everything together.
          </p>
          <div className="auth-orbit" aria-hidden="true">
            <div className="auth-orbit-ring auth-orbit-ring-outer" />
            <div className="auth-orbit-ring auth-orbit-ring-inner" />
            <div className="auth-orbit-line" />
            <div className="auth-orbit-core">
              <ShieldCheck size={42} strokeWidth={1.5} />
            </div>
            <span className="auth-orbit-node auth-orbit-node-one">
              <Layers3 size={21} />
            </span>
            <span className="auth-orbit-node auth-orbit-node-two">
              <Activity size={21} />
            </span>
            <span className="auth-orbit-node auth-orbit-node-three">
              <KeyRound size={21} />
            </span>
            <span className="auth-orbit-dot auth-orbit-dot-one" />
            <span className="auth-orbit-dot auth-orbit-dot-two" />
          </div>
          <div className="auth-benefits">
            <span>
              <Layers3 size={16} /> Your packages
            </span>
            <span>
              <Activity size={16} /> Your usage
            </span>
            <span>
              <KeyRound size={16} /> Your configs
            </span>
          </div>
        </section>
        <section className="auth-panel" aria-labelledby="auth-title">
          <nav className="auth-tabs" aria-label="Account access">
            <Link
              to="/login"
              state={location.state}
              aria-current={!registering ? 'page' : undefined}
              aria-disabled={busy}
              onClick={guardNavigation}
              tabIndex={busy ? -1 : undefined}
            >
              Login
            </Link>
            <Link
              to="/register"
              state={location.state}
              aria-current={registering ? 'page' : undefined}
              aria-disabled={busy}
              onClick={guardNavigation}
              tabIndex={busy ? -1 : undefined}
            >
              Register
            </Link>
          </nav>
          <div className="auth-form-heading">
            <span className="auth-form-symbol">
              <UserRound size={19} />
            </span>
            <h1 id="auth-title">
              {verification
                ? 'Verify your email'
                : registering
                  ? 'Create your account'
                  : 'Welcome back.'}
            </h1>
            <p>
              {verification
                ? 'One last step to secure your account.'
                : registering
                  ? 'A few details, and you are ready to get started.'
                  : 'Sign in to manage your connection.'}
            </p>
          </div>
          {verification ? (
            <RegistrationVerification
              registration={verification}
              onSuccess={googleSuccess}
              onBusyChange={setBusy}
              onBack={() => {
                setVerification(null);
                setError('');
              }}
            />
          ) : (
            <>
              <form
                onSubmit={submit}
                className="auth-form"
                onInput={() => {
                  if (error) setError('');
                }}
              >
                <fieldset disabled={busy} className="auth-fields">
                  {registering && (
                    <div className="auth-field">
                      <label htmlFor="auth-name">Your name</label>
                      <div className="auth-input-wrap">
                        <UserRound size={17} aria-hidden="true" />
                        <input
                          id="auth-name"
                          name="name"
                          autoComplete="name"
                          required
                          maxLength={60}
                          placeholder="Your full name"
                        />
                      </div>
                    </div>
                  )}
                  <div className="auth-field">
                    <label htmlFor="auth-email">Email address</label>
                    <div className="auth-input-wrap">
                      <Mail size={17} aria-hidden="true" />
                      <input
                        id="auth-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        required
                        maxLength={254}
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="auth-password">Password</label>
                      {!registering && (
                        <Link
                          to="/forgot-password"
                          onClick={guardNavigation}
                          aria-disabled={busy}
                          tabIndex={busy ? -1 : undefined}
                        >
                          Forgot password?
                        </Link>
                      )}
                    </div>
                    <div className="auth-input-wrap auth-password-wrap">
                      <LockKeyhole size={17} aria-hidden="true" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete={registering ? 'new-password' : 'current-password'}
                        required
                        minLength={registering ? 12 : 1}
                        maxLength={128}
                        placeholder={registering ? 'At least 12 characters' : 'Enter your password'}
                        aria-describedby={registering ? 'auth-password-hint' : undefined}
                      />
                      <button
                        type="button"
                        className="auth-password-toggle"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-controls={
                          registering ? 'auth-password auth-confirmation' : 'auth-password'
                        }
                        aria-pressed={showPassword}
                        disabled={busy}
                        onClick={() => setShowPassword((value) => !value)}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {registering && (
                      <p id="auth-password-hint" className="auth-hint">
                        Use at least 12 characters for your password.
                      </p>
                    )}
                  </div>
                  {registering && (
                    <div className="auth-field">
                      <label htmlFor="auth-confirmation">Confirm password</label>
                      <div className="auth-input-wrap">
                        <LockKeyhole size={17} aria-hidden="true" />
                        <input
                          id="auth-confirmation"
                          name="confirmation"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          maxLength={128}
                          placeholder="Enter your password again"
                        />
                      </div>
                    </div>
                  )}
                </fieldset>
                {error && (
                  <p role="alert" className="auth-error">
                    {error}
                  </p>
                )}
                <Button type="submit" variant="primary" busy={busy} className="auth-submit">
                  {busy ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}
                  <ArrowRight size={17} />
                </Button>
              </form>
              <div className="auth-google">
                <GoogleSignIn disabled={busy} onBusyChange={setBusy} onSuccess={googleSuccess} />
              </div>
              <p className="auth-switch">
                {registering ? 'Already have an account?' : 'New to NEXA?'}{' '}
                <Link
                  to={destination}
                  state={location.state}
                  onClick={guardNavigation}
                  aria-disabled={busy}
                  tabIndex={busy ? -1 : undefined}
                >
                  {registering ? 'Sign in' : 'Create an account'}
                </Link>
              </p>
            </>
          )}
        </section>
      </div>
      <footer className="auth-footer">
        <span>NEXA VPN</span>
        <span>Your account. Your connection.</span>
      </footer>
    </main>
  );
}
export function AuthPage() {
  const location = useLocation();
  const mode = location.pathname === '/register' ? 'register' : 'login';
  return <AuthScreen key={mode} mode={mode} />;
}
