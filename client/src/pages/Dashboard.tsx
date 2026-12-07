import { motion, useScroll, useTransform } from 'framer-motion';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Dashboard as DashboardData } from '../api/types';
import { useAuth } from '../auth';
import { StatusBadge, UrgencyBadge } from '../components/Badges';
import Mascot, { type Mood } from '../components/Mascot';
import { CountUp, Hud, Reveal, Sticker, Tile } from '../components/Motion';
import PillTabs from '../components/PillTabs';
import SumpChart, { SumpCalendar } from '../components/SumpChart';
import SumpGauge from '../components/SumpGauge';
import { inr, istDateTime, litres, shortDate } from '../format';

const MOOD: Record<string, Mood> = { CRITICAL: 'panic', BOOK_NOW: 'worried', PLAN_AHEAD: 'calm', OK: 'happy' };
const VIEWS = [
  { value: 'trend', label: '〰 Trend' },
  { value: 'calendar', label: '▦ Calendar' },
] as const;

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [level, setLevel] = useState('');
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'trend' | 'calendar'>('trend');
  const isManager = user?.role === 'MANAGER';
  const { scrollY } = useScroll();
  const mascotY = useTransform(scrollY, [0, 600], [0, -60]);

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
  if (!data) return <div className="loader"><Mascot size={84} /><span>Loading dashboard…</span></div>;
  const { society, forecast, spend } = data;
  const firstName = user?.name.split(' ')[0];

  return (
    <div className="page">
      <header className="page-head hero-head">
        <div>
          <div className="hud-row">
            <Hud>● Live · Sump telemetry</Hud>
            <Hud className="hide-sm">{data.lastReadingAt ? `Last ping ${istDateTime(data.lastReadingAt)}` : 'Awaiting first reading'}</Hud>
          </div>
          <p className="eyebrow">Namaskara, {firstName} 👋</p>
          <h1 className="display">{society.name}</h1>
          <div className="chip-row">
            <Sticker tone="sky" tilt={-3}>📍 {society.locality}</Sticker>
            <Sticker tone="lilac" tilt={2}>{society.zone} zone</Sticker>
            <Sticker tone="yellow" tilt={-2}>🏢 {society.flats} flats</Sticker>
            <Sticker tone="mint" tilt={3}>Sump {litres(society.sumpCapacityL)}</Sticker>
          </div>
        </div>
        {isManager && society.joinCode && (
          <motion.div className="join-code" title="Share with residents so they can sign up" whileHover={{ rotate: 0, scale: 1.04 }}>
            <small>Resident join code</small>
            <code>{society.joinCode}</code>
          </motion.div>
        )}
      </header>

      <motion.section
        className={`banner urgency-${forecast.urgency.toLowerCase()}`}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="banner-text">
          <UrgencyBadge urgency={forecast.urgency} />
          <h2>
            {forecast.daysOfWaterLeft === null ? (
              'Not enough readings yet'
            ) : (
              <>
                <span className="big-num"><CountUp value={forecast.daysOfWaterLeft} decimals={1} format={(n) => String(n)} /></span> days of water <em>left</em>
              </>
            )}
          </h2>
          <p>{forecast.recommendation}</p>
          {forecast.suggestedTankers.length > 0 && (
            <p className="suggest">
              Suggested order: {forecast.suggestedTankers.map((t) => `${t.count} × ${litres(t.capacityL)}`).join(' + ')}
            </p>
          )}
          {isManager && forecast.urgency !== 'OK' && (
            <motion.span whileHover={{ x: 4 }} style={{ display: 'inline-block' }}>
              <Link to="/book" className="btn dark">Compare tanker quotes →</Link>
            </motion.span>
          )}
        </div>
        <motion.div className="banner-mascot" style={{ y: mascotY }}>
          <Mascot size={130} mood={MOOD[forecast.urgency]} />
        </motion.div>
        <svg className="banner-wave" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden>
          <path d="M0 30 Q75 0 150 30 T300 30 T450 30 T600 30 T750 30 T900 30 T1050 30 T1200 30 T1350 30 T1500 30 V60 H0Z" />
        </svg>
      </motion.section>

      <Reveal className="bento">
        <Tile className="tile tile-aqua gauge-card">
          <SumpGauge pct={forecast.fillPct} size="lg" />
          <div className="kpi">
            <span className="kpi-label">Sump level</span>
            <strong className="kpi-value"><CountUp value={forecast.currentLevelL} format={litres} /></strong>
            <small>{data.lastReadingAt ? `read ${istDateTime(data.lastReadingAt)}` : 'no readings'}</small>
            <span className="mini-pill">of {litres(society.sumpCapacityL)}</span>
          </div>
        </Tile>
        <Tile className="tile tile-sky kpi">
          <span className="icon-bubble" aria-hidden>🚿</span>
          <span className="kpi-label">Avg daily use</span>
          <strong className="kpi-value"><CountUp value={forecast.avgDailyConsumptionL} format={litres} /></strong>
          <small>≈ {Math.round(forecast.avgDailyConsumptionL / society.flats)} L per flat</small>
          <span className="hover-reveal">That’s roughly {Math.round(forecast.avgDailyConsumptionL / 12000 * 10) / 10} × 12 kL tankers a day</span>
        </Tile>
        <Tile className="tile tile-lilac kpi">
          <span className="icon-bubble" aria-hidden>💸</span>
          <span className="kpi-label">Tanker spend this month</span>
          <strong className="kpi-value"><CountUp value={spend.spend} format={inr} /></strong>
          <small>{spend.deliveries} loads · {inr(spend.perFlat)} per flat</small>
          <span className="hover-reveal">{litres(spend.litres)} bought · benchmark {inr(spend.benchmarkSpend)}</span>
        </Tile>
        <Tile className={`tile kpi ${spend.avoidableOverspend > 0 ? 'tile-coral' : 'tile-mint'}`}>
          <span className="icon-bubble" aria-hidden>{spend.avoidableOverspend > 0 ? '⚠️' : '🎉'}</span>
          <span className="kpi-label">Paid above BWSSB tariff</span>
          <strong className={`kpi-value ${spend.avoidableOverspend > 0 ? 'bad' : 'good'}`}><CountUp value={spend.avoidableOverspend} format={inr} /></strong>
          <div className="share-bar" aria-label={`${spend.bwssbShareOfLitresPct}% of litres from Sanchari Cauvery`}>
            <motion.span initial={{ width: 0 }} whileInView={{ width: `${spend.bwssbShareOfLitresPct}%` }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
          </div>
          <small>{spend.bwssbShareOfLitresPct}% of litres from Sanchari Cauvery</small>
          <span className="hover-reveal">Move loads to BWSSB bulk booking to shrink this</span>
        </Tile>
      </Reveal>

      <Reveal className="grid2">
        <Tile className="card chart-card" lift={false}>
          <div className="card-head">
            <div>
              <h3>Sump level, last 14 days</h3>
              <small className="muted">{view === 'trend' ? 'shaded band = below 30%' : 'closing level each day'}</small>
            </div>
            <PillTabs id="sump-view" options={VIEWS} value={view} onChange={setView} ariaLabel="Chart view" />
          </div>
          {view === 'trend' ? (
            <SumpChart readings={data.readings} capacityL={society.sumpCapacityL} />
          ) : (
            <SumpCalendar readings={data.readings} capacityL={society.sumpCapacityL} />
          )}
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
              <motion.button className="btn primary" disabled={saving || !level} whileTap={{ scale: 0.95 }}>
                {saving ? 'Saving…' : '💧 Log reading'}
              </motion.button>
            </form>
          )}
          {error && <div className="alert error">{error}</div>}
        </Tile>
        <Tile className="card dark-card" lift={false}>
          <div className="card-head">
            <h3>Upcoming deliveries</h3>
            <Link to="/bookings" className="small link-pill">View all →</Link>
          </div>
          {data.upcomingDeliveries.length === 0 ? (
            <p className="muted">Nothing scheduled.</p>
          ) : (
            <ul className="list">
              {data.upcomingDeliveries.map((d, i) => (
                <motion.li key={d.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06 }} whileHover={{ x: 4 }}>
                  <span className="truck" aria-hidden>🚚</span>
                  <div className="grow">
                    <strong>{litres(d.capacityL)}</strong> · {d.vendorName}
                    <small className="muted block">
                      {shortDate(d.slotDate)} · {d.slotWindow.toLowerCase()}
                    </small>
                  </div>
                  <StatusBadge status={d.status} />
                </motion.li>
              ))}
            </ul>
          )}
          <div className="mini-stats">
            <div className="mini-stat tone-lime">
              <span>Incoming water</span>
              <strong><CountUp value={forecast.incomingL} format={litres} /></strong>
            </div>
            <div className="mini-stat tone-coral">
              <span>Open complaints</span>
              <strong>
                <Link to="/complaints">{data.openComplaints}</Link>
              </strong>
            </div>
          </div>
        </Tile>
      </Reveal>
    </div>
  );
}
