import { BrowserRouter, Routes, Route, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Icon from './components/Icon';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Services from './pages/Services';
import ComingSoon from './pages/ComingSoon';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading">Loading…</div>;
  return user ? children : <Navigate to="/login" state={{ from: location }} replace />;
}

const NAV = [
  { to: '/', label: 'Overview', icon: 'grid', end: true },
  { to: '/services', label: 'Services', icon: 'server' },
  { to: '/incidents', label: 'Incidents', icon: 'alert' },
];

function Shell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const current = NAV.find(n => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)));
  const name = user.username || user.email || '';

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-mark"><Icon name="pulse" /></span>
          <div>
            <div className="logo-name">DevOpsPulse</div>
            <div className="logo-sub">Engineering console</div>
          </div>
        </div>
        <div className="nav-label">Workspace</div>
        <nav>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">
              <Icon name={n.icon} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="status-dot" />Service monitoring
          <span className="mono">Check now · 5s timeout</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="crumbs">Workspace / <b>{current ? current.label : 'DevOpsPulse'}</b></div>
          <div className="top-right">
            <span className="pill">Production</span>
            <div className="user-chip">
              <span className="avatar"><Icon name="user" /></span>
              <span className="uname">{name}</span>
              <span className="role-badge">{user.role}</span>
            </div>
            <button className="btn-logout btn-sm" onClick={logout}>Logout</button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function AuthLayout({ children }) {
  return (
    <div className="auth-split">
      <section className="auth-hero">
        <div className="logo">
          <span className="logo-mark"><Icon name="pulse" /></span>
          <div>
            <div className="logo-name">DevOpsPulse</div>
            <div className="logo-sub">Engineering console</div>
          </div>
        </div>
        <div className="hero-body">
          <span className="eyebrow"><span className="dot-live" />Production operations</span>
          <h1>Know when it’s down.<br />Know what to do next.</h1>
          <p>Monitor services, coordinate incident response, and track reliability from a single engineering workspace.</p>
          <svg className="hero-chart" viewBox="0 0 400 120" fill="none">
            <polyline points="0,80 90,80 110,78 130,20 150,100 175,60 200,60 215,40 235,85 260,70 400,70"
              stroke="#bef264" strokeWidth="2" strokeLinejoin="round" />
            <polyline points="0,90 100,90 125,88 150,70 170,95 200,80 400,80"
              stroke="#3f6b4c" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="hero-foot mono">DEVOPSPULSE / PRODUCTION WORKSPACE</div>
      </section>
      <section className="auth-side">{children}</section>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthLayout><Login /></AuthLayout>} />
          <Route path="/register" element={<AuthLayout><Register /></AuthLayout>} />
          <Route element={<ProtectedRoute><Shell /></ProtectedRoute>}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/services" element={<Services />} />
            <Route
              path="/incidents"
              element={
                <ComingSoon
                  icon="alert"
                  title="Incidents"
                  text="Automatic incidents when a service goes down, assignment to developers, timeline and AI suggestions."
                  phase="Phase 4"
                />
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}