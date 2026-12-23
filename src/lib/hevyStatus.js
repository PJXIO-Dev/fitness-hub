import { fmtDay } from './fitness.js';
import { localDay } from './insights.js';
import { LOGBOOK_REPO } from './logbookSync.js';

// The sync saves nothing when Hevy has nothing new, so its last check is read from GitHub.
const workflow = 'actions/workflows/hevy-sync.yml';
export const HEVY_RUNS_PAGE = 'https://github.com/' + LOGBOOK_REPO + '/' + workflow;
const runsUrl = 'https://api.github.com/repos/' + LOGBOOK_REPO + '/' + workflow + '/runs?status=completed&per_page=20';

// Matches the cron in hevy-sync.yml: every 2 hours from 03:37 to 21:37 UTC.
export const syncHours = Array.from({ length: 10 }, (_, i) => 3 + i * 2);
export const syncMinute = 37;
// GitHub can start a scheduled run hours late or skip one, so allow for both before warning.
const graceMs = 5 * 3600e3;

export async function fetchHevyRuns(signal) {
  const res = await fetch(runsUrl, { signal });
  if (!res.ok) throw new Error('GitHub responded ' + res.status);
  return hevyRuns(await res.json());
}

// Newest first. Cancelled and skipped runs never reached Hevy.
export function hevyRuns(payload) {
  return (payload?.workflow_runs || [])
    .filter((run) => run && !['cancelled', 'skipped'].includes(run.conclusion))
    .map((run) => ({ ok: run.conclusion === 'success', at: Date.parse(run.run_started_at) }))
    .filter((run) => Number.isFinite(run.at))
    .sort((a, b) => b.at - a.at);
}

export function nextSync(after) {
  const day = new Date(after);
  for (let offset = 0; ; offset += 1) {
    for (const hour of syncHours) {
      const slot = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + offset, hour, syncMinute);
      if (slot > after) return slot;
    }
  }
}

function when(at, today) {
  const date = localDay(new Date(at));
  const time = new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/, ' ');
  return date === today ? time : fmtDay(date) + ', ' + time;
}

/** What to show for today: { tone: 'ok' | 'found' | 'idle' | 'late' | 'failed', title, detail } */
export function hevyStatus({ runs, failed }, { date, workouts = 0, resting = false, completed = false, now = Date.now() }) {
  if (!runs) return failed ? { tone: 'idle', title: 'Hevy status unavailable' } : { tone: 'idle', title: 'Checking Hevy sync…' };
  const [last] = runs;
  if (!last) return { tone: 'idle', title: 'Hevy hasn’t been checked yet' };
  if (!last.ok) {
    const worked = runs.find((run) => run.ok);
    return { tone: 'failed', title: 'Hevy sync failed',
      detail: worked ? 'Last worked ' + when(worked.at, date) : 'Tried ' + when(last.at, date) };
  }
  if (now > nextSync(last.at) + graceMs) {
    return { tone: 'late', title: 'Hevy check is late', detail: 'Last checked ' + when(last.at, date) };
  }
  const detail = 'Hevy checked ' + when(last.at, date);
  if (workouts) return { tone: 'found', title: workouts + (workouts === 1 ? ' workout' : ' workouts') + ' today', detail };
  if (completed) return { tone: 'idle', title: 'Workout not in Hevy yet', detail };
  if (resting) return { tone: 'ok', title: 'Rest day', detail };
  // A check from yesterday says nothing about today.
  if (localDay(new Date(last.at)) !== date) return { tone: 'idle', title: 'Not checked yet today', detail };
  return { tone: 'ok', title: 'No workout today', detail };
}
