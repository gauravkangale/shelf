import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import authSecurity from '../server/authSecurity.cjs';

const { generateOtp, requireJwtSecret } = authSecurity;

test('every generated OTP consists of exactly six digits in the expected range', () => {
  for (let i = 0; i < 1000; i += 1) {
    const otp = generateOtp();
    assert.match(otp, /^[1-9][0-9]{5}$/);
    assert.ok(Number(otp) >= 100000 && Number(otp) <= 999999);
  }
});

test('JWT signing configuration fails closed if secret is absent or obviously weak', () => {
  for (const value of [undefined, null, 123, '', ' ', 'too-short', 'x'.repeat(64), ' '.repeat(64)]) {
    assert.throws(() => requireJwtSecret(value), /JWT_SECRET must be configured/);
  }
});

test('a securely generated signing secret is accepted without transformation', () => {
  const generated = randomBytes(32).toString('hex');
  assert.equal(requireJwtSecret(generated), generated);
  assert.throws(() => requireJwtSecret(` ${generated}`), /JWT_SECRET must be configured/);
});
