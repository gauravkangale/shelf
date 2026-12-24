import assert from 'node:assert/strict';
import test from 'node:test';
import { getPublicProfileUsername } from '../src/utils/profileRoute.js';

test('public profile routes select the profile instead of the workspace', () => {
  assert.equal(getPublicProfileUsername('/u/example'), 'example');
  assert.equal(getPublicProfileUsername('/u/ example '), 'example');
});

test('incomplete or unrelated routes use the workspace', () => {
  for (const route of ['/', '/u', '/u/', '/u/ ', '/library', '/other/u/example']) {
    assert.equal(getPublicProfileUsername(route), null);
  }
});
