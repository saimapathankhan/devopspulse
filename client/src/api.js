// Shared fetch wrapper for the backend API.
// Sends/receives JSON, attaches the auth token from localStorage,
// and turns backend error bodies into readable Error messages.

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401) localStorage.removeItem('token');
    throw new Error(messageFromBody(data, res.status));
  }
  return data;
}

// Validation failures arrive as { errors: [{ msg }] } (express-validator);
// every other backend error arrives as { message }. The error handler can
// also send { message, errors: ['...', ...] } (Mongoose) — handle both.
function messageFromBody(data, status) {
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    const parts = data.errors
      .map((e) => (typeof e === 'string' ? e : e && e.msg))
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
  }
  return data.message || data.error || `Request failed: ${status}`;
}
