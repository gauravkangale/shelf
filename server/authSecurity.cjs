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

module.exports = { generateOtp, requireJwtSecret };
