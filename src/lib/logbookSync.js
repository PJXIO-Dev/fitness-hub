import { canSave, foodKey } from './foodBook.js';
import { validDate } from './stages.js';

// The logbook is stored as a plain file in the repository. The published copy
// is read on every device; writes go through the GitHub contents API with a
// fine-grained token kept in this browser.
export const LOGBOOK_REPO = 'PJXIO-Dev/fitness-hub';
export const LOGBOOK_PATH = 'public/logbook.json';
export const LOGBOOK_BRANCH = 'main';
export const LOGBOOK_ZONE = 'Asia/Riyadh';
const contentsUrl = 'https://api.github.com/repos/' + LOGBOOK_REPO + '/contents/' + LOGBOOK_PATH;
const knownKeys = new Set(['updated', 'saved', 'days', 'hidden', 'removed', 'forgotten']);
const mealFields = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const pushAttempts = 5;

export function riyadhDay(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: LOGBOOK_ZONE });
}

function extraKeys(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const extra = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!knownKeys.has(key)) extra[key] = value;
  }
  return extra;
}

export function logbookMeal(meal) {
  if (!canSave(meal)) return null;
  const next = { name: meal.name.trim() };
  if (typeof meal.time === 'string' && meal.time) next.time = meal.time;
  for (const key of mealFields) {
    if (typeof meal[key] === 'number' && Number.isFinite(meal[key])) next[key] = meal[key];
  }
  if (typeof meal.id === 'string' && meal.id) next.id = meal.id;
  if (meal.portion && canSave(meal.portion)) next.portion = meal.portion;
  if (typeof meal.count === 'number' && Number.isFinite(meal.count)) next.count = meal.count;
  if (meal.local) next.local = true;
  if (typeof meal.date === 'string' && validDate(meal.date)) next.date = meal.date;
  return next;
}

function mealId(meal, index) {
  return meal?.id || JSON.stringify([meal?.name, meal?.time, meal?.kcal, index]);
}

function normalizeDays(rawDays) {
  const days = {};
  if (!rawDays || typeof rawDays !== 'object') return days;
  for (const [date, meals] of Object.entries(rawDays)) {
    if (!validDate(date) || !Array.isArray(meals)) continue;
    const valid = meals.map(logbookMeal).filter(Boolean);
    if (valid.length) days[date] = valid;
  }
  return days;
}

function normalizeHidden(rawHidden) {
  const hidden = {};
  if (!rawHidden || typeof rawHidden !== 'object') return hidden;
  for (const [date, keys] of Object.entries(rawHidden)) {
    if (!validDate(date) || !Array.isArray(keys)) continue;
    const valid = keys.filter(key => typeof key === 'string' && key);
    if (valid.length) hidden[date] = valid;
  }
  return hidden;
}

export function normalizeLogbook(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const saved = Array.isArray(raw.saved) ? raw.saved.filter(canSave) : [];
  const days = normalizeDays(raw.days);
  const hidden = normalizeHidden(raw.hidden);
  const updated = typeof raw.updated === 'string' && !Number.isNaN(Date.parse(raw.updated))
    ? raw.updated : null;
  return { ...extraKeys(raw), saved, days, hidden, updated };
}

function mergeSaved(remote = [], local = [], forgotten = []) {
  const skip = new Set((forgotten || []).filter(key => typeof key === 'string' && key));
  const seen = new Set();
  const saved = [];
  for (const food of [...local, ...remote]) {
    if (!canSave(food)) continue;
    const key = foodKey(food);
    if (seen.has(key) || skip.has(key)) continue;
    seen.add(key);
    saved.push(food);
  }
  return saved;
}

function tombstones(book, date) {
  return new Set((book?.removed?.[date] || []).filter(id => typeof id === 'string' && id));
}

function mergeDayMeals(remoteMeals = [], localMeals = [], removed = new Set()) {
  const localById = new Map();
  localMeals.forEach((meal, index) => {
    const id = mealId(meal, index);
    if (!removed.has(id) && !removed.has(meal?.id)) localById.set(id, meal);
  });
  const merged = [];
  const seen = new Set();
  remoteMeals.forEach((meal, index) => {
    const id = mealId(meal, index);
    if (removed.has(id) || removed.has(meal?.id)) return;
    const next = localById.get(id) || meal;
    const written = logbookMeal(next);
    if (!written) return;
    seen.add(id);
    merged.push(written);
  });
  localMeals.forEach((meal, index) => {
    const id = mealId(meal, index);
    if (seen.has(id) || removed.has(id) || removed.has(meal?.id)) return;
    const written = logbookMeal(meal);
    if (written) merged.push(written);
  });
  return merged;
}

