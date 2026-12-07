import { motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth';
import { FlagBadge, StatusBadge } from '../components/Badges';
import Mascot from '../components/Mascot';
import { CountUp, Reveal, Tile } from '../components/Motion';
import { inr, litres, shortDate } from '../format';

const STEPS = ['REQUESTED', 'ACCEPTED', 'DISPATCHED', 'DELIVERED'] as const;
const STEP_TEXT = ['Requested', 'Accepted', 'On the way', 'Delivered'];

function Stepper({ status }: { status: string }) {
  const idx = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <div className="stepper" aria-label={`Progress: ${status.toLowerCase()}`}>
      <div className="stepper-track">
        <motion.span className="stepper-fill" initial={{ width: 0 }} animate={{ width: `${(Math.max(0, idx) / (STEPS.length - 1)) * 100}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        <motion.span
          className="stepper-truck"
          aria-hidden
          initial={{ left: '0%' }}
          animate={{ left: `${(Math.max(0, idx) / (STEPS.length - 1)) * 100}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          🚚
        </motion.span>
      </div>
      <div className="stepper-labels">
        {STEP_TEXT.map((t, i) => (
          <small key={t} className={i <= idx ? 'done' : ''}>{t}</small>
        ))}
      </div>
    </div>
  );
}

function JobCard({ job, onDone, tone }: { job: Booking; onDone: () => void; tone: string }) {
  const [driverName, setDriver] = useState('');
  const [vehicleNo, setVehicle] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      await api.transition(job.id, body);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Tile className={`card job tone-${tone}`}>
      <div className="job-head">
        <div>
          <strong className="job-title">{litres(job.capacityL)} → {job.societyName}</strong>
          <small className="block">
            📍 {job.locality} · {job.distanceKm} km · {shortDate(job.slotDate)} {job.slotWindow.toLowerCase()}
          </small>
        </div>
        <StatusBadge status={job.status} />
      </div>
      <Stepper status={job.status} />
      <div className="job-meta">
        <span className="price">{inr(job.quotedPrice)}</span>
        <FlagBadge flag={job.flag} pct={job.overchargePct} />
        {job.vehicleNo && <small>{job.vehicleNo} · {job.driverName}</small>}
      </div>
      {job.notes && <p className="small note">“{job.notes}”</p>}

      {job.status === 'REQUESTED' && (
        <div className="job-actions">
          <input placeholder="Driver name" value={driverName} onChange={(e) => setDriver(e.target.value)} />
          <input placeholder="KA-53-AB-1234" value={vehicleNo} onChange={(e) => setVehicle(e.target.value)} />
          <button className="btn dark" disabled={busy} onClick={() => act({ action: 'ACCEPT', driverName, vehicleNo })}>Accept</button>
          <button className="btn ghost" disabled={busy} onClick={() => act({ action: 'REJECT', reason: 'No tanker available for this slot' })}>Reject</button>
        </div>
      )}
      {job.status === 'ACCEPTED' && (
        <div className="job-actions">
          <button className="btn dark" disabled={busy} onClick={() => act({ action: 'DISPATCH' })}>🚚 Mark dispatched</button>
        </div>
      )}
      {job.status === 'DISPATCHED' && (
        <div className="job-actions">
          <input className="otp-input" inputMode="numeric" maxLength={6} placeholder="Gate OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          <button className="btn dark" disabled={busy || otp.length !== 6} onClick={() => act({ action: 'DELIVER', otp })}>Confirm delivery ✓</button>
        </div>
      )}
      {error && <div className="alert error">{error}</div>}
    </Tile>
  );
}

const JOB_TONES = ['sky', 'lilac', 'yellow', 'aqua', 'pink', 'mint'];

export default function VendorJobs() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [done, setDone] = useState<Booking[]>([]);
  const load = useCallback(() => {
    api.bookings('ACTIVE').then(setJobs);
    api.bookings('DELIVERED').then(setDone);
  }, []);
  useEffect(load, [load]);

  const revenue = done.reduce((s, b) => s + b.quotedPrice, 0);

  return (
    <div className="page">
      <header className="page-head hero-head">
        <div>
          <p className="eyebrow">{user?.vendorName} 🚚</p>
          <h1 className="display">
            Delivery <em>jobs</em>
          </h1>
          <p className="muted">Accept requests, dispatch, and close each delivery with the society's gate OTP.</p>
        </div>
        <Mascot size={96} mood={jobs.length > 0 ? 'happy' : 'calm'} />
      </header>
      <Reveal className="kpis three">
        <Tile className="tile tile-lime kpi">
          <span className="icon-bubble" aria-hidden>📥</span>
          <span className="kpi-label">Open jobs</span>
          <strong className="kpi-value"><CountUp value={jobs.length} /></strong>
        </Tile>
        <Tile className="tile tile-sky kpi">
          <span className="icon-bubble" aria-hidden>✅</span>
          <span className="kpi-label">Delivered (all time)</span>
          <strong className="kpi-value"><CountUp value={done.length} /></strong>
        </Tile>
        <Tile className="tile tile-dark kpi">
          <span className="icon-bubble" aria-hidden>💰</span>
          <span className="kpi-label">Billed</span>
          <strong className="kpi-value"><CountUp value={revenue} format={inr} /></strong>
        </Tile>
      </Reveal>
      <Reveal className="jobs">
        {jobs.map((j, i) => <JobCard key={j.id} job={j} onDone={load} tone={JOB_TONES[i % JOB_TONES.length]} />)}
        {jobs.length === 0 && <p className="muted">No open jobs right now.</p>}
      </Reveal>
    </div>
  );
}
