import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

const DEMO = [
  { label: 'Facility manager', email: 'manager@varthurgreens.in', hint: 'Varthur Greens RWA' },
  { label: 'Resident', email: 'resident@varthurgreens.in', hint: 'Flat B-704' },
  { label: 'BWSSB tanker desk', email: 'dispatch@sancharicauvery.in', hint: 'Sanchari Cauvery' },
  { label: 'Private supplier', email: 'ops@reddyaqua.in', hint: 'Reddy Aqua Tankers' },
];
const DEMO_PASSWORD = 'Jalsetu@2026';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e?: FormEvent, creds?: { email: string; password: string }) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(creds?.email ?? email, creds?.password ?? password);
      nav('/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <span className="logo big">💧</span>
        <h1>JalSetu</h1>
        <p className="lead">Never run dry, never overpay. Forecast your sump, book tankers at fair prices and verify every delivery with a gate OTP.</p>
        <ul className="hero-points">
          <li>📉 Days-of-water-left forecast from sump readings</li>
          <li>⚖️ Every quote checked against BWSSB's Sanchari Cauvery tariff</li>
          <li>🔐 OTP-verified deliveries, so no paying for tankers that never came</li>
          <li>🧾 Per-flat cost split and resident complaint desk</li>
        </ul>
      </section>
      <section className="auth-card card">
        <h2>Sign in</h2>
        <form onSubmit={submit} className="form" noValidate>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="muted small">New resident? <Link to="/register">Join your society</Link> with the code from your RWA.</p>
        <div className="demo">
          <h3>Try a demo account</h3>
          <div className="demo-grid">
            {DEMO.map((d) => (
              <button key={d.email} className="demo-btn" onClick={() => submit(undefined, { email: d.email, password: DEMO_PASSWORD })} disabled={busy}>
                <strong>{d.label}</strong>
                <small>{d.hint}</small>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
