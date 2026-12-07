import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Dashboard as DashboardData } from '../api/types';
import { useAuth } from '../auth';
import { StatusBadge, UrgencyBadge } from '../components/Badges';
import SumpChart from '../components/SumpChart';
import SumpGauge from '../components/SumpGauge';
import { inr, istDateTime, litres, shortDate } from '../format';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [level, setLevel] = useState('');
  const [saving, setSaving] = useState(false);
  const isManager = user?.role === 'MANAGER';

  const load = useCallback(() => {
    api.dashboard(user!.societyId!).then(setData).catch((e) => setError(e.message));
  }, [user]);
  useEffect(load, [load]);

  async function addReading(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.addReading(user!.societyId!, Number(level));
      setLevel('');
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !data) return <div className="alert error">{error}</div>;
  if (!data) return <div className="muted">Loading dashboard…</div>;
  const { society, forecast, spend } = data;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{society.name}</h1>
          <p className="muted">
            {society.locality} · {society.zone} zone · {society.flats} flats · sump {litres(society.sumpCapacityL)}
          </p>
        </div>
        {isManager && society.joinCode && (
          <div className="join-code" title="Share with residents so they can sign up">
            Resident join code <code>{society.joinCode}</code>
          </div>
        )}
      </header>

      <section className={`banner urgency-${forecast.urgency.toLowerCase()}`}>
        <div>
          <UrgencyBadge urgency={forecast.urgency} />
          <h2>
            {forecast.daysOfWaterLeft === null ? 'Not enough readings yet' : `${forecast.daysOfWaterLeft} days of water left`}
          </h2>
          <p>{forecast.recommendation}</p>
          {forecast.suggestedTankers.length > 0 && (
            <p className="suggest">
              Suggested order:{' '}
              {forecast.suggestedTankers.map((t) => `${t.count} × ${litres(t.capacityL)}`).join(' + ')}
            </p>
          )}
        </div>
        {isManager && forecast.urgency !== 'OK' && (
          <Link to="/book" className="btn primary">Compare tanker quotes →</Link>
        )}
      </section>

      <section className="kpis">
        <div className="card kpi gauge-card">
          <SumpGauge pct={forecast.fillPct} />
          <div>
            <span className="kpi-label">Sump level</span>
            <strong className="kpi-value">{litres(forecast.currentLevelL)}</strong>
            <small className="muted">{data.lastReadingAt ? `read ${istDateTime(data.lastReadingAt)}` : 'no readings'}</small>
          </div>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Avg daily use</span>
          <strong className="kpi-value">{litres(forecast.avgDailyConsumptionL)}</strong>
          <small className="muted">≈ {Math.round(forecast.avgDailyConsumptionL / society.flats)} L per flat</small>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Tanker spend this month</span>
          <strong className="kpi-value">{inr(spend.spend)}</strong>
          <small className="muted">{spend.deliveries} loads · {inr(spend.perFlat)} per flat</small>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Paid above BWSSB tariff</span>
          <strong className={`kpi-value ${spend.avoidableOverspend > 0 ? 'bad' : 'good'}`}>{inr(spend.avoidableOverspend)}</strong>
          <small className="muted">{spend.bwssbShareOfLitresPct}% of litres from Sanchari Cauvery</small>
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <div className="card-head">
            <h3>Sump level, last 14 days</h3>
            <small className="muted">shaded band = below 30%</small>
          </div>
          <SumpChart readings={data.readings} capacityL={society.sumpCapacityL} />
          {isManager && (
            <form className="inline-form" onSubmit={addReading}>
              <input
                type="number"
                min={0}
                max={society.sumpCapacityL}
                step={500}
                placeholder="Current sump level in litres"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                required
              />
              <button className="btn" disabled={saving || !level}>{saving ? 'Saving…' : 'Log reading'}</button>
            </form>
          )}
          {error && <div className="alert error">{error}</div>}
        </div>
        <div className="card">
          <div className="card-head">
            <h3>Upcoming deliveries</h3>
            <Link to="/bookings" className="small">View all</Link>
          </div>
          {data.upcomingDeliveries.length === 0 ? (
            <p className="muted">Nothing scheduled.</p>
          ) : (
            <ul className="list">
              {data.upcomingDeliveries.map((d) => (
                <li key={d.id}>
                  <div>
                    <strong>{litres(d.capacityL)}</strong> · {d.vendorName}
                    <small className="muted block">
                      {shortDate(d.slotDate)} · {d.slotWindow.toLowerCase()}
                    </small>
                  </div>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )}
          <div className="mini-stat">
            <span>Incoming water</span>
            <strong>{litres(forecast.incomingL)}</strong>
          </div>
          <div className="mini-stat">
            <span>Open complaints</span>
            <strong>
              <Link to="/complaints">{data.openComplaints}</Link>
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
