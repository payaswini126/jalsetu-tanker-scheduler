import { motion } from 'framer-motion';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Complaint } from '../api/types';
import { useAuth } from '../auth';
import { StatusBadge } from '../components/Badges';
import { Reveal, Tile } from '../components/Motion';
import { humanize, istDateTime } from '../format';

const CATEGORIES = ['NO_WATER', 'LOW_PRESSURE', 'DIRTY_WATER', 'TANKER_DELAY', 'OTHER'];
const CAT_ICON: Record<string, string> = { NO_WATER: '🚱', LOW_PRESSURE: '🚿', DIRTY_WATER: '🟤', TANKER_DELAY: '⏰', OTHER: '💬' };
const STATUS_TONE: Record<string, string> = { OPEN: 'coral', IN_PROGRESS: 'yellow', RESOLVED: 'mint' };

export default function Complaints() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';
  const [items, setItems] = useState<Complaint[]>([]);
  const [category, setCategory] = useState('NO_WATER');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = useCallback(() => {
    api.complaints().then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.createComplaint({ category, description });
      setDescription('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit');
    }
  }

  async function update(c: Complaint, status: string) {
    try {
      await api.updateComplaint(c.id, { status, managerNote: notes[c.id] || undefined });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const counts = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 } as Record<string, number>;
  items.forEach((c) => (counts[c.status] = (counts[c.status] ?? 0) + 1));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">🔴 {counts.OPEN} open · 🛠️ {counts.IN_PROGRESS} in progress · ✅ {counts.RESOLVED} resolved</p>
          <h1 className="display">{isManager ? <>Resident <em>complaints</em></> : <>My <em>complaints</em></>}</h1>
          <p className="muted">{isManager ? 'Track and close water issues raised by residents.' : 'Report a water problem in your flat to the facility team.'}</p>
        </div>
      </header>
      {!isManager && (
        <motion.form className="card form tile-lilac complaint-form" onSubmit={submit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="field">
            <span className="field-label">Issue</span>
            <div className="chip-picker" role="radiogroup" aria-label="Issue">
              {CATEGORIES.map((c) => (
                <motion.button
                  type="button"
                  key={c}
                  role="radio"
                  aria-checked={category === c}
                  className={`chip ${category === c ? 'on' : ''}`}
                  onClick={() => setCategory(c)}
                  whileTap={{ scale: 0.92 }}
                  whileHover={{ y: -2 }}
                >
                  {CAT_ICON[c]} {humanize(c)}
                </motion.button>
              ))}
            </div>
          </div>
          <label>
            Details
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What happened, since when, which block/floor?" maxLength={500} />
          </label>
          <motion.button className="btn dark" whileTap={{ scale: 0.95 }}>Raise complaint →</motion.button>
        </motion.form>
      )}
      {error && <div className="alert error">{error}</div>}
      <Reveal className="complaints">
        {items.map((c) => (
          <Tile key={c.id} className={`card complaint tone-${STATUS_TONE[c.status] ?? 'sky'}`}>
            <div className="job-head">
              <div className="row-center">
                <span className="icon-bubble" aria-hidden>{CAT_ICON[c.category] ?? '💬'}</span>
                <div>
                  <strong>{humanize(c.category)}</strong>
                  <small className="block">{c.raisedBy} · {c.flatNo} · {istDateTime(c.createdAt)}</small>
                </div>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <p>{c.description}</p>
            {c.managerNote && <p className="note">🛠️ {c.managerNote}</p>}
            {isManager && c.status !== 'RESOLVED' && (
              <div className="job-actions">
                <input placeholder="Note to resident (optional)" value={notes[c.id] ?? ''} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} />
                {c.status === 'OPEN' && <button className="btn ghost" onClick={() => update(c, 'IN_PROGRESS')}>Start</button>}
                <button className="btn dark" onClick={() => update(c, 'RESOLVED')}>Resolve ✓</button>
              </div>
            )}
          </Tile>
        ))}
        {items.length === 0 && <p className="muted">No complaints yet. 🎉</p>}
      </Reveal>
    </div>
  );
}
