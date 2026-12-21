import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

function fmt(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return isNaN(d) ? '—' : d.toLocaleString();
}

export default function Incidents() {
  const { user } = useAuth();
  const isAdmin = !!user && String(user.role).toLowerCase() === 'admin';
  const myId = user && (user.id || user._id);

  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState({});
  const [filter, setFilter] = useState('open');
  const [busyId, setBusyId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [service, setService] = useState('');
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [saving, setSaving] = useState(false);

  const [suggestions, setSuggestions] = useState({});
  const [suggesting, setSuggesting] = useState(null);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    api('/api/services')
      .then((d) => setServices(d.services || []))
      .catch(() => {});
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const qs = filter === 'all' ? '' : `?status=${filter}`;
      const data = await api(`/api/incidents${qs}`);
      setIncidents(data.incidents || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function replace(updated) {
    setIncidents((prev) => {
      const next = prev.map((i) => (i._id === updated._id ? updated : i));
      // Drop it from the list if it no longer matches the filter.
      return filter === 'all' ? next : next.filter((i) => i.status === filter);
    });
  }

  async function act(incident, fn) {
    setBusyId(incident._id);
    setActionError((p) => ({ ...p, [incident._id]: '' }));
    try {
      const data = await fn();
      if (data && data.incident) replace(data.incident);
      else setIncidents((p) => p.filter((i) => i._id !== incident._id));
    } catch (err) {
      setActionError((p) => ({ ...p, [incident._id]: err.message }));
    } finally {
      setBusyId(null);
    }
  }

  const resolve = (i) => act(i, () => api(`/api/incidents/${i._id}/resolve`, { method: 'POST' }));

  const assign = (i, userId) =>
    act(i, () =>
      api(`/api/incidents/${i._id}`, { method: 'PUT', body: JSON.stringify({ assignedTo: userId }) })
    );

  const remove = (i) => {
    if (!window.confirm(`Delete "${i.title}"?`)) return;
    act(i, () => api(`/api/incidents/${i._id}`, { method: 'DELETE' }));
  };

  // Ask the backend for an AI suggestion for one incident.
  async function suggest(i) {
    setSuggesting(i._id);
    setActionError((p) => ({ ...p, [i._id]: '' }));
    try {
      const data = await api(`/api/incidents/${i._id}/suggest`, { method: 'POST' });
      setSuggestions((p) => ({ ...p, [i._id]: data.suggestion }));
    } catch (err) {
      setActionError((p) => ({ ...p, [i._id]: err.message }));
    } finally {
      setSuggesting(null);
    }
  }

  function openForm() {
    setService(services[0] ? services[0]._id : '');
    setTitle('');
    setSeverity('medium');
    setShowForm(true);
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api('/api/incidents', {
        method: 'POST',
        body: JSON.stringify({ service, title, severity }),
      });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const openCount = incidents.filter((i) => i.status === 'open').length;
  const highCount = incidents.filter((i) => i.status === 'open' && i.severity === 'high').length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Operations / Incidents</span>
          <h1>Incidents</h1>
          <p>Incidents open automatically when a service goes down and resolve when it recovers.</p>
        </div>
        <div className="head-actions">
          <button className="btn-primary" onClick={openForm} disabled={services.length === 0}>
            + New incident
          </button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="stat-grid three">
        <div className="card stat-card">
          <div className="eyebrow">Shown</div>
          <div className="stat-value">{incidents.length}</div>
          <div className="stat-sub">Matching current filter</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Open</div>
          <div className="stat-value">{openCount}</div>
          <div className="stat-sub">Need attention</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">High severity</div>
          <div className="stat-value">{highCount}</div>
          <div className={`stat-sub ${highCount ? 'bad' : ''}`}>
            {highCount ? 'Open and high severity' : 'None open'}
          </div>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-head">
          <div>
            <h3>Incident log</h3>
            <div className="card-sub">{incidents.length} incidents</div>
          </div>
          <div className="toolbar">
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Incident</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Assigned to</th>
                <th>Opened</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="empty">Loading…</td></tr>
              ) : incidents.length === 0 ? (
                <tr><td colSpan={6} className="empty">No incidents found.</td></tr>
              ) : (
                incidents.map((i) => {
                  const mine = i.assignedTo && String(i.assignedTo._id) === String(myId);
                  const busy = busyId === i._id;
                  return (
                    <tr key={i._id}>
                      <td>
                        <div className="svc-name">{i.title}</div>
                        <div className="svc-env">
                          {i.service ? i.service.name : 'deleted service'} · {i.source}
                        </div>
                      </td>
                      <td><span className={`badge badge-sev-${i.severity}`}>{i.severity}</span></td>
                      <td>
                        <span className={`badge ${i.status === 'open' ? 'badge-down' : 'badge-up'}`}>
                          {i.status}
                        </span>
                      </td>
                      <td className="url">{i.assignedTo ? i.assignedTo.username : 'Unassigned'}</td>
                      <td className="url">{fmt(i.openedAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="btn-outline btn-sm"
                            disabled={suggesting === i._id}
                            onClick={() => suggest(i)}
                          >
                            {suggesting === i._id ? 'Thinking…' : 'AI suggestion'}
                          </button>
                          {i.status === 'open' && (
                            <button className="btn-check btn-sm" disabled={busy} onClick={() => resolve(i)}>
                              Resolve
                            </button>
                          )}
                          {mine ? (
                            <button className="btn-outline btn-sm" disabled={busy} onClick={() => assign(i, null)}>
                              Unassign
                            </button>
                          ) : (
                            <button className="btn-outline btn-sm" disabled={busy} onClick={() => assign(i, myId)}>
                              Assign to me
                            </button>
                          )}
                          {isAdmin && (
                            <button className="btn-danger btn-sm" disabled={busy} onClick={() => remove(i)}>
                              Delete
                            </button>
                          )}
                        </div>
                        {actionError[i._id] && <div className="error">{actionError[i._id]}</div>}
                        {suggestions[i._id] && <div className="ai-box">{suggestions[i._id]}</div>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>New incident</h2>
            <form onSubmit={submit}>
              <label>
                Service
                <select value={service} onChange={(e) => setService(e.target.value)} required>
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Title
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  minLength={3}
                  maxLength={120}
                  required
                />
              </label>
              <label>
                Severity
                <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                </select>
              </label>
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setShowForm(false)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}