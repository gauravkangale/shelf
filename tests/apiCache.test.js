import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { cachedFetch, getCached, invalidateCache } from '../src/utils/apiCache.js';

test('a successful background refresh can cache a false value', async (t) => {
  const url = '/refresh-false';
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    const data = ++count === 1;
    return { ok: true, json: async () => data };
  });
  assert.equal(await cachedFetch(url, {}, 0), true);
  assert.equal(await cachedFetch(url), true);
  await setImmediate();
  assert.equal(getCached(url), false);
});

test('an invalidated entry is not revived by an older background refresh', async (t) => {
  const url = '/invalidated-refresh';
  let resolveRefresh;
  const refresh = new Promise((resolve) => { resolveRefresh = resolve; });
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () =>
    ++count === 1 ? { ok: true, json: async () => ['old'] } : refresh);
  await cachedFetch(url, {}, 0);
  assert.deepEqual(await cachedFetch(url), ['old']);
  invalidateCache(url);
  resolveRefresh({ ok: true, json: async () => ['obsolete'] });
  await setImmediate();
  assert.equal(getCached(url), null);
});
