import { motion } from 'framer-motion';
import { MouseEvent, ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import Mascot from './Mascot';
import useScrolled from './useScrolled';
import { useViewNavigate } from './viewTransition';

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
  const location = useLocation();
  const go = useViewNavigate();
  const scrolled = useScrolled();
  if (!user) return null;
  const items = NAV[user.role];
  const current = items.find((n) => n.to === location.pathname);
  const quick = user.role === 'MANAGER' && location.pathname !== '/book' ? { to: '/book', icon: '🚚', label: 'Book a tanker' } : null;

  // Same routes as before; clicks just run inside a View Transition for a smooth screen change.
  const onNav = (to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (to !== location.pathname) go(to);
  };

  return (
    <div className={`shell ${scrolled ? 'scrolled' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <Mascot size={44} />
          <div>
            <strong>JalSetu</strong>
            <small>Tanker scheduler · Bengaluru</small>
          </div>
        </div>
        <nav aria-label="Main">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end onClick={onNav(n.to)} className={({ isActive }) => (isActive ? 'active' : '')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="nav-icon" aria-hidden>{n.icon}</span>
                  <span className="nav-label">{n.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-blob" aria-hidden>
          <svg viewBox="0 0 200 60" preserveAspectRatio="none"><path d="M0 30 Q25 10 50 30 T100 30 T150 30 T200 30 V60 H0Z" /></svg>
          <p>
            Save water, <em>pay fair.</em>
          </p>
        </div>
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
      <div className="main-col">
        <header className="topbar" aria-label="Page bar">
          <span className="hud">JalSetu / {current?.label ?? 'Home'}</span>
          <div className="topbar-actions">
            {quick && (
              <NavLink to={quick.to} onClick={onNav(quick.to)} className="pill-expand" aria-label={quick.label}>
                <span aria-hidden>{quick.icon}</span>
                <span className="pill-expand-label">{quick.label}</span>
              </NavLink>
            )}
            <span className="pill-expand static" title={user.societyName ?? user.vendorName ?? ''}>
              <span aria-hidden>{user.role === 'VENDOR' ? '🚚' : '🏢'}</span>
              <span className="pill-expand-label">{user.societyName ?? user.vendorName}</span>
            </span>
          </div>
        </header>
        <motion.main
          key={location.pathname}
          className="content"
          initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
