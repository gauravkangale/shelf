import assert from 'node:assert/strict';
import test from 'node:test';
import { getScratchpadContent, setScratchpadContent } from '../src/utils/scratchpadStore.js';

const key = 'notebook-test';

function stubGlobal(t, name, value) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  });
}

function mockRead(t, { result, error, openError } = {}) {
  const close = t.mock.fn();
  const getItem = t.mock.fn(() => '<p>Backup note</p>');
  stubGlobal(t, 'localStorage', { getItem });
  stubGlobal(t, 'indexedDB', {
    open() {
      const openRequest = {};
      queueMicrotask(() => {
        if (openError) {
          openRequest.onerror({ target: { error: openError } });
          return;
        }
        openRequest.onsuccess({
          target: {
            result: {
              close,
              transaction() {
                return {
                  objectStore() {
                    return {
                      get(requestedKey) {
                        assert.equal(requestedKey, key);
                        const request = { result, error };
                        queueMicrotask(() => error ? request.onerror() : request.onsuccess());
                        return request;
                      }
                    };
                  }
                };
              }
            }
          }
        });
      });
      return openRequest;
    }
  });
  t.mock.method(console, 'error', () => {});
  return { close, getItem };
}

test('restores the backup when reading from an open IndexedDB connection fails', async (t) => {
  const { close, getItem } = mockRead(t, { error: new Error('Read failed') });
  assert.equal(await getScratchpadContent(key), '<p>Backup note</p>');
  assert.equal(getItem.mock.calls[0].arguments[0], key);
  assert.equal(close.mock.callCount(), 1);
});

test('restores the backup when IndexedDB has no saved note', async (t) => {
  const { close } = mockRead(t);
  assert.equal(await getScratchpadContent(key), '<p>Backup note</p>');
  assert.equal(close.mock.callCount(), 1);
});

test('keeps a saved note, including an intentionally cleared one', async (t) => {
  for (const result of ['<p>Saved note</p>', '']) {
    await t.test(JSON.stringify(result), async (subtest) => {
      const { close, getItem } = mockRead(subtest, { result });
      assert.equal(await getScratchpadContent(key), result);
      assert.equal(getItem.mock.callCount(), 0);
      assert.equal(close.mock.callCount(), 1);
    });
  }
});

test('restores the backup when IndexedDB cannot open', async (t) => {
  const { close } = mockRead(t, { openError: new Error('Open failed') });
  assert.equal(await getScratchpadContent(key), '<p>Backup note</p>');
  assert.equal(close.mock.callCount(), 0);
});

for (const aborted of [false, true]) {
  test(`scratchpad write ${aborted ? 'keeps backup on abort' : 'waits for transaction commit'}`, async (t) => {
    const close = t.mock.fn();
    const backup = t.mock.fn();
    const errorLog = t.mock.method(console, 'error', () => {});
    let finishTransaction;
    const ready = new Promise((resolve) => { finishTransaction = resolve; });
    const transaction = {
      error: aborted ? new Error('Write transaction failed') : null,
      objectStore: () => ({
        put(content, userKey) {
          assert.equal(content, 'draft');
          assert.equal(userKey, key);
          const request = {};
          queueMicrotask(() => {
            request.onsuccess?.();
            finishTransaction(transaction);
          });
          return request;
        }
      })
    };
    stubGlobal(t, 'localStorage', { setItem: backup });
    stubGlobal(t, 'indexedDB', {
      open() {
        const request = {};
        queueMicrotask(() => request.onsuccess({ target: {
          result: { close, transaction: () => transaction }
        } }));
        return request;
      }
    });
    const promise = setScratchpadContent(key, 'draft');
    await ready;
    assert.equal(close.mock.callCount(), 0);
    assert.deepEqual(backup.mock.calls[0].arguments, [key, 'draft']);
    if (aborted) transaction.onabort();
    else transaction.oncomplete();
    await promise;
    assert.equal(close.mock.callCount(), 1);
    assert.equal(errorLog.mock.callCount(), Number(aborted));
  });
}
