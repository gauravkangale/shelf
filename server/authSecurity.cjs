const { randomInt } = require('node:crypto');

// The upper limit is exclusive: all six-digit values, including 999999,
// are available without the bias of Math.random().
function generateOtp() {
  return String(randomInt(100000, 1000000));
}

// Require explicit configuration in every environment. The caller must
// generate this value using a CSPRNG; minimum length is not an entropy test.
function requireJwtSecret(value) {
  if (typeof value !== 'string' ||
      value.trim() !== value ||
      Buffer.byteLength(value, 'utf8') < 32 ||
      new Set(value).size < 2) {
    throw new Error('JWT_SECRET must be configured with at least 32 bytes of securely generated random data.');
  }
  return value;
}

// Resend can report a rejected request as a returned error, not an exception.
// Never return provider error contents to a user or an authentication log.
async function deliverOtpEmail(client, message) {
  if (!client || typeof client.emails?.send !== 'function') {
    throw new Error('OTP email delivery not configured.');
  }
  try {
    const result = await client.emails.send(message);
    if (result?.error || typeof result?.data?.id !== 'string' || !result.data.id) {
      throw new Error('OTP email not accepted.');
    }
  } catch {
    throw new Error('OTP email delivery failed.');
  }
}

module.exports = { deliverOtpEmail, generateOtp, requireJwtSecret };
