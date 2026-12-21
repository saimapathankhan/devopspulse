import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../api';

const LINE_COLORS = ['#16a34a', '#2563eb', '#d97706', '#9333ea', '#0891b2', '#dc2626'];

function statusLabel(s) {
  if (s === 'up') return 'Healthy';
  if (s === 'down') return 'Down';
  return 'Unknown';
}

function uptimeClass(pct) {
  if (pct >= 99) return 'green';
  if (pct >= 95) return 'amber';
  return 'red';
}

export default function Dashboard() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [hours, setHours] = useState(24);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState(null);
  const [analyticsError, setAnalyticsError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api('/api/services');
      setServices(Array.isArray(data) ? data : (data.services || []));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Analytics has its own error state so a failure never breaks the rest of the page.
  const loadAnalytics = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([
        api(`/api/analytics/summary?hours=${hours}`),
        api(`/api/analytics/history?hours=${hours}`),
      ]);
      setSummary(s);
      setHistory(h);
      setAnalyticsError('');
    } catch (err) {
      setAnalyticsError(err.message);
    }
  }, [hours]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    loadAnalytics();
    const t = setInterval(loadAnalytics, 30000);
    return () => clearInterval(t);
  }, [loadAnalytics]);

  function refreshAll() {
    load();
    loadAnalytics();
  }

  const total = services.length;
  const up = services.filter(s => s.status === 'up').length;
  const downList = services.filter(s => s.status === 'down');
  const down = downList.length;
  const unknown = total - up - down;
  const withTime = services.filter(s => s.responseTimeMs != null);
  const avg = withTime.length
    ? Math.round(withTime.reduce((sum, s) => sum + s.responseTimeMs, 0) / withTime.length)
    : null;
  const maxTime = Math.max(1, ...withTime.map(s => s.responseTimeMs));

  const segs = [
    { v: up, color: '#16a34a' },
    { v: down, color: '#dc2626' },
    { v: unknown, color: '#a8a29e' },
  ];
  let acc = 0;
  const arcs = segs.map(s => {
    const pct = total ? (s.v / total) * 100 : 0;
    const arc = { pct, offset: 25 - acc, color: s.color };
    acc += pct;
    return arc;
  });

  const barClass = ms => (ms < 500 ? 'green' : ms < 1000 ? 'amber' : 'red');
  // Down services first, then the rest
  const recent = [...services]
    .sort((a, b) => (b.status === 'down') - (a.status === 'down'))
    .slice(0, 5);

  // Chart helpers: short ranges show clock time, the 7 day range shows the date too.
  const tickFmt = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return hours > 24
      ? d.toLocaleDateString([], { day: 'numeric', month: 'short' })
      : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  const labelFmt = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString();
  };

  const chartPoints = history ? history.points : [];
  const chartServices = history ? history.services : [];
  const overallPct = summary && summary.overall ? summary.overall.uptimePct : null;
  const overallChecks = summary && summary.overall ? summary.overall.checks : 0;

  if (loading) return <div className="loading">Loading…</div>;

  let headline = 'No services yet';
  let detail = 'Add your first service to start monitoring.';
  if (total > 0 && down === 0) {
    headline = 'All systems operational';
    detail = 'Every monitored service passed its latest health check.';
  } else if (down > 0) {
    headline = down === 1 ? 'One service needs attention' : `${down} services need attention`;
    detail = `${downList.map(s => s.name).join(', ')} failed the latest health check.`;
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Operations / Overview</span>
          <h1>Overview</h1>
          <p>Monitor service health and response times across your workspace.</p>
        </div>
        <div className="head-actions">
          <button className="btn-outline" onClick={refreshAll}>Refresh</button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="banner">
        <span className="eyebrow">
          <span className={`dot-live ${down > 0 ? 'bad' : ''}`} />Live health / Production
        </span>
        <h2>{headline}</h2>
        <p>{detail}</p>
        <svg className="pulse" viewBox="0 0 400 120" preserveAspectRatio="none" fill="none">
          <polyline points="0,80 90,80 110,78 130,20 150,100 175,60 200,60 215,40 235,85 260,70 400,70"
            stroke="#bef264" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="stat-grid">
        <div className="card stat-card">
          <div className="eyebrow">Monitored services</div>
          <div className="stat-value">{total}</div>
          <div className="stat-sub">{up} healthy · {down} down</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Healthy</div>
          <div className="stat-value">{up}</div>
          <div className="stat-sub">Latest check succeeded</div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Down</div>
          <div className="stat-value">{down}</div>
          <div className={`stat-sub ${down > 0 ? 'bad' : ''}`}>
            {down > 0 ? downList.map(s => s.name).join(', ') : 'No failing services'}
          </div>
        </div>
        <div className="card stat-card">
          <div className="eyebrow">Average response</div>
          <div className="stat-value">{avg != null ? `${avg} ms` : '—'}</div>
          <div className="stat-sub">Across checked services</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Service status</h3>
          <div className="card-sub">Current distribution</div>
          <div className="donut-wrap">
            <svg className="donut" viewBox="0 0 42 42">
              <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f1f1ef" strokeWidth="5" />
              {total > 0 && arcs.map((a, i) => a.pct > 0 && (
                <circle
                  key={i} cx="21" cy="21" r="15.915" fill="none"
                  stroke={a.color} strokeWidth="5"
                  strokeDasharray={`${a.pct} ${100 - a.pct}`}
                  strokeDashoffset={a.offset}
                />
              ))}
              <text x="21" y="22.5" textAnchor="middle" className="donut-num">{total}</text>
              <text x="21" y="27" textAnchor="middle" className="donut-sub">services</text>
            </svg>
            <ul className="legend">
              <li><span className="dot green" /> Healthy <b>{up}</b></li>
              <li><span className="dot red" /> Down <b>{down}</b></li>
              <li><span className="dot gray" /> Unknown <b>{unknown}</b></li>
            </ul>
          </div>
        </div>

        <div className="card">
          <h3>Response time</h3>
          <div className="card-sub">Latest check per service</div>
          {withTime.length === 0 ? (
            <p className="empty-note">No checks yet. Use “Check now” on the Services page.</p>
          ) : (
            <div className="bars">
              {withTime.map(s => (
                <div className="bar-row" key={s._id}>
                  <span className="bar-name">{s.name}</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${barClass(s.responseTimeMs)}`}
                      style={{ width: `${Math.max(4, (s.responseTimeMs / maxTime) * 100)}%` }}
                    />
                  </div>
                  <span className="bar-val">{s.responseTimeMs} ms</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="section-head">
        <div>
          <h3>Analytics</h3>
          <div className="card-sub">Built from every automatic and manual health check</div>
        </div>
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
          <option value={1}>Last hour</option>
          <option value={24}>Last 24 hours</option>
          <option value={168}>Last 7 days</option>
        </select>
      </div>

      {analyticsError && <p className="error">{analyticsError}</p>}

      <div className="grid-2">
        <div className="card">
          <h3>Uptime</h3>
          <div className="card-sub">
            {overallPct != null
              ? `${overallPct}% overall · ${overallChecks} checks`
              : 'No checks in this period yet'}
          </div>
          {!summary || summary.services.length === 0 ? (
            <p className="empty-note">No services yet.</p>
          ) : (
            <div className="bars">
              {summary.services.map(s => (
                <div className="bar-row" key={s.serviceId}>
                  <span className="bar-name">{s.name}</span>
                  <div className="bar-track">
                    {s.uptimePct != null && (
                      <div
                        className={`bar-fill ${uptimeClass(s.uptimePct)}`}
                        style={{ width: `${Math.max(2, s.uptimePct)}%` }}
                      />
                    )}
                  </div>
                  <span className="bar-val">{s.uptimePct != null ? `${s.uptimePct}%` : 'No data'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Response time trend</h3>
          <div className="card-sub">Average of successful checks per service</div>
          {chartPoints.length === 0 ? (
            <p className="empty-note">No successful checks in this period yet.</p>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartPoints} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="t" tickFormatter={tickFmt} tick={{ fontSize: 11 }} minTickGap={28} />
                  <YAxis tick={{ fontSize: 11 }} width={56} unit=" ms" />
                  <Tooltip labelFormatter={labelFmt} formatter={(v) => `${v} ms`} />
                  <Legend />
                  {chartServices.map((s, i) => (
                    <Line
                      key={s.id}
                      type="monotone"
                      dataKey={s.id}
                      name={s.name}
                      stroke={LINE_COLORS[i % LINE_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card table-card">
        <div className="card-head">
          <div>
            <h3>Services</h3>
            <div className="card-sub">Failing services are listed first</div>
          </div>
          <Link to="/services">View all services →</Link>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Service</th><th>Health check URL</th><th>Status</th><th>Response</th></tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr><td colSpan={4} className="empty">No services yet.</td></tr>
              ) : recent.map(s => (
                <tr key={s._id} className={s.status === 'down' ? 'row-down' : ''}>
                  <td>
                    <div className="svc-name">{s.name}</div>
                    <div className="svc-env">{s.environment}</div>
                  </td>
                  <td className="url">{s.url}</td>
                  <td><span className={`badge badge-${s.status === 'up' || s.status === 'down' ? s.status : 'unknown'}`}>{statusLabel(s.status)}</span></td>
                  <td className="url">{s.responseTimeMs != null ? `${s.responseTimeMs} ms` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}