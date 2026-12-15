import { nightsFrom } from './appleSleep.js';
import { validDate } from './stages.js';

const labels = new Map([
  ['awake', 'awake'], ['rem', 'rem'], ['core', 'core'], ['deep', 'deep'],
  ['asleep', 'unspecified'], ['unspecified', 'unspecified'], ['inbed', 'bed'],
  ['0', 'bed'], ['1', 'unspecified'], ['2', 'awake'], ['3', 'core'], ['4', 'deep'], ['5', 'rem'],
  ['مستيقظ', 'awake'], ['اليقظة', 'awake'], ['حركةالعينالسريعة', 'rem'],
  ['النومالأساسي', 'core'], ['أساسي', 'core'], ['النومالعميق', 'deep'], ['عميق', 'deep'],
  ['فيالسرير', 'bed'], ['نائم', 'unspecified'],
]);

function stageOf(raw) {
  const key = raw.toLowerCase().replace(/[\s()_\-\p{Cf}]/gu, '')
    .replace(/^hkcategoryvaluesleepanalysis/, '').replace(/^asleep(?=rem|deep|core|unspecified)/, '');
  return labels.get(key);
}

const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/;
const invalid = 'The sleep shortcut returned incomplete records. Run it again after the watch has synced.';

export function parseShortcutSleep(fragment, now = Date.now()) {
  const match = /^#sleep-v1=([a-f0-9]{32})\.([a-zA-Z0-9+/=]*)$/.exec(fragment);
  if (!match || match[2].length > 250000) throw new Error(invalid);
  let input;
  try {
    input = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(match[2]), c => c.charCodeAt(0)));
  } catch { throw new Error(invalid); }
  const samples = [];
  for (const line of input.trim().split(/\r?\n/).filter(Boolean)) {
    const [raw, from, to, extra] = line.split('|');
    const id = stageOf(raw);
    if (id === 'bed') continue;
    const start = Date.parse(from);
    const end = Date.parse(to);
    if (!id || extra != null || !timestamp.test(from) || !timestamp.test(to) ||
        !validDate(from.slice(0, 10)) || !validDate(to.slice(0, 10)) ||
        !(end > start && end - start <= 86400000) ||
        start < now - 4 * 86400000 || end > now + 5 * 60000) throw new Error(invalid);
    samples.push({ id, start, end, date: to.slice(0, 10) });
  }
  const nights = nightsFrom(samples);
  // The query starts at midnight two days ago. Discard that first, potentially cut-off night.
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const cutoff = yesterday.toLocaleDateString('sv-SE');
  for (const date of Object.keys(nights)) if (date < cutoff) delete nights[date];
  if (!Object.keys(nights).length) throw new Error('No recent stages. Check Sleep access in Shortcuts and try again after your watch syncs.');
  return { pairing: match[1], nights };
}

export function mergeShortcutSleep(saved, nights) {
  const next = { ...saved };
  for (const [date, value] of Object.entries(nights)) {
    // Protect manual corrections and full Apple Health imports.
    if (!next[date] || next[date].shortcut) next[date] = { ...value, shortcut: true };
  }
  const synced = Object.keys(next).filter(date => next[date].shortcut).sort().reverse();
  for (const date of synced.slice(30)) delete next[date];
  return next;
}
