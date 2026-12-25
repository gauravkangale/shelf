const path = require('path');

function isSafeUsername(username) {
  return typeof username === 'string'
    && username.length > 0
    && Buffer.byteLength(username, 'utf8') <= 180
    && !/[\/\\\s\x00-\x1f\x7f]/u.test(username)
    && username !== '.' && username !== '..';
}

function userDataPath(directory, username) {
  if (!isSafeUsername(username)) throw new Error('Invalid username for local storage');
  const base = path.resolve(directory);
  const file = path.resolve(base, `${username}.json`);
  if (path.dirname(file) !== base) throw new Error('Invalid username for local storage');
  return file;
}

function canViewProfile(target, visitorId) {
  return target.preferences?.privacy?.profilePublic !== false
    || (visitorId != null && String(visitorId) === String(target.id));
}

module.exports = { isSafeUsername, userDataPath, canViewProfile };
