import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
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
      <section className="auth-card card">
        <h2>Join your society</h2>
        <p className="muted">Ask your RWA / facility manager for the society join code (demo: <code>VGR2026</code>).</p>
        <form onSubmit={submit} className="form" noValidate>
          {field('name', 'Full name')}
          {field('email', 'Email', 'email')}
          {field('password', 'Password', 'password', 'At least 8 characters, letters and numbers')}
          <div className="row2">
            {field('flatNo', 'Flat number', 'text', 'B-704')}
            {field('joinCode', 'Society join code', 'text', 'VGR2026')}
          </div>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary">Create account</button>
        </form>
        <p className="muted small"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  );
}
