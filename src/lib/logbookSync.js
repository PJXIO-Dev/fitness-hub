import { canSave } from './foodBook.js';
import { validDate } from './stages.js';

// The logbook is stored as a plain file in the repository. The published copy
// is read on every device; writes go through the GitHub contents API with a
// fine-grained token kept in this browser.
export const LOGBOOK_REPO = 'PJXIO-Dev/fitness-hub';
export const LOGBOOK_PATH = 'public/logbook.json';
export const LOGBOOK_BRANCH = 'main';
const contentsUrl = 'https://api.github.com/repos/' + LOGBOOK_REPO + '/contents/' + LOGBOOK_PATH;

export function normalizeLogbook(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const saved = Array.isArray(raw.saved) ? raw.saved.filter(canSave) : [];
  const days = {};
  if (raw.days && typeof raw.days === 'object') {
    for (const [date, meals] of Object.entries(raw.days)) {
      if (!validDate(date) || !Array.isArray(meals)) continue;
      const valid = meals.filter(canSave);
      if (valid.length) days[date] = valid;
    }
  }
  const hidden = {};
  if (raw.hidden && typeof raw.hidden === 'object') {
    for (const [date, keys] of Object.entries(raw.hidden)) {
      if (!validDate(date) || !Array.isArray(keys)) continue;
      const valid = keys.filter(key => typeof key === 'string' && key);
      if (valid.length) hidden[date] = valid;
    }
  }
  const updated = typeof raw.updated === 'string' && !Number.isNaN(Date.parse(raw.updated))
    ? raw.updated : null;
  return { saved, days, hidden, updated };
}

export function logbookFile(book) {
  return JSON.stringify({
    updated: book.updated || new Date().toISOString(),
    saved: book.saved || [],
    days: book.days || {},
    hidden: book.hidden || {},
  }, null, 2) + '\n';
}

export function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(value) {
  const binary = atob(String(value || '').replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function githubError(response) {
  const error = new Error(response.status === 401 ? 'Token was rejected by GitHub.'
    : response.status === 403 ? 'GitHub refused the token for this repository.'
    : response.status === 409 ? 'The logbook changed on GitHub. Try again.'
    : 'GitHub sync failed' + (response.status ? ' (' + response.status + ')' : '.'));
  error.status = response.status;
  return error;
}

// The timestamp keeps a focus or Refresh re-pull from reading the Pages CDN copy.
export function publishedLogbookUrl(base, now = Date.now()) {
  return base + 'logbook.json?v=' + now;
}

// Read the published file through the site. Returns null while it is missing.
export async function fetchPublishedLogbook(url, fetchImpl = fetch, signal) {
  const response = await fetchImpl(url, { cache: 'no-store', signal });
  if (!response.ok) return null;
  return normalizeLogbook(await response.json().catch(() => null));
}

export async function pullLogbook(token, fetchImpl = fetch) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetchImpl(contentsUrl + '?ref=' + LOGBOOK_BRANCH, { headers, cache: 'no-store' });
  if (response.status === 404) return { book: null, sha: null };
  if (!response.ok) throw githubError(response);
  const data = await response.json();
  let raw = null;
  try { raw = JSON.parse(decodeBase64(data.content)); } catch { /* keep null */ }
  return { book: normalizeLogbook(raw), sha: data.sha || null };
}

export async function pushLogbook(token, book, fetchImpl = fetch) {
  if (!token) throw new Error('GitHub token required.');
  const { sha } = await pullLogbook(token, fetchImpl);
  const body = {
    message: 'Logbook: sync nutrition logbook',
    content: encodeBase64(logbookFile(book)),
    branch: LOGBOOK_BRANCH,
    ...(sha ? { sha } : {}),
  };
  const response = await fetchImpl(contentsUrl, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw githubError(response);
  return { updated: book.updated || null };
}
