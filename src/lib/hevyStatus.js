import { fmtDay } from './fitness.js';
import { LOGBOOK_REPO } from './logbookSync.js';

// The sync saves nothing when Hevy has nothing new, so its last check is read from GitHub.
const workflow = 'actions/workflows/hevy-sync.yml';
export const HEVY_RUNS_PAGE = 'https://github.com/' + LOGBOOK_REPO + '/' + workflow;
const runsUrl = 'https://api.github.com/repos/' + LOGBOOK_REPO + '/' + workflow + '/runs?per_page=20';

const timeZone = 'Asia/Riyadh'; // the zone the sync dates workouts in
const settleMs = 3 * 60e3; // a check plus the deploy that publishes what it found
const freshMs = 3600e3; // past this, a new workout may be waiting
const lateMs = 3 * 3600e3;

export async function fetchHevyRuns(signal) {
  const res = await fetch(runsUrl, { signal });
  if (!res.ok) throw new Error('GitHub responded ' + res.status);
  return hevyRuns(await res.json());
}

// Newest first; `ok` is null until a run finishes. Cancelled and skipped runs never reached Hevy.
export function hevyRuns(payload) {
  return (payload?.workflow_runs || [])
    .filter((run) => run && !['cancelled', 'skipped'].includes(run.conclusion))
    .map((run) => ({ ok: run.conclusion ? run.conclusion === 'success' : null, at: Date.parse(run.run_started_at) }))
    .filter((run) => Number.isFinite(run.at))
    .sort((a, b) => b.at - a.at);
}

/** Milliseconds until a check that just started is live on the site, or 0. */
export function settling(runs, now = Date.now()) {
  const [newest] = runs || [];
  return newest && newest.ok !== false ? Math.max(0, newest.at + settleMs - now) : 0;
}

const dayOf = (at) => new Date(at).toLocaleDateString('en-CA', { timeZone });
const clock = (at) =>
  new Date(at).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).replace(/\s/, ' ');

/** What to show for today: { tone: 'ok' | 'found' | 'idle' | 'late' | 'failed', title, detail } */
export function hevyStatus({ runs, failed }, { workouts = 0, resting = false, completed = false, now = Date.now() }) {
  if (!runs) return failed ? { tone: 'idle', title: 'Hevy status unavailable' } : { tone: 'idle', title: 'Checking Hevy sync…' };
  const when = (at) => (dayOf(at) === dayOf(now) ? '' : fmtDay(dayOf(at)) + ', ') + clock(at);
  const checking = settling(runs, now) > 0;
  const last = runs.find((run) => run.ok !== null);
  if (last && !last.ok && !checking) {
    const worked = runs.find((run) => run.ok);
    return { tone: 'failed', title: 'Hevy sync failed',
      detail: worked ? 'Last worked ' + when(worked.at) : 'Tried ' + when(last.at) };
  }
  const detail = last?.ok ? 'Hevy checked ' + when(last.at) : undefined;
  if (workouts) return { tone: 'found', title: workouts + (workouts === 1 ? ' workout' : ' workouts') + ' today', detail };
  if (checking) return { tone: 'idle', title: 'Checking Hevy now…' };
  if (!last) return { tone: 'idle', title: 'Hevy hasn’t been checked yet' };
  const age = now - last.at;
  if (age > lateMs) return { tone: 'late', title: 'Hevy check is late', detail: 'Last checked ' + when(last.at) };
  if (completed) return { tone: 'idle', title: 'Workout not in Hevy yet', detail };
  if (resting) return { tone: 'ok', title: 'Rest day', detail };
  // A check from yesterday says nothing about today.
  if (dayOf(last.at) !== dayOf(now)) return { tone: 'idle', title: 'Not checked yet today', detail };
  if (age > freshMs) return { tone: 'idle', title: 'No workout as of ' + clock(last.at) };
  return { tone: 'ok', title: 'No workout today', detail };
}
