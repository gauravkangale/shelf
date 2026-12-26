import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeShortcuts } from '../src/hooks/useShelfShortcuts.js';
import { INITIAL_SHORTCUTS } from '../src/constants.js';

test('legacy custom shortcuts survive alongside preset cards and numeric keys', () => {
  const custom = { id: 123, title: 'LeetCode', url: 'https://leetcode.com/', shortcut_key: '1' };
  const recovered = mergeShortcuts(INITIAL_SHORTCUTS, [custom, INITIAL_SHORTCUTS[0]]);
  assert.equal(recovered.length, INITIAL_SHORTCUTS.length + 1);
  assert.equal(recovered.at(-1).shortcutKey, '1');
  assert.equal(recovered.at(-1).title, 'LeetCode');
});

test('empty lists remain empty and recovered IDs do not collide', () => {
  assert.deepEqual(mergeShortcuts([]), []);
  const sameId = [
    { id: 1, title: 'a', url: 'https://example.com/a', shortcutKey: '1' },
    { id: 1, title: 'b', url: 'https://example.com/b', shortcutKey: '2' },
    { id: 3, title: 'bad', url: 'javascript:alert(1)' }
  ];
  const result = mergeShortcuts(sameId);
  assert.equal(result.length, 2);
  assert.notEqual(result[0].id, result[1].id);
});
