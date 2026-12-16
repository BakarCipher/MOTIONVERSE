import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowUpRight, Orbit } from 'lucide-react';
import { send } from '../api';
import { defaults } from '../shared';
import { SceneView, Eyebrow, ErrorMessage, useAuth } from '../components/UI';
export default function Auth() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const isRegister = pathname === '/register',
    isForgot = pathname === '/forgot-password',
    isReset = pathname === '/reset-password';
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      if (isReset) data.token = params.get('token') ?? '';
      const result = await send(
        `/auth/${isRegister ? 'register' : isForgot ? 'forgot' : isReset ? 'reset' : 'login'}`,
        data,
      );
      if (isForgot) setMessage(result.message);
      else if (isReset) setMessage('Password updated. You can now sign in.');
      else {
        await refresh();
        navigate('/workspace');
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  if (user && !isReset) return <Navigate to="/workspace" replace />;
  return (
    <div className="auth-page">
      <div className="auth-art">
        <SceneView config={{ ...defaults, geometry: 'icosahedron', color: '#C084FC' }} />
        <div className="auth-art-copy">
          <Eyebrow>A SPACE FOR YOUR CURIOSITY</Eyebrow>
          <h2>
            Ideas don’t have
            <br />
            <em>dimensions. Yet.</em>
          </h2>
          <p>Make something only you could imagine.</p>
        </div>
      </div>
      <div className="auth-form-wrap">
        <Orbit className="auth-symbol" size={32} />
        <Eyebrow>YOUR NEXT DIMENSION</Eyebrow>
        <h1>
          {isRegister
            ? 'Begin your exploration.'
            : isForgot
              ? 'Find your way back.'
              : isReset
                ? 'A fresh start.'
                : 'Welcome back.'}
        </h1>
        <p>
          {isRegister
            ? 'Create an account to save your experiments and keep exploring.'
            : isForgot
              ? 'We’ll send you a secure password reset link.'
              : isReset
                ? 'Choose a new password with at least 12 characters.'
                : 'Your worlds and experiments are waiting for you.'}
        </p>
        {message ? (
          <div className="confirmation">
            <p role="status">{message}</p>
            <Link className="button" to="/login">
              Back to sign in
              <ArrowUpRight size={16} />
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            {isRegister && (
              <label>
                Your name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Your name"
                />
              </label>
            )}
            {!isReset && (
              <label>
                Email address
                <input
                  name="email"
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
            )}
            {!isForgot && (
              <label>
                Password
                <div className="password-field">
                  <input
                    name="password"
                    required
                    type={visible ? 'text' : 'password'}
                    minLength={isRegister || isReset ? 12 : 1}
                    maxLength={128}
                    autoComplete={isRegister || isReset ? 'new-password' : 'current-password'}
                    placeholder={isRegister || isReset ? 'At least 12 characters' : 'Your password'}
                  />
                  <button
                    type="button"
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
            )}
            {!isRegister && !isForgot && !isReset && (
              <Link className="forgot-link" to="/forgot-password">
                Forgot your password?
              </Link>
            )}
            <ErrorMessage error={error} />
            <button className="button" disabled={busy}>
              {busy
                ? 'One moment…'
                : isRegister
                  ? 'Create account'
                  : isForgot
                    ? 'Send reset link'
                    : isReset
                      ? 'Update password'
                      : 'Enter your workspace'}
              <ArrowUpRight size={17} />
            </button>
          </form>
        )}
        {!isReset && !isForgot && (
          <p className="auth-switch">
            {isRegister ? 'Already exploring?' : 'New to Motionverse?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
              <ArrowUpRight size={13} />
            </Link>
          </p>
        )}
        <span className="auth-footnote">NO LIMITS ON CURIOSITY. JUST POSSIBILITIES.</span>
      </div>
    </div>
  );
}
