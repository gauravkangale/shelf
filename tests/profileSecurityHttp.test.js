import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

const server = fileURLToPath(new URL('../server', import.meta.url));
const require = createRequire(new URL('../server/package.json', import.meta.url));
const jwt = require('jsonwebtoken');

test('local HTTP startup preserves fixture data and enforces profile security', { timeout: 15000 }, async () => {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'shelf-security-'));
  let child;
  try {
    for (const name of ['index.js', 'authSecurity.cjs', 'profileSecurity.cjs', 'package.json']) {
      await fs.copyFile(path.join(server, name), path.join(scratch, name));
    }
    await fs.symlink(path.join(server, 'node_modules'), path.join(scratch, 'node_modules'), 'junction');
    const fixture = {
      id: 'fixture-user', name: 'Synthetic User', username: 'fixture-private',
      email: 'fixture-user@example.invalid', bio: 'Synthetic profile',
      preferences: { privacy: { profilePublic: false } }, is_verified: true
    };
    const db = path.join(scratch, 'db_persisted.json');
    await fs.writeFile(db, JSON.stringify({ users: [fixture] }));
    const reservation = net.createServer();
    await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
    const port = reservation.address().port;
    await new Promise(resolve => reservation.close(resolve));
    const secret = randomBytes(32).toString('hex');
    child = spawn(process.execPath, [path.join(scratch, 'index.js')], {
      cwd: scratch, env: { PATH: process.env.PATH, PORT: String(port), JWT_SECRET: secret },
      stdio: 'ignore'
    });
    const base = 'http://127.0.0.1:' + port;
    let ready = false;
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(base + '/api/health')).ok) { ready = true; break; } } catch { /* starting */ }
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    assert.ok(ready, 'synthetic fixture server must start');
    assert.equal(JSON.parse(await fs.readFile(db, 'utf8')).users[0].id, fixture.id);
    const endpoint = base + '/api/users/profile/fixture-private';
    assert.equal((await fetch(endpoint)).status, 404);
    const token = jwt.sign({ sub: fixture.id }, secret, { expiresIn: '5m' });
    const authorization = { Authorization: 'Bearer ' + token };
    assert.equal((await fetch(endpoint, { headers: authorization })).status, 200);
    const response = await fetch(base + '/api/users/profile', {
      method: 'PUT', headers: { ...authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: fixture.name, email: fixture.email, username: '../outside' })
    });
    assert.equal(response.status, 400);
  } finally {
    if (child && child.exitCode === null) {
      child.kill();
      await once(child, 'exit');
    }
    await fs.rm(scratch, { recursive: true, force: true });
  }
});
