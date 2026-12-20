import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Services from './pages/Services';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading">Loading…</div>;
  return user ? children : <Navigate to="/login" state={{ from: location }} replace />;
}

function Navbar() {
  const { user, logout } = useAuth();
  return (
    <nav className="topbar">
      <span className="brand">DevOpsPulse</span>
      {user && (
        <div className="topbar-right">
          <span className="who">{user.username || user.email}</span>
          <span className="role-badge">{user.role}</span>
          <button className="btn-logout" onClick={logout}>Logout</button>
        </div>
      )}
    </nav>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="content">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<ProtectedRoute><Services /></ProtectedRoute>} />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}
