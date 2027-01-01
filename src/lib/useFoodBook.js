import { useEffect, useRef, useState } from 'react';
import { updateBook, canSave, foodKey } from './foodBook.js';
import { validDate } from './stages.js';
import {
  fetchPublishedLogbook, mergeLogbooks, publishedLogbookUrl, pushLogbook,
} from './logbookSync.js';

const empty = { saved: [], days: {}, hidden: {}, removed: {}, forgotten: [] };
// Books created before sync existed start behind any published copy.
const legacyTime = '1970-01-01T00:00:00.000Z';
const tokenKey = 'fitness-hub-food-sync-v1';

function validDays(days) {
  if (!days || typeof days !== 'object') return false;
  return Object.entries(days).every(([date, meals]) =>
    validDate(date) && Array.isArray(meals) && meals.every(canSave));
}

function read(key) {
  try {
    const book = JSON.parse(localStorage.getItem(key));
    if (book && Array.isArray(book.saved) && book.saved.every(canSave) && validDays(book.days || {})) {
      return {
        ...empty,
        ...book,
        days: book.days || {},
        hidden: book.hidden && typeof book.hidden === 'object' ? book.hidden : {},
        removed: book.removed && typeof book.removed === 'object' ? book.removed : {},
        forgotten: Array.isArray(book.forgotten) ? book.forgotten : [],
        updated: book.updated || legacyTime,
      };
    }
  } catch { /* Storage may be unavailable. */ }
  return { ...empty, updated: legacyTime };
}

function readToken() {
  try { return localStorage.getItem(tokenKey) || ''; } catch { return ''; }
}

function writeBook(key, book) {
  localStorage.setItem(key, JSON.stringify(book));
}

function rememberRemoval(book, action) {
  let next = book;
  if (action?.removeId && action.date) {
    const ids = [...(next.removed?.[action.date] || [])];
    if (!ids.includes(action.removeId)) ids.push(action.removeId);
    next = { ...next, removed: { ...next.removed, [action.date]: ids } };
  }
  if (action?.forget && action.food) {
    const key = foodKey(action.food);
    const forgotten = [...(next.forgotten || [])];
    if (!forgotten.includes(key)) forgotten.push(key);
    next = { ...next, forgotten };
  }
  if (action?.save && action.food) {
    const key = foodKey(action.food);
    next = { ...next, forgotten: (next.forgotten || []).filter(item => item !== key) };
  }
  return next;
}

