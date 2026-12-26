import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import guards from '../server/securityGuards.cjs';

const require = createRequire(new URL('../server/package.json', import.meta.url));
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createAuthLimiter, createUserStorage, otpDigest, validUsername, validPassword, validateBook, validNote, temporaryUsername } = guards;

test('strict input validation rejects malformed fields and impossible book progress', () => {
  assert.equal(validUsername('../outside'), false);
  assert.match(temporaryUsername('../../ Invalid 123!'), /^[a-z0-9_]{3,15}$/);
  assert.equal(validPassword('😎'.repeat(19)), false);
  assert.equal(validPassword('valid-password'), true);
  assert.equal(validateBook({ title: 'Book', currentPage: 12, totalPages: 11 }), null);
  assert.equal(validateBook({ title: 'Book', currentPage: '', totalPages: 10 }), null);
  assert.equal(validateBook({ title: 'Book', currentPage: '0', totalPages: '10' }).currentPage, '0');
  assert.equal(validNote({ id: 'valid', dateKey: 'now', text: 'x', completed: 'yes' }), false);
  assert.equal(validNote({ id: randomUUID(), dateKey: 'now', text: 'x' }), true);
});

test('OTP digests are bound to the email and secret', () => {
  const secret = randomBytes(32).toString('hex');
  const first = otpDigest(secret, 'a@example.invalid', '123456');
  assert.equal(first.length, 64);
  assert.notEqual(first, '123456');
  assert.notEqual(first, otpDigest(secret, 'b@example.invalid', '123456'));
});

test('account limits work across different IPs, reject excess attempts and expire', () => {
  let time = 1000;
  const limiter = createAuthLimiter({ accountLimit: 2, ipLimit: 3, windowMs: 1000, now: () => time, maxKeys: 10 });
  const invoke = (identifier, ip = '127.0.0.1') => {
    let code = 200;
    const response = { set() {}, status(n) { code = n; return this; }, json() {} };
    limiter({ body: { identifier }, ip }, response, () => {});
    return code;
  };
  assert.equal(invoke('A@example.invalid', '1'), 200);
  assert.equal(invoke(' a@example.invalid ', '2'), 200);
  assert.equal(invoke('a@example.invalid', '3'), 429);
  time += 1001;
  assert.equal(invoke('a@example.invalid', '3'), 200);
  assert.equal(invoke('b@example.invalid', '3'), 200);
  assert.equal(invoke('c@example.invalid', '3'), 200);
  assert.equal(invoke('d@example.invalid', '3'), 429);
});

test('legacy migration binds books to stable IDs and cannot adopt a reused username', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shelf-test-storage-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const a = randomUUID(), b = randomUUID();
  await fs.writeFile(path.join(dir, 'reader.json'), JSON.stringify({ books: { title: 'Owned by A' } }));
  const storage = createUserStorage(dir);
  storage.migrate([{ id: a, username: 'reader' }]);
  assert.equal(storage.read(a).books.title, 'Owned by A');
  await assert.rejects(fs.stat(path.join(dir, 'reader.json')), { code: 'ENOENT' });
  storage.migrate([{ id: b, username: 'reader' }]);
  assert.deepEqual(storage.read(b).books, {});
  assert.throws(() => storage.read('../reader'), /Invalid account ID/);
  storage.write(b, { books: { title: 'Owned by B' } });
  assert.equal(storage.read(b).books.title, 'Owned by B');
  storage.remove(b);
  assert.deepEqual(storage.read(b).books, {});
  assert.equal(storage.read(a).books.title, 'Owned by A');
});

