import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import authSecurity from '../server/authSecurity.cjs';

const { deliverOtpEmail, generateOtp, requireJwtSecret } = authSecurity;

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


test('OTP delivery succeeds only when the provider accepts the email', async () => {
  const message = { to: 'test@example.invalid', subject: 'Test', html: 'Synthetic content' };
  let called = false;
  await deliverOtpEmail({ emails: { send: async payload => {
    called = true;
    assert.deepEqual(payload, message);
    return { data: { id: 'synthetic-receipt' }, error: null };
  } } }, message);
  assert.equal(called, true);
});

test('OTP provider failure is sanitized and never reported as successful', async () => {
  const supplied = { to: 'test@example.invalid' };
  const failures = [
    { emails: { send: async () => ({ data: null, error: { message: 'Sensitive test details' } }) } },
    { emails: { send: async () => { throw new Error('Sensitive test details'); } } },
    { emails: { send: async () => ({ data: { id: '' } }) } },
  ];
  await assert.rejects(deliverOtpEmail(null, supplied), /OTP email delivery not configured/);
  for (const client of failures) {
    await assert.rejects(deliverOtpEmail(client, supplied), { message: 'OTP email delivery failed.' });
  }
});
