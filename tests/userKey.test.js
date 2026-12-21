import assert from 'node:assert/strict';
import test from 'node:test';
import { userKey, uGet, uSet, uRemove } from '../src/utils/userKey.js';

function storage(t) {
  const saved = new Map();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
      removeItem: (key) => saved.delete(key)
    }
  });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  return saved;
}

test('saved preferences do not cross profile boundaries or leak into guest state', (t) => {
  const saved = storage(t);
  uSet('layout', 'list');
  saved.set('shelf_current_user', JSON.stringify({ id: 'reader-one' }));
  assert.equal(uGet('layout', 'grid'), 'grid');
  uSet('layout', 'compact');
  saved.set('shelf_current_user', JSON.stringify({ id: 'reader-two' }));
  assert.equal(uGet('layout', 'grid'), 'grid');
  saved.set('shelf_current_user', JSON.stringify({ id: 'reader-one' }));
  assert.equal(uGet('layout'), 'compact');
  uRemove('layout');
  saved.delete('shelf_current_user');
  assert.equal(uGet('layout'), 'list');
});

test('malformed saved preferences fall back and email identifiers are escaped', (t) => {
  const saved = storage(t);
  saved.set('shelf_current_user', JSON.stringify({ email: 'reader+label@example.test' }));
  assert.equal(userKey('layout'), 'reader%2Blabel%40example.test__layout');
  saved.set(userKey('layout'), '{broken');
  assert.equal(uGet('layout', 'grid'), 'grid');
});
