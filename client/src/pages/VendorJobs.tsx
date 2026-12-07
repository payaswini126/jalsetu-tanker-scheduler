import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth';
import { FlagBadge, StatusBadge } from '../components/Badges';
import { inr, litres, shortDate } from '../format';

function JobCard({ job, onDone }: { job: Booking; onDone: () => void }) {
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
    <div className="card job">
      <div className="job-head">
        <div>
          <strong>{litres(job.capacityL)} → {job.societyName}</strong>
          <small className="muted block">
            {job.locality} · {job.distanceKm} km · {shortDate(job.slotDate)} {job.slotWindow.toLowerCase()}
          </small>
        </div>
        <StatusBadge status={job.status} />
      </div>
      <div className="job-meta">
        <span className="price">{inr(job.quotedPrice)}</span>
        <FlagBadge flag={job.flag} pct={job.overchargePct} />
        {job.vehicleNo && <small className="muted">{job.vehicleNo} · {job.driverName}</small>}
      </div>
      {job.notes && <p className="small muted">“{job.notes}”</p>}

      {job.status === 'REQUESTED' && (
        <div className="job-actions">
          <input placeholder="Driver name" value={driverName} onChange={(e) => setDriver(e.target.value)} />
          <input placeholder="KA-53-AB-1234" value={vehicleNo} onChange={(e) => setVehicle(e.target.value)} />
          <button className="btn primary" disabled={busy} onClick={() => act({ action: 'ACCEPT', driverName, vehicleNo })}>Accept</button>
          <button className="btn ghost" disabled={busy} onClick={() => act({ action: 'REJECT', reason: 'No tanker available for this slot' })}>Reject</button>
        </div>
      )}
      {job.status === 'ACCEPTED' && (
        <div className="job-actions">
          <button className="btn primary" disabled={busy} onClick={() => act({ action: 'DISPATCH' })}>Mark dispatched</button>
        </div>
      )}
      {job.status === 'DISPATCHED' && (
        <div className="job-actions">
          <input inputMode="numeric" maxLength={6} placeholder="Gate OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          <button className="btn primary" disabled={busy || otp.length !== 6} onClick={() => act({ action: 'DELIVER', otp })}>Confirm delivery</button>
        </div>
      )}
      {error && <div className="alert error">{error}</div>}
    </div>
  );
}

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
      <header className="page-head">
        <div>
          <h1>Delivery jobs</h1>
          <p className="muted">{user?.vendorName}: accept requests, dispatch, and close each delivery with the society's gate OTP.</p>
        </div>
      </header>
      <section className="kpis three">
        <div className="card kpi"><span className="kpi-label">Open jobs</span><strong className="kpi-value">{jobs.length}</strong></div>
        <div className="card kpi"><span className="kpi-label">Delivered (all time)</span><strong className="kpi-value">{done.length}</strong></div>
        <div className="card kpi"><span className="kpi-label">Billed</span><strong className="kpi-value">{inr(revenue)}</strong></div>
      </section>
      <section className="jobs">
        {jobs.map((j) => <JobCard key={j.id} job={j} onDone={load} />)}
        {jobs.length === 0 && <p className="muted">No open jobs right now.</p>}
      </section>
    </div>
  );
}
