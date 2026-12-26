// Optional local PostgreSQL-compatible test adapter. It replaces only the Neon
// transport in a synthetic test child; never runs against a remote database.
const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');
if (!process.env.SHELF_TEST_PGLITE_PATH || process.env.NODE_ENV !== 'test' || !process.env.SHELF_DATA_DIR) throw new Error('Synthetic test only');
const { PGlite } = require(process.env.SHELF_TEST_PGLITE_PATH);
const db = new PGlite();
const seedFile = path.join(process.env.SHELF_DATA_DIR, 'db_persisted.json');
const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
const ready = (async () => {
  const schema = fs.readFileSync(path.join(__dirname, '../../server/schema.sql'), 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', '');
  await db.exec(schema);
  await db.exec(`ALTER TABLE users ADD COLUMN username TEXT UNIQUE; ALTER TABLE users ADD COLUMN otp_code TEXT; ALTER TABLE users ADD COLUMN otp_expires_at TIMESTAMPTZ; ALTER TABLE users ADD COLUMN otp_purpose TEXT;`);
  for (const u of seed.users) {
    await db.query('INSERT INTO users (id,email,username,name,password_hash,is_verified,preferences,otp_code,otp_purpose,otp_expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)', [u.id,u.email,u.username,u.name,u.password_hash,u.is_verified,JSON.stringify(u.preferences),u.otp_code,u.otp_purpose,u.otp_expires_at]);
  }
  // An existing nonempty legacy sessions table must not trigger a destructive reset.
  await db.query('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1,$2, NOW() + INTERVAL \'1 day\')', [seed.users[0].id, 'synthetic-legacy-session']);
})();
const oldLoad = Module._load;
Module._load = function(id, ...args) {
  if (id !== '@neondatabase/serverless') return oldLoad.call(this, id, ...args);
  return { neon: () => async (parts, ...values) => {
    await ready;
    const sql = parts.reduce((text, part, index) => text + part + (index < values.length ? '$' + (index + 1) : ''), '').trim();
    // PGlite has built-in gen_random_uuid(), but pgcrypto is not bundled.
    if (/^CREATE EXTENSION IF NOT EXISTS "pgcrypto"/i.test(sql)) return [];
    const result = await db.query(sql, values.map(v => v instanceof Date ? v.toISOString() : v));
    if (/^INSERT INTO reading_state/i.test(sql)) {
      const check = await db.query('SELECT user_id, data FROM reading_state');
      fs.writeFileSync(path.join(process.env.SHELF_DATA_DIR, 'reading-snapshot.json'), JSON.stringify(check.rows));
    }
    if (/^(INSERT INTO users|UPDATE users)/i.test(sql)) {
      const snapshot = await db.query('SELECT email, otp_code FROM users');
      fs.writeFileSync(path.join(process.env.SHELF_DATA_DIR, 'sql-snapshot.json'), JSON.stringify({ users: snapshot.rows }));
    }
    return result.rows;
  }};
};
