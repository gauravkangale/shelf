import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_SHORTCUTS } from '../constants.js';
import { userKey } from '../utils/userKey.js';

const KEY = 'homepage_shortcuts';
const API = import.meta.env?.VITE_API_BASE_URL;
function read(key) {
  try { const list = JSON.parse(localStorage.getItem(key)); return Array.isArray(list) ? list : null; } catch { return null; }
}
function write(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* retain the server copy */ }
}
export function mergeShortcuts(...lists) {
  const result = [], seen = new Set(), ids = new Set();
  for (const list of lists) for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item.title !== 'string' || typeof item.url !== 'string') continue;
    try { if (!['http:', 'https:'].includes(new URL(item.url).protocol)) continue; } catch { continue; }
    const copy = { ...item, shortcutKey: item.shortcutKey || item.shortcut_key || null, customImage: item.customImage || item.custom_image || null, coverImage: item.coverImage || item.cover_image || null };
    const key = copy.url.trim() + '|' + (copy.shortcutKey || '').toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (copy.id == null || ids.has(String(copy.id))) copy.id = 'recovered-' + result.length + '-' + String(copy.id ?? 'item');
    ids.add(String(copy.id));
    for (const prop of ['coverImage', 'customImage']) {
      if (typeof copy[prop] === 'string' && copy[prop].startsWith('./')) copy[prop] = copy[prop].substring(1);
    }
    if (!copy.coverImage && !copy.customImage) {
      const title = copy.title.toLowerCase();
      const preset = INITIAL_SHORTCUTS.find(item => item.title.toLowerCase() === title);
      if (preset) copy.coverImage = preset.coverImage;
    }
    result.push(copy);
  }
  return result;
}
function account() {
  try { return JSON.parse(localStorage.getItem('shelf_current_user') || 'null') || {}; } catch { return {}; }
}
function accountCopies(user, key) {
  const lists = [read(key), read(key + '_recovery')];
  if (user.email) {
    lists.push(read(encodeURIComponent(user.email) + '__' + KEY));
    for (const profile of read('profile_accounts') || []) {
      if (profile.id && typeof profile.email === 'string' && profile.email.toLowerCase() === user.email.toLowerCase()) {
        lists.push(read(profile.id + '__' + KEY));
      }
    }
  }
  return mergeShortcuts(...lists);
}
export function useShelfShortcuts() {
  const [list, setList] = useState(() => mergeShortcuts(read(userKey(KEY)) ?? INITIAL_SHORTCUTS));
  const [recovery, setRecovery] = useState([]);
  const [message, setMessage] = useState('');
  const current = useRef(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const save = useCallback(async (next) => {
    const state = current.current;
    if (!state || busy.current || userKey(KEY) !== state.key || localStorage.getItem('shelf_auth_token') !== state.token) {
      setMessage('Wait for the shelf to sync, then try again.');
      return false;
    }
    const updated = mergeShortcuts(typeof next === 'function' ? next(state.list) : next);
    if (!state.token) {
      write(state.key, updated);
      state.list = updated;
      setList(updated);
      return true;
    }
    if (state.revision == null) { setMessage('Cannot save while offline. Your existing shortcuts are safe.'); return false; }
    busy.current = true;
    write(state.key + '_pending', updated);
    try {
      const res = await fetch(`${API}/api/shortcuts`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.token}` }, body: JSON.stringify({ shortcuts: updated, revision: state.revision }) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Unable to save shortcuts.');
      // Never publish a response into a different account or a newer mount.
      write(state.key, updated);
      write(state.key + '_recovery', mergeShortcuts(read(state.key + '_recovery'), state.list));
      localStorage.removeItem(state.key + '_pending');
      state.list = updated;
      state.revision = result.revision;
      if (mounted.current && current.current === state) { setList(updated); setMessage(''); setRecovery([]); }
      return true;
    } catch (error) {
      if (mounted.current && current.current === state) {
        setMessage(error.message + ' Your attempted changes remain in browser recovery.');
      }
      return false;
    } finally { busy.current = false; }
  }, []);
  useEffect(() => {
    mounted.current = true;
    let controller;
    const reload = async () => {
      const key = userKey(KEY), token = localStorage.getItem('shelf_auth_token'), user = account();
      if (current.current?.key === key && current.current?.token === token) return;
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      const cached = read(key);
      const state = { key, token, list: mergeShortcuts(cached ?? INITIAL_SHORTCUTS), revision: null };
      current.current = state;
      setList(state.list);
      setMessage('');
      setRecovery([]);
      if (!token) return;
      try {
        const response = await fetch(`${API}/api/shortcuts`, { headers: { Authorization: `Bearer ${token}` }, signal, cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || !Number.isInteger(data.revision) || data.accountId !== user.id) throw new Error('Sign in again to sync your shortcuts.');
        if (signal.aborted || current.current !== state) return;
        const server = mergeShortcuts(data.shortcuts);
        const own = accountCopies(user, key);
        const base = data.revision === 0 ? mergeShortcuts(server, own) : server;
        state.list = data.revision === 0 && !base.length ? mergeShortcuts(INITIAL_SHORTCUTS) : base;
        state.revision = data.revision;
        // Preserve the prior browser copy while using cloud data.
        if (cached && JSON.stringify(cached) !== JSON.stringify(state.list)) write(key + '_recovery', mergeShortcuts(read(key + '_recovery'), cached));
        setList(state.list);
        write(key, state.list);
        const legacy = mergeShortcuts(read(KEY), read(key + '_pending'), own);
        const extras = mergeShortcuts(state.list, legacy);
        if (extras.length > state.list.length) setRecovery(extras);
        // For this verified account only, recover entries surviving in its old scoped cache.
        if (data.revision === 0 && base.length > server.length) await save(state.list);
      } catch (error) {
        if (!signal.aborted && current.current === state) setMessage(error.message || 'Shortcut sync unavailable.');
      }
    };
    reload();
    window.addEventListener('user-switched', reload);
    return () => {
      mounted.current = false;
      controller?.abort();
      current.current = null;
      window.removeEventListener('user-switched', reload);
    };
  }, [save]);
  const recover = useCallback(() => save(recovery), [save, recovery]);
  return { list, save, recoveryCount: Math.max(0, recovery.length - list.length), recover, message };
}
