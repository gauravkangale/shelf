import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(new URL('../server/package.json', import.meta.url));
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');

// Generated only in memory; no Google credentials or network requests.
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const audience = 'synthetic-shelf-client';
const idToken = jwt.sign(
  { email: 'test@example.invalid', sub: 'synthetic-user' },
  privateKey,
  { algorithm: 'RS256', keyid: 'synthetic-key', issuer: 'https://accounts.google.com', audience, expiresIn: '5m' },
);

function syntheticClient() {
  const client = new OAuth2Client(audience);
  // Replace only certificate retrieval. Signature, issuer, expiry and audience
  // checks still execute the installed Google library's real verifyIdToken path.
  client.getFederatedSignonCertsAsync = async () => ({
    certs: { 'synthetic-key': publicKey },
    format: 'PEM',
    res: null,
  });
  return client;
}

test('Google ID token follows the actual signature and audience verification path', async () => {
  const ticket = await syntheticClient().verifyIdToken({ idToken, audience });
  assert.equal(ticket.getPayload().sub, 'synthetic-user');
});

test('Google ID token verification rejects an unrelated client audience', async () => {
  await assert.rejects(
    syntheticClient().verifyIdToken({ idToken, audience: 'unrelated-client' }),
    /audience|recipient/i,
  );
});

test('Google ID token verification rejects a modified payload even with the expected audience', async () => {
  const [header, payload, signature] = idToken.split('.');
  const tampered = JSON.parse(Buffer.from(payload, 'base64url').toString());
  tampered.sub = 'modified-user';
  const altered = [header, Buffer.from(JSON.stringify(tampered)).toString('base64url'), signature].join('.');
  await assert.rejects(
    syntheticClient().verifyIdToken({ idToken: altered, audience }),
    /signature/i,
  );
});
