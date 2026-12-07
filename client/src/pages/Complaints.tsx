import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Complaint } from '../api/types';
import { useAuth } from '../auth';
import { StatusBadge } from '../components/Badges';
import { humanize, istDateTime } from '../format';

const CATEGORIES = ['NO_WATER', 'LOW_PRESSURE', 'DIRTY_WATER', 'TANKER_DELAY', 'OTHER'];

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

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{isManager ? 'Resident complaints' : 'My complaints'}</h1>
          <p className="muted">{isManager ? 'Track and close water issues raised by residents.' : 'Report a water problem in your flat to the facility team.'}</p>
        </div>
      </header>
      {!isManager && (
        <form className="card form" onSubmit={submit}>
          <div className="row2">
            <label>
              Issue
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}
              </select>
            </label>
          </div>
          <label>
            Details
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What happened, since when, which block/floor?" maxLength={500} />
          </label>
          <button className="btn primary">Raise complaint</button>
        </form>
      )}
      {error && <div className="alert error">{error}</div>}
      <section className="complaints">
        {items.map((c) => (
          <div key={c.id} className="card complaint">
            <div className="job-head">
              <div>
                <strong>{humanize(c.category)}</strong>
                <small className="muted block">{c.raisedBy} · {c.flatNo} · {istDateTime(c.createdAt)}</small>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <p>{c.description}</p>
            {c.managerNote && <p className="note">🛠️ {c.managerNote}</p>}
            {isManager && c.status !== 'RESOLVED' && (
              <div className="job-actions">
                <input placeholder="Note to resident (optional)" value={notes[c.id] ?? ''} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} />
                {c.status === 'OPEN' && <button className="btn ghost" onClick={() => update(c, 'IN_PROGRESS')}>Start</button>}
                <button className="btn primary" onClick={() => update(c, 'RESOLVED')}>Resolve</button>
              </div>
            )}
          </div>
        ))}
        {items.length === 0 && <p className="muted">No complaints yet.</p>}
      </section>
    </div>
  );
}
