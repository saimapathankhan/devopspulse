// Thin wrapper around the Gemini REST API (uses built-in fetch, Node 18+).
const TIMEOUT_MS = 20000;

function buildPrompt({ incident, service }) {
  return [
    'You are an experienced site reliability engineer helping a developer.',
    'A monitored service has an incident. Give a short, practical response.',
    '',
    `Service: ${service.name}`,
    `Environment: ${service.environment}`,
    `Health check URL: ${service.url}`,
    `Current status: ${service.status}`,
    `Last response time: ${service.responseTimeMs != null ? service.responseTimeMs + ' ms' : 'n/a'}`,
    `Incident: ${incident.title}`,
    `Severity: ${incident.severity}`,
    `Opened at: ${incident.openedAt ? new Date(incident.openedAt).toISOString() : 'n/a'}`,
    '',
    'Reply in plain text with these sections:',
    '1. Likely causes (max 3 bullets)',
    '2. Steps to investigate (max 4 numbered steps)',
    '3. Suggested fix or mitigation (max 3 bullets)',
    'Keep the whole answer under 200 words. Do not invent facts about the system.',
  ].join('\n');
}

async function getSuggestion({ incident, service }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    const err = new Error('AI suggestions are not configured on the server');
    err.status = 503;
    throw err;
  }

  // Clean the value so stray spaces, quotes or a "models/" prefix don't break the URL.
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^models\//, '');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt({ incident, service }) }] }],
      }),
      signal: controller.signal,
    });
  } catch (_e) {
    const err = new Error('Could not reach the AI service');
    err.status = 502;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    // Log Gemini's reason on the server only; never send it to the client.
    const detail = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
    console.error('Gemini error', res.status, detail.slice(0, 500));
    const err = new Error(`AI service returned an error (${res.status})`);
    err.status = 502;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  const parts = data.candidates && data.candidates[0] && data.candidates[0].content
    ? data.candidates[0].content.parts
    : null;
  const text = parts ? parts.map((p) => p.text || '').join('').trim() : '';

  if (!text) {
    const err = new Error('AI service returned an empty answer');
    err.status = 502;
    throw err;
  }
  return text;
}

module.exports = { getSuggestion, buildPrompt };