function mergeHidden(remote = {}, local = {}, preferLocal = false) {
  if (preferLocal) return normalizeHidden(local);
  const hidden = { ...normalizeHidden(remote) };
  for (const [date, keys] of Object.entries(normalizeHidden(local))) {
    hidden[date] = [...new Set([...(hidden[date] || []), ...keys])];
  }
  return hidden;
}

// Keep unknown keys from the GitHub copy. Local meals win on the same id;
// remote-only meals stay unless this browser deleted them.
export function mergeLogbooks(remote, local, { preferLocalHidden = false } = {}) {
  const remoteBook = normalizeLogbook(remote) || { saved: [], days: {}, hidden: {}, updated: null };
  const localBook = local && typeof local === 'object' ? local : { saved: [], days: {}, hidden: {} };
  const dates = new Set([
    ...Object.keys(remoteBook.days || {}),
    ...Object.keys(localBook.days || {}),
    ...Object.keys(localBook.removed || {}),
  ]);
  const days = {};
  for (const date of dates) {
    if (!validDate(date)) continue;
    const meals = mergeDayMeals(remoteBook.days?.[date], localBook.days?.[date], tombstones(localBook, date));
    if (meals.length) days[date] = meals;
  }
  const remoteTime = Date.parse(remoteBook.updated) || 0;
  const localTime = Date.parse(localBook.updated) || 0;
  const updated = (localTime >= remoteTime ? localBook.updated : remoteBook.updated)
    || localBook.updated || remoteBook.updated || new Date().toISOString();
  return {
    ...extraKeys(remoteBook),
    ...extraKeys(localBook),
    updated,
    saved: mergeSaved(remoteBook.saved, localBook.saved, localBook.forgotten),
    days,
    hidden: mergeHidden(remoteBook.hidden, localBook.hidden, preferLocalHidden),
  };
}

export function logbookFile(book) {
  const normalized = normalizeLogbook(book) || { saved: [], days: {}, hidden: {}, updated: null };
  return JSON.stringify({
    ...extraKeys(book),
    ...extraKeys(normalized),
    updated: book?.updated || normalized.updated || new Date().toISOString(),
    saved: normalized.saved,
    days: normalized.days,
    hidden: normalized.hidden,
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
    : response.status === 409 || response.status === 422 ? 'The logbook changed on GitHub. Try again.'
    : 'GitHub sync failed' + (response.status ? ' (' + response.status + ')' : '.'));
  error.status = response.status;
  return error;
}

function isConflict(status) {
  return status === 409 || status === 422;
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
  if (response.status === 404) return { book: null, raw: null, sha: null };
  if (!response.ok) throw githubError(response);
  const data = await response.json();
  let raw = null;
  try { raw = JSON.parse(decodeBase64(data.content)); } catch { /* keep null */ }
  return { book: normalizeLogbook(raw), raw, sha: data.sha || null };
}

async function putLogbook(token, book, sha, fetchImpl) {
  const body = {
    message: 'Logbook: sync nutrition logbook',
    content: encodeBase64(logbookFile(book)),
    branch: LOGBOOK_BRANCH,
    ...(sha ? { sha } : {}),
  };
  return fetchImpl(contentsUrl, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function sameLogbook(left, right) {
  const a = normalizeLogbook(left) || { saved: [], days: {}, hidden: {} };
  const b = normalizeLogbook(right) || { saved: [], days: {}, hidden: {} };
  return JSON.stringify({ saved: a.saved, days: a.days, hidden: a.hidden, extra: extraKeys(a) })
    === JSON.stringify({ saved: b.saved, days: b.days, hidden: b.hidden, extra: extraKeys(b) });
}

export async function pushLogbook(token, book, fetchImpl = fetch) {
  if (!token) throw new Error('GitHub token required.');
  let lastError = null;
  for (let attempt = 0; attempt < pushAttempts; attempt += 1) {
    const pulled = await pullLogbook(token, fetchImpl);
    const merged = mergeLogbooks(pulled.raw || pulled.book, {
      ...book,
      updated: book?.updated || new Date().toISOString(),
    }, { preferLocalHidden: true });
    if (pulled.book && sameLogbook(pulled.raw || pulled.book, merged)) {
      return { updated: pulled.book.updated || merged.updated || null, book: merged, skipped: true };
    }
    const response = await putLogbook(token, merged, pulled.sha, fetchImpl);
    if (response.ok) return { updated: merged.updated || null, book: merged };
    lastError = githubError(response);
    if (!isConflict(response.status)) throw lastError;
  }
  throw lastError;
}
