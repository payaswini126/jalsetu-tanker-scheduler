import { Navigate, Route, Routes } from 'react-router-dom';
import type { Role } from './api/types';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Mascot from './components/Mascot';
import BookTanker from './pages/BookTanker';
import Bookings from './pages/Bookings';
import Complaints from './pages/Complaints';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';
import VendorJobs from './pages/VendorJobs';

function Protected({ roles, children }: { roles?: Role[]; children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loader"><Mascot size={84} /><span>Filling up…</span></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

function Home() {
  const { user } = useAuth();
  return user?.role === 'VENDOR' ? <Navigate to="/jobs" replace /> : <Dashboard />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/" element={<Protected><Home /></Protected>} />
      <Route path="/book" element={<Protected roles={['MANAGER']}><BookTanker /></Protected>} />
      <Route path="/bookings" element={<Protected roles={['MANAGER', 'RESIDENT']}><Bookings /></Protected>} />
      <Route path="/complaints" element={<Protected roles={['MANAGER', 'RESIDENT']}><Complaints /></Protected>} />
      <Route path="/jobs" element={<Protected roles={['VENDOR']}><VendorJobs /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
