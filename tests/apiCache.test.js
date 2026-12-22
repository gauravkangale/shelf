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

test('invalidating a prefix also invalidates initial requests in flight', async (t) => {
  const url = '/teammates/mutual';
  const options = { headers: { Authorization: 'Bearer test' } };
  let finish;
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finish = resolve; }));
  const pending = cachedFetch(url, options);
  invalidateCache('/teammates');
  finish({ ok: true, json: async () => ['obsolete'] });
  assert.deepEqual(await pending, ['obsolete']);
  assert.equal(getCached(url, options), null);
});

test('an older initial response cannot overwrite a newer response', async (t) => {
  const url = '/initial-race';
  const completions = [];
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => completions.push(resolve)));
  const first = cachedFetch(url);
  const second = cachedFetch(url);
  completions[1]({ ok: true, json: async () => ['new'] });
  await second;
  completions[0]({ ok: true, json: async () => ['old'] });
  await first;
  assert.deepEqual(getCached(url), ['new']);
});

test('authorization headers are case-insensitive and support Headers instances', async (t) => {
  const url = '/authenticated-cache';
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (_url, { headers }) => {
    requests++;
    return { ok: true, json: async () => new Headers(headers).get('authorization') };
  });
  assert.equal(await cachedFetch(url, { headers: { authorization: 'Bearer first' } }), 'Bearer first');
  assert.equal(await cachedFetch(url, { headers: new Headers({ Authorization: 'Bearer second' }) }), 'Bearer second');
  assert.equal(await cachedFetch(url, { headers: { Authorization: 'Bearer first' } }), 'Bearer first');
  assert.equal(requests, 2);
  invalidateCache('/authenticated');
  assert.equal(getCached(url, { headers: { authorization: 'Bearer first' } }), null);
  assert.equal(getCached(url, { headers: new Headers({ Authorization: 'Bearer second' }) }), null);
});

test('distinct resource and authorization combinations cannot collide', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    const response = ++requests;
    return { ok: true, json: async () => response };
  });
  assert.equal(await cachedFetch('/collision', { headers: { Authorization: 'Bearer sample' } }), 1);
  assert.equal(await cachedFetch('/collisionBearer sample'), 2);
  assert.equal(requests, 2);
});
