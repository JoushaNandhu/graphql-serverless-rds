import { useEffect, useState, type FormEvent } from 'react';
import { signIn, signUp, confirmSignUp, getIdToken, signOut } from './auth';
import App from './App';

export default function AuthGate() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'login' | 'signup' | 'confirm'>('login');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getIdToken()
      .then(token => setAuthenticated(Boolean(token)))
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        await signUp(email, password);
        setMode('confirm');
        setMessage('Verification code sent to your email.');
      } else if (mode === 'confirm') {
        await confirmSignUp(email, code);
        setMode('login');
        setMessage('Email verified. Please sign in.');
      } else {
        await signIn(email, password);
        setAuthenticated(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  if (checking) return <p>Checking login session...</p>;

  if (authenticated) {
    return (
      <>
        <div style={{ padding: 10, background: '#172554', textAlign: 'right' }}>
          <button onClick={() => { signOut(); setAuthenticated(false); }}>
            Sign out
          </button>
        </div>
        <App />
      </>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f172a', padding: 20 }}>
      <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 400, padding: 32, background: 'white', borderRadius: 12, display: 'grid', gap: 16, boxSizing: 'border-box' }}>
        <h2>GraphQL Control Plane</h2>
        <p>{mode === 'login' ? 'Sign in to your account' : mode === 'signup' ? 'Create your account' : 'Verify your email'}</p>
        <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)} required disabled={mode === 'confirm'} />
        {mode !== 'confirm' && <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} />}
        {mode === 'confirm' && <input placeholder="Email verification code" value={code} onChange={e => setCode(e.target.value)} required />}
        {error && <p style={{ color: 'red' }}>{error}</p>}
        {message && <p style={{ color: 'green' }}>{message}</p>}
        <button type="submit" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Verify email'}</button>
        {mode !== 'confirm' && (
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setMessage(''); }}>
            {mode === 'login' ? 'Create a new account' : 'Back to sign in'}
          </button>
        )}
      </form>
    </div>
  );
}
