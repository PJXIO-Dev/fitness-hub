import { fmtClock, fmtDay, fmtUpdated, isNum, nf } from './fitness.js';
import { duration } from './sleep.js';

// The shortcut stamps health.json when it starts and opens the site when it ends, minutes later on a slow run.
const runMs = 15 * 60e3;

/** True when the saved file comes from the run that opened the site at `at`. */
export const arrived = (updated, at) => Date.parse(updated) >= at - runMs;

/** What the shortcut's sleep intervals changed in this browser. */
export function sleepResult(saved, nights) {
  const date = Object.keys(nights).sort().at(-1);
  // Manual corrections and full imports are never overwritten.
  return saved[date].shortcut ? { date, minutes: saved[date].asleep } : { date, kept: true };
}

/**
 * The bar on Today after the shortcut opens the site: { tone, title, items: [{ name, tone, text }] }
 * `sync` is { at, sleep }, and `health` is what usePublishedHealth returns. A tab left open overnight gets null.
 */
export function syncNotice({ at, sleep }, health, today) {
  if (new Date(at).toLocaleDateString('sv-SE') !== today) return null;
  const on = sleep.date === today ? '' : ' · ' + (sleep.date && fmtDay(sleep.date));
  const items = [{ name: 'Sleep', ...(sleep.error ? { tone: 'failed', text: sleep.error }
    : sleep.kept ? { tone: 'ok', text: 'Kept your own entry' + on }
      : { tone: 'ok', text: duration(sleep.minutes) + on }) }];
  const steps = health.days[today]?.steps;
  if (arrived(health.updated, at)) {
    items.push({ name: 'Steps', tone: 'ok', text: isNum(steps) ? nf(steps) : 'None yet today' });
    const [date, kg] = Object.entries(health.weights || {}).at(-1) || [];
    if (date) items.push({ name: 'Weight', tone: 'ok', text: nf(kg, 1) + ' kg' + (date === today ? '' : ' · ' + fmtDay(date)) });
  } else if (health.check === 'missing') {
    items.push({ name: 'Steps', tone: 'failed',
      text: 'Not updated' + (health.updated ? ' · last ' + fmtUpdated(health.updated) : '') });
  } else if (health.check === 'unreachable') {
    items.push({ name: 'Steps', tone: 'late', text: 'Couldn’t check' });
  } else items.push({ name: 'Steps', tone: 'idle', text: 'Checking…' });

  const tones = items.map(item => item.tone);
  const failed = tones.filter(tone => tone === 'failed').length;
  if (failed === items.length) return { tone: 'failed', title: 'iPhone sync failed', items };
  if (failed) return { tone: 'failed', title: 'iPhone sync incomplete', items };
  if (tones.includes('idle')) return { tone: 'idle', title: 'Syncing from iPhone…', items };
  return { tone: tones.includes('late') ? 'late' : 'ok', title: 'Synced from iPhone · ' + fmtClock(at), items };
}
