import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth';
import { FlagBadge, StatusBadge } from '../components/Badges';
import { inr, istDateTime, litres, shortDate } from '../format';

const FILTERS = ['ACTIVE', 'DELIVERED', 'CANCELLED', ''] as const;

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

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{isManager ? 'Bookings' : 'Water deliveries'}</h1>
          <p className="muted">
            {isManager ? 'Gate OTPs are visible only to you. Give it to the driver once the water is in the sump.' : 'Tankers scheduled for your society.'}
          </p>
        </div>
        <div className="seg">
          {FILTERS.map((f) => (
            <button key={f || 'ALL'} className={f === filter ? 'on' : ''} onClick={() => setFilter(f)}>
              {f ? f[0] + f.slice(1).toLowerCase() : 'All'}
            </button>
          ))}
        </div>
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
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td data-label="Slot">
                  {shortDate(b.slotDate)}
                  <small className="muted block">{b.slotWindow.toLowerCase()}</small>
                </td>
                <td data-label="Tanker">
                  {litres(b.capacityL)}
                  {b.vehicleNo && <small className="muted block">{b.vehicleNo} · {b.driverName}</small>}
                </td>
                <td data-label="Supplier">{b.vendorName}</td>
                <td data-label="Price">
                  {inr(b.quotedPrice)}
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
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="muted center">No bookings here.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
