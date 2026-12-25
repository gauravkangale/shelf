import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import profileSecurity from '../server/profileSecurity.cjs';
const { isSafeUsername, userDataPath, canViewProfile } = profileSecurity;

test('local storage never accepts path or control-character usernames', () => {
  for (const name of ['../data', '/absolute', 'nested/name', '..\\outside', '.', '..', '', null, {}, 'with space', 'abc\x00def', 'x'.repeat(181)]) {
    assert.equal(isSafeUsername(name), false);
    assert.throws(() => userDataPath('/tmp/shelf-fixture', name));
  }
  for (const name of ['gaurav', 'reader_1', 'reader.name', 'marathi-लेखक']) {
    assert.equal(isSafeUsername(name), true);
    assert.equal(userDataPath('/tmp/shelf-fixture', name), path.join('/tmp/shelf-fixture', name + '.json'));
  }
});

test('private profiles may only be read by their authenticated owner', () => {
  const user = { id: 'owner', preferences: { privacy: { profilePublic: false } } };
  assert.equal(canViewProfile(user, null), false);
  assert.equal(canViewProfile(user, 'other'), false);
  assert.equal(canViewProfile(user, 'owner'), true);
  assert.equal(canViewProfile({ id: 'owner' }, null), true);
});
