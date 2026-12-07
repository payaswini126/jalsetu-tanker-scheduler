import { motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth';
import { FlagBadge, StatusBadge } from '../components/Badges';
import PillTabs from '../components/PillTabs';
import { inr, istDateTime, litres, shortDate } from '../format';

const FILTERS = ['ACTIVE', 'DELIVERED', 'CANCELLED', ''] as const;
const FILTER_ICON: Record<string, string> = { ACTIVE: '🟢', DELIVERED: '✅', CANCELLED: '✖', '': '✦' };

export default function Bookings() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ACTIVE');
  const [rows, setRows] = useState<Booking[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.bookings(filter || undefined).then(setRows).catch((e) => setError(e.message));
  }, [filter]);
  useEffect(load, [load]);

  async function cancel(b: Booking) {
    if (!confirm(`Cancel ${litres(b.capacityL)} from ${b.vendorName}?`)) return;
    try {
      await api.transition(b.id, { action: 'CANCEL', reason: 'Cancelled by facility manager' });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const litresTotal = rows.reduce((s, b) => s + b.capacityL, 0);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{rows.length} tankers · {litres(litresTotal)} of water</p>
          <h1 className="display">{isManager ? <>All <em>bookings</em></> : <>Water <em>deliveries</em></>}</h1>
          <p className="muted">
            {isManager ? 'Gate OTPs are visible only to you. Give it to the driver once the water is in the sump.' : 'Tankers scheduled for your society.'}
          </p>
        </div>
        <PillTabs
          id="booking-filter"
          ariaLabel="Filter bookings"
          options={FILTERS.map((f) => ({ value: f, label: <>{FILTER_ICON[f]} {f ? f[0] + f.slice(1).toLowerCase() : 'All'}</> }))}
          value={filter}
          onChange={setFilter}
        />
      </header>
      {error && <div className="alert error">{error}</div>}
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Slot</th>
              <th>Tanker</th>
              <th>Supplier</th>
              <th>Price</th>
              <th>Status</th>
              {isManager && <th>Gate OTP</th>}
              {isManager && <th />}
            </tr>
          </thead>
          <tbody key={filter}>
            {rows.map((b, i) => (
              <motion.tr key={b.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.035 }}>
                <td data-label="Slot">
                  <span className="date-chip">{shortDate(b.slotDate)}</span>
                  <small className="muted block">{b.slotWindow.toLowerCase()}</small>
                </td>
                <td data-label="Tanker">
                  <strong>{litres(b.capacityL)}</strong>
                  {b.vehicleNo && <small className="muted block">{b.vehicleNo} · {b.driverName}</small>}
                </td>
                <td data-label="Supplier">{b.vendorName}</td>
                <td data-label="Price">
                  <strong>{inr(b.quotedPrice)}</strong>
                  <div><FlagBadge flag={b.flag} pct={b.overchargePct} /></div>
                </td>
                <td data-label="Status">
                  <StatusBadge status={b.status} />
                  {b.deliveredAt && <small className="muted block">{istDateTime(b.deliveredAt)}</small>}
                </td>
                {isManager && (
                  <td data-label="Gate OTP">
                    {['ACCEPTED', 'DISPATCHED', 'REQUESTED'].includes(b.status) ? <code className="otp">{b.deliveryOtp}</code> : <span className="muted">–</span>}
                  </td>
                )}
                {isManager && (
                  <td>
                    {['REQUESTED', 'ACCEPTED'].includes(b.status) && (
                      <button className="btn ghost sm" onClick={() => cancel(b)}>Cancel</button>
                    )}
                  </td>
                )}
              </motion.tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="muted center">No bookings here. 🌵</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