test('live local HTTP routes reject cross-account writes, replay and unsafe profile changes', { timeout: 30000 }, async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shelf-test-api-'));
  const secret = randomBytes(32).toString('hex');
  const a = randomUUID(), b = randomUUID(), c = randomUUID();
  const hash = await bcrypt.hash('original-password', 10);
  const user = (id, email, username, extra = {}) => ({ id, email, username, name: username, password_hash: hash, is_verified: true, auth_version: 0, preferences: {}, ...extra });
  const expires = new Date(Date.now() + 600000).toISOString();
  await fs.writeFile(path.join(dir, 'db_persisted.json'), JSON.stringify({
    users: [
      user(a, 'a@example.invalid', 'reader_a', { preferences: { privacy: { profilePublic: false }, theme: 'cream' }, otp_code: otpDigest(secret, 'a@example.invalid', '123456'), otp_purpose: 'login', otp_expires_at: expires }),
      user(b, 'b@example.invalid', 'reader_b', { otp_code: otpDigest(secret, 'b@example.invalid', '234567'), otp_purpose: 'reset', otp_expires_at: expires }),
      user(c, 'c@example.invalid', 'reader_c', { is_verified: false, otp_code: otpDigest(secret, 'c@example.invalid', '345678'), otp_purpose: 'signup', otp_expires_at: expires })
    ],
    notes: [], messages: [], cohort_members: [], friendships: [], notifications: []
  }), { mode: 0o600 });
  const pgPath = process.env.SHELF_TEST_PGLITE_PATH;
  const child = spawn(process.execPath, [...(pgPath ? ['--require', './tests/fixtures/neonPglite.cjs'] : []), 'server/index.js'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, NODE_ENV: 'test', PORT: '0', SHELF_BIND_HOST: '127.0.0.1', SHELF_DATA_DIR: dir, JWT_SECRET: secret, DATABASE_URL: pgPath ? 'postgresql://synthetic:synthetic@127.0.0.1/synthetic' : '', RESEND_API_KEY: '', GOOGLE_CLIENT_ID: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(async () => {
    child.kill();
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    await fs.rm(dir, { recursive: true, force: true });
  });
  const port = await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Local test API did not start')), 10000);
    child.stdout.on('data', data => {
      output += data.toString();
      const match = output.match(/listening on port (\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
    child.stderr.on('data', data => { if (pgPath) process.stderr.write(data); });
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.once('exit', code => { clearTimeout(timeout); reject(new Error('Local test API stopped: ' + code)); });
  });
  const request = async (route, method = 'GET', token, body) => {
    const res = await fetch('http://127.0.0.1:' + port + '/api/' + route, {
      method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {})
    });
    return { status: res.status, data: await res.json() };
  };
  const tokenA = jwt.sign({ sub: a, ver: 0 }, secret, { expiresIn: '5m' });
  const tokenB = jwt.sign({ sub: b, ver: 0 }, secret, { expiresIn: '5m' });
  const unknown = jwt.sign({ sub: randomUUID(), ver: 0 }, secret);
  assert.equal((await request('auth/me', 'GET', unknown)).status, 401);
  const me = await request('auth/me', 'GET', tokenA);
  assert.equal(me.status, 200);
  assert.equal(me.data.user.password_hash, undefined);
  assert.equal(me.data.user.otp_code, undefined);
  assert.equal((await request('users/profile/reader_a')).status, 404);
  assert.equal((await request('users/profile/reader_a', 'GET', tokenA)).status, 200);
  const savedBio = 'A reader who enjoys science fiction.';
  const profileB = { name: 'Reader B', username: 'reader_b', email: 'b@example.invalid', bio: savedBio };
  assert.equal((await request('users/profile', 'PUT', tokenB, profileB)).status, 200);
  assert.equal((await request('users/profile/reader_b')).data.user.bio, savedBio);
  assert.equal((await request('users/profile/' + b, 'GET', tokenA)).data.user.bio, savedBio);
  assert.equal((await request('users/profile/' + a, 'GET', tokenB)).status, 404);
  assert.equal((await request('users/profile/' + a, 'GET', tokenA)).status, 200);
  const discovery = await request('users/search', 'GET', tokenA);
  assert.equal(discovery.status, 200);
  assert.deepEqual(discovery.data.users.map(u => u.id), [b]);
  assert.equal(discovery.data.users[0].email, undefined);
  assert.equal(discovery.data.users[0].preferences, undefined);
  assert.deepEqual((await request('users/search?q=%40READER_B', 'GET', tokenA)).data.users.map(u => u.id), [b]);
  assert.deepEqual((await request('users/search?q=%25', 'GET', tokenA)).data.users, []);
  assert.deepEqual((await request('users/search?q=reader_a', 'GET', tokenB)).data.users, []);
  assert.deepEqual((await request('users/search?q=reader_c', 'GET', tokenB)).data.users, []);
  assert.equal((await request('users/search?q=a&q=b', 'GET', tokenA)).status, 400);
  assert.equal((await request('users/search')).status, 401);
  const shortcutList = [{ id: 'lc', title: 'LeetCode', url: 'https://leetcode.com/', shortcutKey: '1' }];
  const initialShelf = await request('shortcuts', 'GET', tokenA);
  assert.equal(initialShelf.status, 200);
  assert.equal(initialShelf.data.revision, 0);
  assert.equal(initialShelf.data.accountId, a);
  assert.equal((await request('shortcuts', 'POST', tokenA, { shortcuts: shortcutList })).status, 409);
  assert.equal((await request('shortcuts', 'POST', tokenA, { shortcuts: shortcutList, revision: 0 })).status, 200);
  assert.deepEqual((await request('bookmarks', 'GET', tokenA)).data.bookmarks.map(s => s.shortcutKey), ['1']);
  assert.equal((await request('shortcuts', 'POST', tokenA, { shortcuts: [], revision: 0 })).status, 409);
  assert.equal((await request('bookmarks', 'POST', tokenA, { bookmarks: [] })).status, 409);
  assert.deepEqual((await request('shortcuts', 'GET', tokenA)).data.shortcuts.map(s => s.title), ['LeetCode']);
  assert.deepEqual((await request('shortcuts', 'GET', tokenB)).data.shortcuts, []);
  assert.equal((await request('bookmarks', 'POST', tokenA, { bookmarks: [], revision: 1 })).status, 200);
  assert.deepEqual((await request('shortcuts', 'GET', tokenA)).data.shortcuts, []);
  assert.equal((await request('shortcuts', 'GET', tokenA)).data.revision, 2);
  assert.equal((await request('shortcuts', 'POST', tokenA, { shortcuts: [{title:'Unsafe',url:'javascript:alert(1)'}], revision: 2 })).status, 400);
  const profile = { name: 'Reader A', username: 'reader_a', email: 'attacker@example.invalid' };
  assert.equal((await request('users/profile', 'PUT', tokenA, profile)).status, 400);
  assert.equal((await request('users/profile', 'PUT', tokenA, { ...profile, email: 'a@example.invalid', username: '../outside' })).status, 400);
  assert.equal((await request('users/profile', 'PUT', tokenA, { ...profile, email: 'a@example.invalid', username: 'renamed_a' })).status, 200);
  assert.equal((await request('preferences', 'GET', tokenA)).data.preferences.theme, 'cream');
  const note = { id: randomUUID(), dateKey: 'Sun Dec 27 2026', text: 'Mine', completed: false };
  assert.equal((await request('notes', 'POST', tokenA, note)).status, 200);
  assert.equal((await request('notes', 'POST', tokenB, { ...note, text: 'Stolen' })).status, 409);
  assert.equal((await request('notes', 'GET', tokenA)).data.notes[0].text, 'Mine');
  assert.equal((await request('notes', 'GET', tokenB)).data.notes.length, 0);
  assert.equal((await request('notes/' + note.id, 'DELETE', tokenB)).status, 200);
  assert.equal((await request('notes', 'GET', tokenA)).data.notes.length, 1);
  assert.equal((await request('books/current', 'POST', tokenA, { title: 'Book', currentPage: 200, totalPages: 100 })).status, 400);
  assert.equal((await request('books/current', 'POST', tokenA, { title: 'Book', currentPage: 5, totalPages: 100 })).status, 200);
  assert.equal((await request('books/current', 'GET', tokenA)).data.book.title, 'Book');
  assert.equal((await request('books/current', 'GET', tokenB)).data.book, null);
  if (pgPath) {
    const reading = JSON.parse(await fs.readFile(path.join(dir, 'reading-snapshot.json'), 'utf8'));
    assert.equal(reading.find(row => row.user_id === a).data.books.title, 'Book');
    assert.equal(reading.some(row => row.user_id === b), false);
  }
  assert.equal((await request('auth/verify-otp', 'POST', null, { identifier: 'b@example.invalid', otp: '234567', purpose: 'login' })).status, 400);
  const reset = { email: 'b@example.invalid', otp: '234567', newPassword: 'new-password' };
  const resets = await Promise.all([request('auth/forgot-password/verify-reset', 'POST', null, reset), request('auth/forgot-password/verify-reset', 'POST', null, reset)]);
  assert.deepEqual(resets.map(x => x.status).sort(), [200, 400]);
  assert.equal((await request('auth/me', 'GET', tokenB)).status, 401);
  const passwordLogin = await request('auth/login-password', 'POST', null, { identifier: 'reader_b', password: 'new-password' });
  assert.equal(passwordLogin.status, 200);
  assert.equal(passwordLogin.data.user.email, 'b@example.invalid');
  assert.equal((await request('auth/me', 'GET', passwordLogin.data.token)).status, 200);
  const secondSession = await request('auth/login-password', 'POST', null, { identifier: 'reader_b', password: 'new-password' });
  assert.notEqual(secondSession.data.token, passwordLogin.data.token);
  assert.equal((await request('auth/logout', 'POST', passwordLogin.data.token)).status, 200);
  assert.equal((await request('auth/me', 'GET', passwordLogin.data.token)).status, 401);
  assert.equal((await request('auth/me', 'GET', secondSession.data.token)).status, 200);
  const login = { identifier: 'a@example.invalid', otp: '123456', purpose: 'login' };
  const logins = await Promise.all([request('auth/verify-otp', 'POST', null, login), request('auth/verify-otp', 'POST', null, login)]);
  assert.deepEqual(logins.map(x => x.status).sort(), [200, 400]);
  const signup = await request('auth/verify-otp', 'POST', null, { identifier: 'c@example.invalid', otp: '345678', purpose: 'signup', name: 'Reader C', password: 'signup-password' });
  assert.equal(signup.status, 200);
  assert.equal((await request('auth/login-password', 'POST', null, { identifier: 'c@example.invalid', password: 'signup-password' })).status, 200);
  assert.equal((await request('auth/set-password', 'POST', null, { password: 'wrong-password' })).status, 401);
  assert.equal((await request('auth/send-otp', 'POST', null, { identifier: 'synthetic@example.invalid', purpose: 'reset' })).status, 400);
  assert.equal((await request('auth/send-otp', 'POST', null, { identifier: 'synthetic@example.invalid', purpose: 'signup', name: 'Test' })).status, 503);
  const file = JSON.parse(await fs.readFile(path.join(dir, pgPath ? 'sql-snapshot.json' : 'db_persisted.json'), 'utf8'));
  assert.equal(file.users.find(u => u.email === 'synthetic@example.invalid').otp_code, null);
});
