const { createHmac, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeLegacyName = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,127}$/;
const normalizeEmail = value => typeof value === 'string' &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 254
  ? value.trim().toLowerCase() : null;
const validPassword = value => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
const validOtp = value => typeof value === 'string' && /^[0-9]{6}$/.test(value);
const validUsername = value => typeof value === 'string' && /^[a-z0-9_]{3,15}$/.test(value);
const otpDigest = (secret, email, otp) => createHmac('sha256', secret).update('shelf-otp\0').update(email).update('\0').update(otp).digest('hex');

function temporaryUsername(value) {
  const base = String(value || 'reader').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 8) || 'reader';
  return base.padEnd(2, 'r') + '_' + randomUUID().replace(/-/g, '').slice(0, 6);
}

// Bounded process-local limiter, with both account and IP buckets. Do not
// trust arbitrary forwarded IP headers; use the address supplied by Express.
function createAuthLimiter({ accountLimit, ipLimit, windowMs, maxKeys = 20000, now = Date.now }) {
  const entries = new Map();
  const check = (key, limit, time) => {
    let entry = entries.get(key);
    if (!entry || entry.until <= time) {
      if (!entry && entries.size >= maxKeys) return false;
      entry = { count: 0, until: time + windowMs };
      entries.set(key, entry);
    }
    if (entry.count >= limit) return false;
    entry.count++;
    return true;
  };
  return (req, res, next) => {
    const time = now();
    if (entries.size >= maxKeys) for (const [key, entry] of entries) if (entry.until <= time) entries.delete(key);
    const input = req.body?.identifier ?? req.body?.email;
    const account = typeof input === 'string' ? input.trim().toLowerCase().slice(0, 254) : '';
    if (!check('ip:' + (req.ip || req.socket?.remoteAddress || 'unknown'), ipLimit, time) ||
        (account && !check('account:' + account, accountLimit, time))) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    }
    next();
  };
}

// Bounded fixed-window limiter for API traffic, keyed only by trusted identity.
function createRequestLimiter({ limit, windowMs, keyOf, maxKeys = 20000, now = Date.now }) {
  const entries = new Map();
  return (req, res, next) => {
    const key = keyOf(req);
    if (!key) return next();
    const time = now();
    let bucket = entries.get(key);
    if (!bucket || bucket.until <= time) {
      if (entries.size >= maxKeys) {
        for (const [id, value] of entries) if (value.until <= time) entries.delete(id);
      }
      if (!entries.has(key) && entries.size >= maxKeys) {
        res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
        return res.status(429).json({ error: 'Too many requests. Try again later.' });
      }
      bucket = { count: 0, until: time + windowMs };
      entries.set(key, bucket);
    }
    if (bucket.count >= limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.until - time) / 1000))));
      return res.status(429).json({ error: 'Too many requests. Try again later.' });
    }
    bucket.count++;
    return next();
  };
}

function validateBook(input) {
  if (!input || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 500) return null;
  const number = value => (typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value.trim())) ? Number(value) : NaN;
  const currentPage = number(input.currentPage), totalPages = number(input.totalPages);
  if (!Number.isSafeInteger(currentPage) || !Number.isSafeInteger(totalPages) || currentPage < 0 || totalPages < 1 || currentPage > totalPages || totalPages > 1000000) return null;
  if (input.author != null && (typeof input.author !== 'string' || input.author.length > 500)) return null;
  if (input.description != null && (typeof input.description !== 'string' || input.description.length > 20000)) return null;
  return { title: input.title.trim(), author: input.author || null, currentPage: String(currentPage), totalPages: String(totalPages), description: input.description || null };
}

function validNote(input) {
  return input && (typeof input.id === 'string' || Number.isSafeInteger(input.id)) &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(String(input.id)) &&
    typeof input.dateKey === 'string' && input.dateKey.length > 0 && input.dateKey.length <= 100 &&
    typeof input.text === 'string' && input.text.trim().length > 0 && input.text.length <= 20000 &&
    (input.completed === undefined || typeof input.completed === 'boolean');
}

function atomicJson(file, data) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.unlinkSync(tmp); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  }
}

function createUserStorage(directory) {
  const stable = path.join(directory, 'by-id');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(directory).isSymbolicLink()) throw new Error('Unsafe data directory');
  fs.mkdirSync(stable, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(stable).isSymbolicLink()) throw new Error('Unsafe data directory');
  const target = id => {
    if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid account ID');
    return path.join(stable, id.toLowerCase() + '.json');
  };
  const readFile = file => {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    try {
      if (!fs.fstatSync(fd).isFile()) throw new Error('Invalid account data file');
      return JSON.parse(fs.readFileSync(fd, 'utf8'));
    } finally { fs.closeSync(fd); }
  };
  const marker = path.join(stable, '.migration-complete');
  // One-time migration using authoritative existing account IDs. Never serve
  // a legacy filename based on a newly chosen/reused username after migration.
  function migrate(users) {
    if (fs.existsSync(marker)) return;
    for (const { id, username } of users) {
      if (typeof username !== 'string' || !safeLegacyName.test(username)) continue;
      const old = path.join(directory, username + '.json');
      const dest = target(id);
      if (!fs.existsSync(old) || fs.existsSync(dest)) continue;
      readFile(old); // Validate before moving; keep the original intact on error.
      fs.chmodSync(old, 0o600);
      fs.renameSync(old, dest);
    }
    atomicJson(marker, { version: 1 });
  }
  return {
    migrate,
    read(id) {
      try { return readFile(target(id)); }
      catch (err) { if (err.code === 'ENOENT') return { books: {}, daily_notes: [] }; throw err; }
    },
    write(id, data) { atomicJson(target(id), data); },
    remove(id) { try { fs.unlinkSync(target(id)); } catch (err) { if (err.code !== 'ENOENT') throw err; } }
  };
}

module.exports = { normalizeEmail, validPassword, validOtp, validUsername, temporaryUsername, otpDigest, createAuthLimiter, createRequestLimiter, validateBook, validNote, atomicJson, createUserStorage, uuid };
