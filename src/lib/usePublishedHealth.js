import { useEffect, useState } from 'react';
import { healthDays, healthWeights, withoutEmptyValues } from './health.js';
import { LOGBOOK_REPO } from './logbookSync.js';
import { arrived } from './syncNotice.js';

// GitHub has the shortcut's file at once. The copy on the site follows about a minute later.
const savedUrl = 'https://api.github.com/repos/' + LOGBOOK_REPO + '/contents/public/health.json?ref=main';
const waits = [0, 5, 15, 25, 30]; // seconds before each look at it

const parse = async (response) => JSON.parse(withoutEmptyValues(await response.text()));
const read = (payload) => ({ days: healthDays(payload), weights: healthWeights(payload), updated: payload?.updated ?? null, failed: false });
// Never step back to the older copy while the site catches up.
const newer = (next) => (previous) =>
  Date.parse(previous.updated) > Date.parse(next.updated) ? { ...previous, failed: false } : { ...previous, ...next };

/** `syncedAt` is when the shortcut last opened the site; its file is then read straight from GitHub. */
export default function usePublishedHealth(reloadKey, date, syncedAt) {
  const [state, setState] = useState({ days: {}, weights: {}, updated: null, failed: false, check: null });
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}health.json`, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const type = r.headers.get('content-type') || '';
        // No file yet means the sync is not set up, which is not an error worth showing.
        // A dev server answers an unknown path with the app shell, so check the type too.
        if (r.status === 404 || !type.includes('json')) {
          if (!controller.signal.aborted) setState(newer(read(null)));
          return;
        }
        if (!r.ok) throw new Error('Health feed unavailable');
        const payload = await parse(r);
        if (!controller.signal.aborted) setState(newer(read(payload)));
      })
      .catch(() => {
        if (!controller.signal.aborted) setState((previous) => ({ ...previous, failed: true }));
      });
    return () => controller.abort();
  }, [reloadKey, date]);

  useEffect(() => {
    if (!syncedAt) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    setState((previous) => ({ ...previous, check: 'checking' }));
    async function look(attempt, reached) {
      try {
        const r = await fetch(savedUrl, { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store', signal });
        if (!r.ok) throw new Error('GitHub responded ' + r.status);
        const next = read(await parse(r));
        if (signal.aborted) return;
        reached = true;
        const done = arrived(next.updated, syncedAt);
        setState((previous) => ({ ...newer(next)(previous), ...(done && { check: 'done' }) }));
        if (done) return;
      } catch {
        if (signal.aborted) return;
      }
      if (attempt + 1 < waits.length) timer = setTimeout(look, waits[attempt + 1] * 1000, attempt + 1, reached);
      else setState((previous) => ({ ...previous, check: reached ? 'missing' : 'unreachable' }));
    }
    look(0, false);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [syncedAt]);
  return state;
}
