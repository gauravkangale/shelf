import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import authSecurity from '../server/authSecurity.cjs';

const requireServer = createRequire(new URL('../server/package.json', import.meta.url));
const bcrypt = requireServer('bcryptjs');
const jwt = requireServer('jsonwebtoken');

test('bcrypt cost 10 hashes use unique salts and verify only the original password', async () => {
  const password = 'synthetic-password-for-test-only';
  const first = await bcrypt.hash(password, 10);
  const second = await bcrypt.hash(password, 10);
  assert.equal(bcrypt.getRounds(first), 10);
  assert.notEqual(first, second);
  assert.notEqual(first, password);
  assert.equal(await bcrypt.compare(password, first), true);
  assert.equal(await bcrypt.compare(password + '-wrong', first), false);
});

test('JWT library rejects expired tokens and tokens signed with another key', () => {
  const key = authSecurity.requireJwtSecret(randomBytes(32).toString('hex'));
  const unrelatedKey = randomBytes(32).toString('hex');
  const payload = { sub: 'synthetic-account' };
  const token = jwt.sign(payload, key, { expiresIn: '5m' });
  assert.equal(jwt.verify(token, key).sub, payload.sub);
  assert.throws(() => jwt.verify(token, unrelatedKey), /invalid signature/);
  const expired = jwt.sign(payload, key, { expiresIn: -60 });
  assert.throws(() => jwt.verify(expired, key), { name: 'TokenExpiredError' });
});
