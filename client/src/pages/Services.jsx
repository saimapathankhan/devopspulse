import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

function statusLabel(s) {
  if (s === 'up') return 'Healthy';
  if (s === 'down') return 'Down';
  return 'Unknown';
}

function lastCheck(s) {
  const ts = s.lastCheckedAt || s.updatedAt;
  if (!ts) return '—';
  const d = new Date(ts);
  return isNaN(d) ? '—' : d.toLocaleTimeString();
}

export default function Services() {
  const { user } = useAuth();
  const isAdmin = !!user && String(user.role).toLowerCase() === 'admin';

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState({});

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [environment, setEnvironment] = useState('dev');

  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    fetchServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchServices() {
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/services');
      setServices(Array.isArray(data) ? data : (data.services || []));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openAddForm() {
    setEditingId(null);
    setName('');
    setUrl('');
    setEnvironment('dev');
    setShowForm(true);
  }

  function openEditForm(service) {
    setEditingId(service._id);
    setName(service.name);
    setUrl(service.url);
    setEnvironment(service.environment || 'dev');
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setName('');
    setUrl('');
    setEnvironment('dev');
  }

  async function submitService(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = JSON.stringify({ name, url, environment });
      if (editingId) {
        await api(`/api/services/${editingId}`, { method: 'PUT', body });
      } else {
        await api('/api/services', { method: 'POST', body });
      }
      closeForm();
      await fetchServices();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function checkService(service) {
    setCheckingId(service._id);
    setActionError(prev => ({ ...prev, [service._id]: '' }));
    try {
      const data = await api(`/api/services/${service._id}/check`, { method: 'POST' });
      const updated = data && data.service ? data.service : service;
      setServices(prev => prev.map(s => (s._id === updated._id ? updated : s)));
    } catch (err) {
      setActionError(prev => ({ ...prev, [service._id]: err.message }));
    } finally {
      setCheckingId(null);
    }
  }

  async function deleteService(service) {
    if (!window.confirm(`Delete "${service.name}"?`)) return;
    setDeletingId(service._id);
    setActionError(prev => ({ ...prev, [service._id]: '' }));
    try {
      await api(`/api/services/${service._id}`, { method: 'DELETE' });
      setServices(prev => prev.filter(s => s._id !== service._id));
    } catch (err) {
      setActionError(prev => ({ ...prev, [service._id]: err.message }));
    } finally {
      setDeletingId(null);
    }
  }

  const badgeClass = s =>
    `badge badge-${s.status === 'up' || s.status === 'down' ? s.status : 'unknown'}`;

  const up = services.filter(s => s.status === 'up').length;
  const downList = services.filter(s => s.status === 'down');

  const visible = services.filter(s => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Operations / Services</span>
          <h1>Services</h1>
          <p>Manage monitored endpoints and review their latest health checks.</p>
        </div>
        <div className="head-actions">
          <button className="btn-primary" onClick={openAddForm}>+ Add service</button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="stat-grid three">
        <div className="card stat-card">
          <div className="eyebrow">Monitored services</div>
          <div className="stat-value">{services.length}</div>
          <div className="stat-sub">All environments</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Healthy</div>
          <div className="stat-value">{up}</div>
          <div className="stat-sub">Latest check succeeded</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Down</div>
          <div className="stat-value">{downList.length}</div>
          <div className={`stat-sub ${downList.length ? 'bad' : ''}`}>
            {downList.length ? downList.map(s => s.name).join(', ') : 'No failing services'}
          </div>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-head">
          <div>
            <h3>Monitored endpoints</h3>
            <div className="card-sub">{visible.length} of {services.length} services shown</div>
          </div>
          <div className="toolbar">
            <input
              type="text"
              placeholder="Search services"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="up">Healthy</option>
              <option value="down">Down</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Health check URL</th>
                <th>Status</th>
                <th>Response</th>
                <th>Last check</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="empty">Loading…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan={6} className="empty">No services found.</td></tr>
              ) : (
                visible.map(s => (
                  <tr key={s._id} className={s.status === 'down' ? 'row-down' : ''}>
                    <td>
                      <div className="svc-name">{s.name}</div>
                      <div className={`svc-env ${s.status === 'down' ? 'bad' : ''}`}>{s.environment}</div>
                    </td>
                    <td className="url">{s.url}</td>
                    <td><span className={badgeClass(s)}>{statusLabel(s.status)}</span></td>
                    <td className="url">{s.responseTimeMs != null ? `${s.responseTimeMs} ms` : '—'}</td>
                    <td className="url">{lastCheck(s)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn-check btn-sm"
                          onClick={() => checkService(s)}
                          disabled={checkingId === s._id}
                        >
                          {checkingId === s._id ? 'Checking…' : 'Check now'}
                        </button>
                        <button className="btn-outline btn-sm" onClick={() => openEditForm(s)}>Edit</button>
                        {isAdmin && (
                          <button
                            className="btn-danger btn-sm"
                            onClick={() => deleteService(s)}
                            disabled={deletingId === s._id}
                          >
                            {deletingId === s._id ? 'Deleting…' : 'Delete'}
                          </button>
                        )}
                      </div>
                      {actionError[s._id] && <div className="error">{actionError[s._id]}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="table-foot">Showing {visible.length} of {services.length} services</div>
      </div>

      <div className="note-card">
        <div>
          <b>Health checks</b>
          <span>Services are checked automatically every 60 seconds. You can also run “Check now” on any service. Each request times out after 5 seconds.</span>
        </div>
        <span className="mono">5s timeout</span>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={closeForm}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingId ? 'Edit service' : 'Add service'}</h2>
            <form onSubmit={submitService}>
              <label>
                Name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>
              <label>
                Health check URL
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/health"
                  required
                />
              </label>
              <label>
                Environment
                <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                  <option value="dev">dev</option>
                  <option value="staging">staging</option>
                  <option value="prod">prod</option>
                </select>
              </label>
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={closeForm} disabled={saving}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}