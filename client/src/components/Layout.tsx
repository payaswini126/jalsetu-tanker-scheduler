import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth';

const NAV = {
  MANAGER: [
    { to: '/', label: 'Dashboard', icon: '📊' },
    { to: '/book', label: 'Book a tanker', icon: '🚚' },
    { to: '/bookings', label: 'Bookings', icon: '📋' },
    { to: '/complaints', label: 'Complaints', icon: '🛠️' },
  ],
  RESIDENT: [
    { to: '/', label: 'Water status', icon: '💧' },
    { to: '/bookings', label: 'Deliveries', icon: '🚚' },
    { to: '/complaints', label: 'My complaints', icon: '🛠️' },
  ],
  VENDOR: [{ to: '/jobs', label: 'Delivery jobs', icon: '🚚' }],
} as const;

const ROLE_LABEL = { MANAGER: 'Facility manager', RESIDENT: 'Resident', VENDOR: 'Tanker supplier' };

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">💧</span>
          <div>
            <strong>JalSetu</strong>
            <small>Tanker scheduler · Bengaluru</small>
          </div>
        </div>
        <nav>
          {NAV[user.role].map((n) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => (isActive ? 'active' : '')}>
              <span aria-hidden>{n.icon}</span> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="me">
          <div className="avatar">{user.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</div>
          <div className="me-text">
            <strong>{user.name}</strong>
            <small>
              {ROLE_LABEL[user.role]}
              {user.flatNo && user.role === 'RESIDENT' ? ` · ${user.flatNo}` : ''}
            </small>
            <small className="muted">{user.societyName ?? user.vendorName}</small>
          </div>
          <button className="btn ghost sm" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
