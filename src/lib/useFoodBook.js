import { useEffect, useRef, useState } from 'react';
import { updateBook, canSave } from './foodBook.js';
import { validDate } from './stages.js';
import { fetchPublishedLogbook, publishedLogbookUrl, pushLogbook } from './logbookSync.js';

const empty = { saved: [], days: {} };
// Books created before sync existed start behind any published copy.
const legacyTime = '1970-01-01T00:00:00.000Z';
const tokenKey = 'fitness-hub-food-sync-v1';

function read(key) {
  try {
    const book = JSON.parse(localStorage.getItem(key));
    if (book && book.saved.every(canSave) && Object.entries(book.days).every(([date, meals]) =>
      validDate(date) && meals.every(canSave))) {
      return book.updated ? book : { ...book, updated: legacyTime };
    }
  } catch { /* Storage may be unavailable. */ }
  return { ...empty, updated: legacyTime };
}

function readToken() {
  try { return localStorage.getItem(tokenKey) || ''; } catch { return ''; }
}

export default function useFoodBook(data, refreshKey = 0) {
  const key = 'fitness-hub-foods-v1:' + (data?.profile?.id || data?.profile?.name || 'default');
  const [state, setState] = useState(null);
  const [token, setToken] = useState(readToken);
  const [sync, setSync] = useState({ status: 'idle', message: '', at: null });
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    function load() {
      const book = read(key);
      try { localStorage.setItem(key, JSON.stringify(book)); } catch { /* ignore */ }
      setState({ key, book, persisted: true });
    }
    function syncOther(event) { if (event.key === key || event.key === null) load(); }
    load();
    window.addEventListener('storage', syncOther);
    return () => window.removeEventListener('storage', syncOther);
  }, [key]);

  // The published logbook.json is the shared copy; adopt it when it is newer.
  // Runs on mount, on returning to the tab, on Refresh, and on the 5-minute poll.
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(publishedLogbookUrl(import.meta.env.BASE_URL, Date.now()), window.location.href).href;
    fetchPublishedLogbook(url, fetch, controller.signal)
      .then((remote) => {
        if (!remote) return;
        const remoteTime = Date.parse(remote.updated) || 0;
        if (!remoteTime) return;
        setState((previous) => {
          if (!previous || previous.key !== key) return previous;
          if (remoteTime <= (Date.parse(previous.book.updated) || 0)) return previous;
          const book = { saved: remote.saved, days: remote.days, hidden: remote.hidden, updated: remote.updated };
          try { localStorage.setItem(key, JSON.stringify(book)); } catch { /* ignore */ }
          return { ...previous, book };
        });
        setSync(current => current.status === 'idle' ? { ...current, status: 'synced', at: remote.updated } : current);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [key, refreshKey]);

  function queuePush(book, authToken) {
    queue.current = queue.current.catch(() => {}).then(async () => {
      setSync({ status: 'syncing', message: '', at: null });
      try {
        await pushLogbook(authToken, book);
        setSync({ status: 'synced', message: '', at: book.updated || null });
      } catch (error) {
        setSync({ status: 'error', message: error.message || 'Sync failed.', at: null });
      }
    });
  }

  function change(action) {
    const current = state?.key === key ? state.book : read(key);
    const next = { ...updateBook(state?.persisted ? read(key) : current, action), updated: new Date().toISOString() };
    let persisted = true;
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { persisted = false; }
    setState({ key, book: next, persisted });
    if (token) queuePush(next, token);
  }

  async function connect(value) {
    const clean = String(value || '').trim();
    if (!clean) throw new Error('Paste a GitHub token first.');
    const base = state?.key === key ? state.book : read(key);
    const current = { ...base, updated: new Date().toISOString() };
    setSync({ status: 'syncing', message: '', at: null });
    await queue.current.catch(() => {});
    try {
      await pushLogbook(clean, current);
    } catch (error) {
      setSync({ status: 'error', message: error.message || 'Sync failed.', at: null });
      throw error;
    }
    try {
      localStorage.setItem(tokenKey, clean);
      localStorage.setItem(key, JSON.stringify(current));
    } catch { /* ignore */ }
    setToken(clean);
    setState(previous => previous && previous.key === key ? { ...previous, book: current } : previous);
    setSync({ status: 'synced', message: '', at: current.updated });
    return true;
  }

  function syncNow() {
    if (!token) return Promise.resolve();
    const current = state?.key === key ? state.book : read(key);
    queue.current = queue.current.catch(() => {}).then(async () => {
      setSync({ status: 'syncing', message: '', at: null });
      try {
        await pushLogbook(token, current);
        setSync({ status: 'synced', message: '', at: current.updated || null });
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
