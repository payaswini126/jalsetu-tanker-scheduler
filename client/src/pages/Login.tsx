import { motion, useScroll, useTransform } from 'framer-motion';
import { FormEvent, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import Mascot from '../components/Mascot';
import { AppearText, Hud, Reveal, ScrollCue, Sticker, Tile } from '../components/Motion';
import WaterHero from '../components/WaterHero';
import useScrolled from '../components/useScrolled';
import { useViewNavigate } from '../components/viewTransition';

const DEMO = [
  { label: 'Facility manager', email: 'manager@varthurgreens.in', hint: 'Varthur Greens RWA', icon: '🏢', tone: 'sky' },
  { label: 'Resident', email: 'resident@varthurgreens.in', hint: 'Flat B-704', icon: '🏠', tone: 'lilac' },
  { label: 'BWSSB tanker desk', email: 'dispatch@sancharicauvery.in', hint: 'Sanchari Cauvery', icon: '🚰', tone: 'mint' },
  { label: 'Private supplier', email: 'ops@reddyaqua.in', hint: 'Reddy Aqua Tankers', icon: '🚚', tone: 'yellow' },
];
const DEMO_PASSWORD = 'Jalsetu@2026';

const POINTS = [
  { icon: '📉', text: 'Days-of-water-left forecast from sump readings', tone: 'lime' },
  { icon: '⚖️', text: "Every quote checked against BWSSB's Sanchari Cauvery tariff", tone: 'lilac' },
  { icon: '🔐', text: 'OTP-verified deliveries, so no paying for tankers that never came', tone: 'coral' },
  { icon: '🧾', text: 'Per-flat cost split and resident complaint desk', tone: 'yellow' },
];

export default function Login() {
  const { user, login } = useAuth();
  const nav = useViewNavigate();
  const scrolled = useScrolled();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { scrollY } = useScroll();
  const blobY = useTransform(scrollY, [0, 800], [0, -120]);
  const blobY2 = useTransform(scrollY, [0, 800], [0, 90]);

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
    <motion.div className="auth-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <nav className={`landing-nav ${scrolled ? 'scrolled' : ''}`} aria-label="Landing">
        <span className="landing-brand"><Mascot size={30} /> JalSetu</span>
        <div className="landing-links">
          <a href="#features">Features</a>
          <a href="#signin">Try a demo</a>
          <Link to="/register" className="pill-expand">
            <span aria-hidden>🏠</span>
            <span className="pill-expand-label">Join your society</span>
          </Link>
        </div>
      </nav>
      <section className="auth-hero">
        <motion.div className="blob blob-a" style={{ y: blobY }} aria-hidden />
        <motion.div className="blob blob-b" style={{ y: blobY2 }} aria-hidden />
        <div className="hud-row">
          <Hud>JalSetu · 2026 Edition · Project No.001</Hud>
          <Hud className="hide-sm">12.9716° N · 77.5946° E · Bengaluru</Hud>
        </div>
        <div className="hero-top">
          <span className="wordmark">JalSetu</span>
          <Sticker tone="lime" tilt={5} float>Made for Bengaluru 🌆</Sticker>
        </div>
        <AppearText
          className="mega"
          text={[<>Never&nbsp;</>, <>run&nbsp;</>, <><em>dry</em>,</>, null, <>never&nbsp;</>, <>overpay.</>]}
        />
        <motion.p className="lead" initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.55, duration: 0.7 }}>
          Forecast your sump, book tankers at fair prices and verify every delivery with a gate OTP.
        </motion.p>
        <motion.div className="sump-stage" initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.7, duration: 0.8 }}>
          <WaterHero />
          <div className="stage-hud">
            <Hud>Directions: 1. Move to ripple 2. Click or drag to splash 3. Watch the sump fill</Hud>
          </div>
          <div className="hero-mascot">
            <Mascot size={118} />
            <Sticker tone="coral" tilt={-8} className="bubble-say">Hi! I’m Boondu 💧</Sticker>
          </div>
          <Sticker tone="yellow" tilt={10} float className="s-otp">Gate OTP 🔐</Sticker>
          <Sticker tone="lilac" tilt={-6} float className="s-fair">₹ Fair price ✓</Sticker>
        </motion.div>
        <div className="phone-row">
          <div className="phone" aria-hidden>
            <div className="phone-notch" />
            <div className="phone-screen zoom">
              <span className="hud">Varthur Greens · live</span>
              <strong className="phone-big">2.4 <em>days</em></strong>
              <div className="phone-tank"><span /></div>
              <div className="phone-tiles">
                <span className="tone-lime">₹ fair</span>
                <span className="tone-lilac">OTP 4821</span>
                <span className="tone-coral">12 kL</span>
              </div>
            </div>
          </div>
          <div className="phone-copy">
            <Hud>On every phone</Hud>
            <h3>
              Your sump, <em>in your pocket.</em>
            </h3>
            <p className="muted">Managers book, residents track and drivers close deliveries from the same app. No spreadsheets, no WhatsApp chasing.</p>
          </div>
        </div>
        <Reveal className="hero-points" id="features">
          {POINTS.map((p, i) => (
            <Tile key={p.text} className={`hero-point tone-${p.tone}`}>
              <Hud className="idx">0{i + 1}</Hud>
              <span className="icon-bubble" aria-hidden>{p.icon}</span>
              <span>{p.text}</span>
            </Tile>
          ))}
        </Reveal>
        <div className="marquee" aria-hidden>
          <div className="marquee-track">
            {Array.from({ length: 2 }).map((_, k) => (
              <span key={k}>
                💧 Sump forecast ✦ 🚚 Tanker quotes ✦ ⚖️ BWSSB tariff check ✦ 🔐 Gate OTP ✦ 🧾 Per-flat split ✦ 🛠️ Complaint desk ✦&nbsp;
              </span>
            ))}
          </div>
        </div>
        <ScrollCue />
      </section>
      <motion.section
        className="auth-card card"
        id="signin"
        initial={{ opacity: 0, y: 30, rotate: 1.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        <Hud>Access · Secure login</Hud>
        <h2>
          Sign <em>in</em>
        </h2>
        <p className="muted">Welcome back! Your sump missed you.</p>
        <form onSubmit={submit} className="form" noValidate>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@society.in" required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" required />
          </label>
          {error && <div className="alert error">{error}</div>}
          <motion.button className="btn primary big" disabled={busy} whileTap={{ scale: 0.96 }}>
            {busy ? 'Signing in…' : 'Sign in →'}
          </motion.button>
        </form>
        <p className="muted small">
          New resident? <Link to="/register">Join your society</Link> with the code from your RWA.
        </p>
        <div className="demo">
          <h3>
            Try a demo account <span className="squiggle" aria-hidden>↓</span>
          </h3>
          <div className="demo-grid">
            {DEMO.map((d, i) => (
              <motion.button
                key={d.email}
                className={`demo-btn tone-${d.tone}`}
                onClick={() => submit(undefined, { email: d.email, password: DEMO_PASSWORD })}
                disabled={busy}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 + i * 0.07 }}
                whileHover={{ y: -5, rotate: i % 2 ? 1.2 : -1.2 }}
                whileTap={{ scale: 0.95 }}
              >
                <span className="demo-icon" aria-hidden>{d.icon}</span>
                <strong>{d.label}</strong>
                <small>{d.hint}</small>
                <span className="hover-reveal">Enter as {d.label.toLowerCase()} →</span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
