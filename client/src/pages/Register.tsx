import { motion } from 'framer-motion';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useViewNavigate } from '../components/viewTransition';
import { ApiError } from '../api/client';
import { useAuth } from '../auth';
import Mascot from '../components/Mascot';
import { Sticker } from '../components/Motion';

export default function Register() {
  const { register } = useAuth();
  const nav = useViewNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', flatNo: '', joinCode: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setError('');
    try {
      await register(form);
      nav('/');
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else setError((err as Error).message);
    }
  }

  const field = (k: keyof typeof form, label: string, type = 'text', placeholder = '') => (
    <label>
      {label}
      <input type={type} value={form[k]} onChange={set(k)} placeholder={placeholder} aria-invalid={!!errors[k]} />
      {errors[k] && <span className="field-error">{errors[k]}</span>}
    </label>
  );

  return (
    <div className="auth-page single">
      <div className="blob blob-a" aria-hidden />
      <div className="blob blob-b" aria-hidden />
      <motion.section className="auth-card card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
        <div className="register-head">
          <Mascot size={70} mood="happy" />
          <Sticker tone="lime" tilt={6}>New here? 👋</Sticker>
        </div>
        <h2>
          Join your <em>society</em>
        </h2>
        <p className="muted">
          Ask your RWA / facility manager for the society join code (demo: <code>VGR2026</code>).
        </p>
        <form onSubmit={submit} className="form" noValidate>
          {field('name', 'Full name')}
          {field('email', 'Email', 'email')}
          {field('password', 'Password', 'password', 'At least 8 characters, letters and numbers')}
          <div className="row2">
            {field('flatNo', 'Flat number', 'text', 'B-704')}
            {field('joinCode', 'Society join code', 'text', 'VGR2026')}
          </div>
          {error && <div className="alert error">{error}</div>}
          <motion.button className="btn primary big" whileTap={{ scale: 0.96 }}>Create account →</motion.button>
        </form>
        <p className="muted small">
          <Link to="/login">← Back to sign in</Link>
        </p>
      </motion.section>
    </div>
  );
}
