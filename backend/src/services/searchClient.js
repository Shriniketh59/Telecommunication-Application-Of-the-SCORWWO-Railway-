const env = require('../config/env');
const HttpError = require('../utils/httpError');

/**
 * Client for the internal Python FastAPI search service.
 * The Python service is never exposed publicly; Node is the only gateway.
 */
async function callSearchService(pathname, params) {
  const url = new URL(pathname, env.SEARCH_SERVICE_URL);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }

  let res;
  try {
    res = await fetch(url, {
      headers: { 'X-Internal-Api-Key': env.SEARCH_SERVICE_API_KEY, Accept: 'application/json' },
      signal: AbortSignal.timeout(env.SEARCH_SERVICE_TIMEOUT_MS),
    });
  } catch (err) {
    console.error('[search] service unreachable:', err.message);
    throw new HttpError(503, 'Search service is temporarily unavailable. Please try again shortly.');
  }

  const body = await res.json().catch(() => null);
  if (res.status === 400 || res.status === 422) {
    // Invalid query — pass the user-facing message through.
    const detail = body?.detail;
    const message = typeof detail === 'string' ? detail : 'Invalid search input';
    throw new HttpError(400, message);
  }
  if (!res.ok || !body) {
    console.error('[search] service error', res.status, body);
    throw new HttpError(502, 'Search failed. Please try again.');
  }
  return body;
}

const search = ({ q, page, pageSize }) => callSearchService('/internal/search', { q, page, page_size: pageSize });
const suggest = ({ q }) => callSearchService('/internal/suggest', { q, limit: 8 });
const health = () => callSearchService('/internal/health', {});

module.exports = { search, suggest, health };
