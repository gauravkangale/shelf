const cache = new Map();
const inFlight = new Map();

function cacheKeyFor(url, options = {}) {
  return JSON.stringify([String(url), new Headers(options.headers).get('authorization') ?? '']);
}

export async function cachedFetch(url, options = {}, ttlMs = 20000, signal) {
  const cacheKey = cacheKeyFor(url, options);
  const cached = cache.get(cacheKey);
  const now = Date.now();

  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  if (cached && !signal?.aborted) {
    fetch(url, { ...options, signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (cache.get(cacheKey) === cached) {
          cache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
        }
      })
      .catch(() => {});

    return cached.data;
  }

  const request = Symbol();
  inFlight.set(cacheKey, request);
  try {
    const res = await fetch(url, { ...options, signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (inFlight.get(cacheKey) === request) {
      cache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
    }
    return data;
  } finally {
    if (inFlight.get(cacheKey) === request) inFlight.delete(cacheKey);
  }
}

export function getCached(url, options = {}) {
  const cached = cache.get(cacheKeyFor(url, options));
  return cached?.data ?? null;
}

export function invalidateCache(urlPrefix) {
  for (const key of inFlight.keys()) {
    if (JSON.parse(key)[0].startsWith(urlPrefix)) inFlight.delete(key);
  }
  for (const key of cache.keys()) {
    if (JSON.parse(key)[0].startsWith(urlPrefix)) cache.delete(key);
  }
}
