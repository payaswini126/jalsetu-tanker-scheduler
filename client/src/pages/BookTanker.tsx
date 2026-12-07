import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useViewNavigate } from '../components/viewTransition';
import { api } from '../api/client';
import type { Quote } from '../api/types';
import { FlagBadge } from '../components/Badges';
import { CountUp, Sticker } from '../components/Motion';
import PillTabs from '../components/PillTabs';
import { addDays, inr, litres, todayIst } from '../format';

const SIZES = [4000, 5000, 6000, 12000];
const WINDOWS = [
  { value: 'MORNING', label: '🌅 Morning · 6–10 am' },
  { value: 'AFTERNOON', label: '☀️ Afternoon · 12–4 pm' },
  { value: 'EVENING', label: '🌇 Evening · 5–9 pm' },
] as const;
const TONES = ['mint', 'sky', 'lilac', 'yellow', 'pink', 'aqua'];

export default function BookTanker() {
  const nav = useViewNavigate();
  const [capacityL, setCapacity] = useState(12000);
  const [distanceKm, setDistance] = useState<number | undefined>();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selected, setSelected] = useState<Quote | null>(null);
  const [slotDate, setSlotDate] = useState(addDays(todayIst(), 1));
  const [slotWindow, setSlotWindow] = useState('MORNING');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSelected(null);
    api
      .quotes(capacityL, distanceKm)
      .then((r) => {
        setQuotes(r.quotes);
        if (distanceKm === undefined) setDistance(r.distanceKm);
      })
      .catch((e) => setError(e.message));
  }, [capacityL, distanceKm]);

  const cheapestPrivate = quotes.filter((q) => q.type === 'PRIVATE').sort((a, b) => a.quotedPrice - b.quotedPrice)[0];
  const bwssb = quotes.find((q) => q.type === 'BWSSB_SANCHARI_CAUVERY');

  async function book() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await api.createBooking({ vendorId: selected.vendorId, capacityL, slotDate, slotWindow, notes: notes || undefined });
      nav('/bookings');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Step 1 · pick a size, step 2 · pick a supplier</p>
          <h1 className="display">
            Book a <em>tanker</em>
          </h1>
          <p className="muted">Quotes are ranked by price and checked against the BWSSB Sanchari Cauvery tariff.</p>
        </div>
      </header>

      <section className="card filters tile-cream">
        <PillTabs
          id="size"
          radio
          size="lg"
          ariaLabel="Tanker size"
          options={SIZES.map((s) => ({ value: String(s), label: litres(s) }))}
          value={String(capacityL)}
          onChange={(v) => setCapacity(Number(v))}
        />
        <label className="inline distance">
          <span>📍 Distance from supply point</span>
          <input type="number" min={0} max={50} step={0.5} value={distanceKm ?? ''} onChange={(e) => setDistance(Number(e.target.value))} /> km
        </label>
      </section>

      {bwssb && cheapestPrivate && cheapestPrivate.quotedPrice > bwssb.quotedPrice && (
        <motion.div className="alert info savings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <span className="icon-bubble" aria-hidden>💡</span>
          <span>
            Choosing BWSSB over the cheapest private supplier saves <strong>{inr(cheapestPrivate.quotedPrice - bwssb.quotedPrice)}</strong> per load, and the
            water is BIS-certified Cauvery water instead of borewell water.
          </span>
        </motion.div>
      )}

      <section className="quotes">
        {quotes.map((q, i) => {
          const on = selected?.vendorId === q.vendorId;
          return (
            <motion.button
              key={`${q.vendorId}-${capacityL}`}
              className={`card quote tone-${q.type === 'BWSSB_SANCHARI_CAUVERY' ? 'mint' : TONES[(i + 1) % TONES.length]} ${on ? 'selected' : ''}`}
              onClick={() => setSelected(q)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -6, rotate: i % 2 ? 0.8 : -0.8 }}
              whileTap={{ scale: 0.97 }}
              aria-pressed={on}
            >
              {i === 0 && <Sticker tone="lime" tilt={8} className="corner">Cheapest ★</Sticker>}
              {on && <span className="check" aria-hidden>✓</span>}
              <div className="quote-top">
                <div>
                  <strong>{q.vendorName}</strong>
                  <small className="block">{q.waterSource}</small>
                </div>
                <span className="price"><CountUp value={q.quotedPrice} format={inr} duration={0.8} /></span>
              </div>
              <div className="quote-tags">
                <FlagBadge flag={q.flag} pct={q.overchargePct} />
                {q.bisCertified && <span className="badge tag">BIS certified</span>}
                {q.type === 'BWSSB_SANCHARI_CAUVERY' && <span className="badge tag">Govt tariff</span>}
                {!q.servesLocality && <span className="badge warn">Outside usual area</span>}
              </div>
              <small className="quote-foot hover-reveal">
                {inr(q.pricePerKl)}/kL · benchmark {inr(q.benchmarkPrice)} · {q.phone}
              </small>
            </motion.button>
          );
        })}
        {quotes.length === 0 && <p className="muted">No supplier offers this tanker size.</p>}
      </section>

      <AnimatePresence>
        {selected && (
          <motion.section
            key="form"
            className="card booking-form"
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <h3>
              Schedule {litres(capacityL)} from <em>{selected.vendorName}</em>
            </h3>
            <div className="row3">
              <label>
                Date
                <input type="date" value={slotDate} min={todayIst()} onChange={(e) => setSlotDate(e.target.value)} />
              </label>
              <div className="field">
                <span className="field-label">Window</span>
                <PillTabs id="window" radio ariaLabel="Delivery window" options={WINDOWS} value={slotWindow as (typeof WINDOWS)[number]['value']} onChange={setSlotWindow} />
              </div>
              <label>
                Note for driver
                <input value={notes} maxLength={255} onChange={(e) => setNotes(e.target.value)} placeholder="Gate 2, sump near C block" />
              </label>
            </div>
            {error && <div className="alert error">{error}</div>}
            <div className="actions">
              <span className="muted">🔐 You'll get a 6-digit gate OTP. Share it with the driver only after the water is in the sump.</span>
              <motion.button className="btn primary big" onClick={book} disabled={busy} whileTap={{ scale: 0.95 }} whileHover={{ scale: 1.03 }}>
                {busy ? 'Booking…' : `Confirm · ${inr(selected.quotedPrice)}`}
              </motion.button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
