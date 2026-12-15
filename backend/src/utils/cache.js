/**
 * Small in-memory cache for public data that many visitors read and few people change.
 * Simultaneous requests share one database query. Failed loads are not kept.
 */
const store = new Map();

function cached(key, ttlSeconds, load) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const entry = { value: Promise.resolve().then(load), expires: Date.now() + ttlSeconds * 1000 };
  store.set(key, entry);
  entry.value.catch(() => store.get(key) === entry && store.delete(key));
  return entry.value;
}

/** Call after a write so visitors see the change at once. */
const invalidate = (...keys) => keys.forEach((k) => store.delete(k));

module.exports = { cached, invalidate };
