import type { BookingStatus, Flag, Urgency } from '../api/types';
import { humanize } from '../format';

const STATUS_ICON: Record<string, string> = {
  REQUESTED: '⏳', ACCEPTED: '👍', DISPATCHED: '🚚', DELIVERED: '✅', REJECTED: '✖', CANCELLED: '✖', OPEN: '🔴', IN_PROGRESS: '🛠️', RESOLVED: '✅',
};

export function StatusBadge({ status }: { status: BookingStatus | string }) {
  return (
    <span className={`badge status-${status.toLowerCase()}`}>
      <span aria-hidden>{STATUS_ICON[status] ?? '•'}</span> {humanize(status)}
    </span>
  );
}

const FLAG_TEXT: Record<Flag, string> = { FAIR: 'Fair price', HIGH: 'Above benchmark', GOUGING: 'Overpriced' };

export function FlagBadge({ flag, pct }: { flag: Flag; pct: number }) {
  return (
    <span className={`badge flag-${flag.toLowerCase()}`} title="Compared with the BWSSB Sanchari Cauvery tariff">
      {FLAG_TEXT[flag]}
      {pct > 0 ? ` +${pct}%` : ''}
    </span>
  );
}

const URGENCY_TEXT: Record<Urgency, string> = { CRITICAL: 'Critical', BOOK_NOW: 'Book now', PLAN_AHEAD: 'Plan ahead', OK: 'Healthy' };

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return <span className={`badge sticker-badge urgency-${urgency.toLowerCase()}`}>{URGENCY_TEXT[urgency]}</span>;
}