export default function useFoodBook(data, refreshKey = 0) {
  const key = 'fitness-hub-foods-v1:' + (data?.profile?.id || data?.profile?.name || 'default');
  const [state, setState] = useState(null);
  const [token, setToken] = useState(readToken);
  const [sync, setSync] = useState({ status: 'idle', message: '', at: null });
  const queue = useRef(Promise.resolve());
  const tokenRef = useRef(token);
  const keyRef = useRef(key);
  tokenRef.current = token;
  keyRef.current = key;

  useEffect(() => {
    function load() {
      const book = read(key);
      try { writeBook(key, book); } catch { /* ignore */ }
      setState({ key, book, persisted: true });
    }
    function syncOther(event) {
      if (event.key === key || event.key === tokenKey || event.key === null) {
        if (event.key === tokenKey || event.key === null) setToken(readToken());
        if (event.key === key || event.key === null) load();
      }
    }
    function refreshToken() { setToken(readToken()); }
    load();
    window.addEventListener('storage', syncOther);
    window.addEventListener('pageshow', refreshToken);
    document.addEventListener('visibilitychange', refreshToken);
    return () => {
      window.removeEventListener('storage', syncOther);
      window.removeEventListener('pageshow', refreshToken);
      document.removeEventListener('visibilitychange', refreshToken);
    };
  }, [key]);

  // The published logbook.json is the shared copy. Merge it so a newer remote
  // file cannot wipe meals that are still only in this browser.
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(publishedLogbookUrl(import.meta.env.BASE_URL, Date.now()), window.location.href).href;
    fetchPublishedLogbook(url, fetch, controller.signal)
      .then((remote) => {
        if (!remote) return;
        setState((previous) => {
          if (!previous || previous.key !== key) return previous;
          const book = mergeLogbooks(remote, previous.book);
          const unchanged = JSON.stringify({
            saved: previous.book.saved, days: previous.book.days, hidden: previous.book.hidden,
          }) === JSON.stringify({ saved: book.saved, days: book.days, hidden: book.hidden });
          if (unchanged) {
            setSync(current => current.status === 'idle'
              ? { ...current, status: tokenRef.current ? 'synced' : current.status, at: remote.updated }
              : current);
            return previous;
          }
          const next = { ...previous.book, ...book, removed: previous.book.removed || {}, forgotten: previous.book.forgotten || [] };
          try { writeBook(key, next); } catch { /* ignore */ }
          return { ...previous, book: next };
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [key, refreshKey]);

  // A connected browser uploads meals that never reached GitHub, including
  // after a reload or a token that was saved earlier.
  useEffect(() => {
    if (!token || !state || state.key !== key) return;
    queuePush(token);
  }, [key, token, state?.key]);

  function adopt(book) {
    const currentKey = keyRef.current;
    try { writeBook(currentKey, book); } catch { /* ignore */ }
    setState(previous => previous && previous.key === currentKey ? { ...previous, book } : previous);
  }

  function queuePush(authToken) {
    queue.current = queue.current.catch(() => {}).then(async () => {
      const currentKey = keyRef.current;
      const latest = read(currentKey);
      setSync({ status: 'syncing', message: '', at: null });
      try {
        const result = await pushLogbook(authToken, latest);
        const book = { ...latest, ...result.book, removed: latest.removed || {}, forgotten: latest.forgotten || [], updated: result.updated || latest.updated };
        adopt(book);
        setSync({ status: 'synced', message: '', at: book.updated || null });
      } catch (error) {
        setSync({ status: 'error', message: error.message || 'Sync failed.', at: null });
      }
    });
    return queue.current;
  }

  function change(action) {
    const current = state?.key === key ? state.book : read(key);
    const stored = state?.persisted ? read(key) : current;
    const next = rememberRemoval({
      ...updateBook(stored, action),
      removed: stored.removed || {},
      forgotten: stored.forgotten || [],
      updated: new Date().toISOString(),
    }, action);
    let persisted = true;
    try { writeBook(key, next); }
    catch { persisted = false; }
    setState({ key, book: next, persisted });
    const authToken = tokenRef.current || readToken();
    if (authToken) queuePush(authToken);
    else setSync({ status: 'idle', message: 'Saved in this browser. Connect GitHub to store meals in the repository.', at: null });
  }

  async function connect(value) {
    const clean = String(value || '').trim();
    if (!clean) throw new Error('Paste a GitHub token first.');
    const currentKey = keyRef.current;
    const base = state?.key === currentKey ? state.book : read(currentKey);
    const current = { ...base, days: base.days || {}, hidden: base.hidden || {}, removed: base.removed || {},
      forgotten: base.forgotten || [], updated: new Date().toISOString() };
    setSync({ status: 'syncing', message: '', at: null });
    await queue.current.catch(() => {});
    try {
      const result = await pushLogbook(clean, current);
      const book = { ...current, ...result.book, removed: current.removed, forgotten: current.forgotten, updated: result.updated || current.updated };
      try {
        localStorage.setItem(tokenKey, clean);
        writeBook(currentKey, book);
      } catch { /* ignore */ }
      setToken(clean);
      setState(previous => previous && previous.key === currentKey ? { ...previous, book } : previous);
      setSync({ status: 'synced', message: '', at: book.updated });
      return true;
    } catch (error) {
      setSync({ status: 'error', message: error.message || 'Sync failed.', at: null });
      throw error;
    }
  }

  function syncNow() {
    const authToken = tokenRef.current || readToken();
    if (!authToken) return Promise.resolve();
    queue.current = queue.current.catch(() => {}).then(async () => {
      const currentKey = keyRef.current;
      const current = read(currentKey);
      setSync({ status: 'syncing', message: '', at: null });
      try {
        const result = await pushLogbook(authToken, current);
        const book = { ...current, ...result.book, removed: current.removed || {}, forgotten: current.forgotten || [], updated: result.updated || current.updated };
        adopt(book);
        setSync({ status: 'synced', message: '', at: book.updated || null });
      } catch (error) {
        setSync({ status: 'error', message: error.message || 'Sync failed.', at: null });
        throw error;
      }
    });
    return queue.current.catch(() => {});
  }

  function disconnect() {
    try { localStorage.removeItem(tokenKey); } catch { /* ignore */ }
    setToken('');
    setSync({ status: 'idle', message: '', at: null });
  }

  const book = state?.key === key ? state.book : { ...empty, updated: '' };
  return {
    ...book, change, persisted: state?.persisted,
    connect, disconnect, syncNow,
    sync: { configured: !!token, ...sync },
  };
}
