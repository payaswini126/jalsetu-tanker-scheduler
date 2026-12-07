import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Quote } from '../api/types';
import { FlagBadge } from '../components/Badges';
import { addDays, inr, litres, todayIst } from '../format';

const SIZES = [4000, 5000, 6000, 12000];

export default function BookTanker() {
  const nav = useNavigate();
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
          <h1>Book a tanker</h1>
          <p className="muted">Quotes are ranked by price and checked against the BWSSB Sanchari Cauvery tariff.</p>
        </div>
      </header>

      <section className="card filters">
        <div className="seg" role="radiogroup" aria-label="Tanker size">
          {SIZES.map((s) => (
            <button key={s} className={s === capacityL ? 'on' : ''} onClick={() => setCapacity(s)} role="radio" aria-checked={s === capacityL}>
              {litres(s)}
            </button>
          ))}
        </div>
        <label className="inline">
          Distance from supply point
          <input type="number" min={0} max={50} step={0.5} value={distanceKm ?? ''} onChange={(e) => setDistance(Number(e.target.value))} /> km
        </label>
      </section>

      {bwssb && cheapestPrivate && cheapestPrivate.quotedPrice > bwssb.quotedPrice && (
        <div className="alert info">
          Choosing BWSSB over the cheapest private supplier saves <strong>{inr(cheapestPrivate.quotedPrice - bwssb.quotedPrice)}</strong> per load,
          and the water is BIS-certified Cauvery water instead of borewell water.
        </div>
      )}

      <section className="quotes">
        {quotes.map((q) => (
          <button key={q.vendorId} className={`card quote ${selected?.vendorId === q.vendorId ? 'selected' : ''}`} onClick={() => setSelected(q)}>
            <div className="quote-top">
              <div>
                <strong>{q.vendorName}</strong>
                <small className="muted block">{q.waterSource}</small>
              </div>
              <span className="price">{inr(q.quotedPrice)}</span>
            </div>
            <div className="quote-tags">
              <FlagBadge flag={q.flag} pct={q.overchargePct} />
              {q.bisCertified && <span className="badge tag">BIS certified</span>}
              {q.type === 'BWSSB_SANCHARI_CAUVERY' && <span className="badge tag">Govt tariff</span>}
              {!q.servesLocality && <span className="badge warn">Outside usual area</span>}
            </div>
            <small className="muted">
              {inr(q.pricePerKl)}/kL · benchmark {inr(q.benchmarkPrice)} · {q.phone}
            </small>
          </button>
        ))}
        {quotes.length === 0 && <p className="muted">No supplier offers this tanker size.</p>}
      </section>

      {selected && (
        <section className="card booking-form">
          <h3>Schedule {litres(capacityL)} from {selected.vendorName}</h3>
          <div className="row3">
            <label>
              Date
              <input type="date" value={slotDate} min={todayIst()} onChange={(e) => setSlotDate(e.target.value)} />
            </label>
            <label>
              Window
              <select value={slotWindow} onChange={(e) => setSlotWindow(e.target.value)}>
                <option value="MORNING">Morning (6–10 am)</option>
                <option value="AFTERNOON">Afternoon (12–4 pm)</option>
                <option value="EVENING">Evening (5–9 pm)</option>
              </select>
            </label>
            <label>
              Note for driver
              <input value={notes} maxLength={255} onChange={(e) => setNotes(e.target.value)} placeholder="Gate 2, sump near C block" />
            </label>
          </div>
          {error && <div className="alert error">{error}</div>}
          <div className="actions">
            <span className="muted">You'll get a 6-digit gate OTP. Share it with the driver only after the water is in the sump.</span>
            <button className="btn primary" onClick={book} disabled={busy}>{busy ? 'Booking…' : `Confirm · ${inr(selected.quotedPrice)}`}</button>
          </div>
        </section>
      )}
    </div>
  );
}
