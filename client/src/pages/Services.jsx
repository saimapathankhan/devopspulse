import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export default function Services() {
  const { user } = useAuth();
  const isAdmin = !!user && String(user.role).toLowerCase() === 'admin';

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState({}); // per-row errors keyed by service _id

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null); // service _id when editing, null when adding
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [environment, setEnvironment] = useState('dev');

  // Separate flags so "Add" (editingId=null) still opens the form.
  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const colCount = isAdmin ? 7 : 6;

  useEffect(() => {
    fetchServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchServices() {
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/services');
      // Server list endpoint sends { services: [...] }.
      const list = Array.isArray(data) ? data : (data.services || []);
      setServices(list);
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
      // Update just this row's status and response time in place.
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

  function badgeClass(s) {
    switch (s.status) {
      case 'up': return 'badge badge-up';
      case 'down': return 'badge badge-down';
      default: return 'badge badge-unknown';
    }
  }

  return (
    <div className="page">
      <div className="header">
        <h1>Services</h1>
        <button className="btn btn-primary" onClick={openAddForm}>
          Add Service
        </button>
      </div>
      {error && <p className="error">{error}</p>}

      <table className="table">
        <thead>
          <tr>
            <th>Name</th><th>URL</th><th>Environment</th><th>Status</th><th>Response Time</th><th>Action</th>
            {isAdmin && <th>Delete</th>}
          </tr>
        </thead>
        <tbody>
          {loading
            ? <tr><td colSpan={colCount}>Loading…</td></tr>
            : services.length === 0
            ? <tr><td colSpan={colCount}>No services yet.</td></tr>
            : services.map(s => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td>{s.url}</td>
                  <td>{s.environment}</td>
                  <td><span className={badgeClass(s)}>{s.status}</span></td>
                  <td>{s.responseTimeMs != null ? `${s.responseTimeMs} ms` : '—'}</td>
                  <td>
                    <button
                      className="btn btn-check"
                      onClick={() => checkService(s)}
                      disabled={checkingId === s._id}
                    >
                      {checkingId === s._id ? 'Checking…' : 'Check now'}
                    </button>
                    <button
                      className="btn btn-outline"
                      onClick={() => openEditForm(s)}
                      style={{ marginLeft: '.25rem' }}
                    >
                      Edit
                    </button>
                    {actionError[s._id] && (
                      <span className="error" style={{ display: 'block', marginTop: '.25rem' }}>
                        {actionError[s._id]}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td>
                      <button
                        className="btn btn-danger"
                        onClick={() => deleteService(s)}
                        disabled={deletingId === s._id}
                      >
                        {deletingId === s._id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
        </tbody>
      </table>

      {showForm && (
        <div className="form-card">
          <h2>{editingId ? 'Edit Service' : 'Add Service'}</h2>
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
              URL
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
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
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Update' : 'Create'}
            </button>
            <button type="button" className="btn btn-outline" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
