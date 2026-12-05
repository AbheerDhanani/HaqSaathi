// Single place for talking to the backend.
// VITE_API_BASE lets the frontend run on a different host (e.g. Vercel) from the API (e.g. Render).
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/**
 * fetch + safe JSON parsing. If the server answers with an HTML/text page (wrong URL, backend down,
 * hosting 404 page), this throws a readable error instead of "Unexpected token '<' ... is not valid JSON".
 */
export async function apiFetch(path, { json, token, timeoutMs = 30000, ...init } = {}) {
  const headers = { ...(init.headers || {}) };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(apiUrl(path), {
      ...init,
      headers,
      body: json !== undefined ? JSON.stringify(json) : init.body,
      signal: init.signal || (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new ApiError('The server took too long to answer. Please check your internet and try again.', 0);
    }
    throw new ApiError('Could not reach the Haq Saathi server. Please check your internet connection and try again.', 0);
  }

  const type = res.headers.get('content-type') || '';
  let data = null;
  if (type.includes('application/json')) {
    data = await res.json().catch(() => null);
  } else {
    const text = await res.text().catch(() => '');
    const snippet = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (res.status === 413) throw new ApiError('The file is too large for the server. Please use a smaller photo.', 413);
    throw new ApiError(
      `The app could not reach its server (got "${snippet || `HTTP ${res.status}`}" instead of data). ` +
        'If this keeps happening, the backend is not running or VITE_API_BASE points to the wrong address.',
      res.status
    );
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (HTTP ${res.status}).`, res.status, data);
  }
  return data;
}
