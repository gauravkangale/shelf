import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewportStore } from '../src/utils/viewportStore.js';

for (const modern of [true, false]) {
  test(`viewport store reads current breakpoint and unsubscribes (${modern ? 'modern' : 'legacy'})`, () => {
    const callbacks = new Set();
    const media = { matches: false };
    const register = listener => callbacks.add(listener);
    const unregister = listener => callbacks.delete(listener);
    if (modern) {
      media.addEventListener = (event, f) => { assert.equal(event, 'change'); register(f); };
      media.removeEventListener = (event, f) => { assert.equal(event, 'change'); unregister(f); };
    } else {
      media.addListener = register;
      media.removeListener = unregister;
    }
    const store = createViewportStore(query => {
      assert.equal(query, '(max-width: 600px)');
      return media;
    }, 600);
    assert.equal(store.getSnapshot(), false);
    let changes = 0;
    const unsubscribe = store.subscribe(() => changes++);
    media.matches = true;
    for (const callback of callbacks) callback({ matches: true });
    assert.equal(changes, 1);
    assert.equal(store.getSnapshot(), true);
    unsubscribe();
    assert.equal(callbacks.size, 0);
  });
}

test('viewport store has a deterministic server snapshot without window', () => {
  const store = createViewportStore(null);
  assert.equal(store.getServerSnapshot(), false);
  assert.equal(store.getSnapshot(), false);
  assert.doesNotThrow(() => store.subscribe(() => {})());
});
