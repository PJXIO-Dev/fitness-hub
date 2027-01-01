// The weekly notes the coach agent writes to public/coach.json. Rules for the agent: COACH.md.
import { isNum, nf, parseDay } from './fitness.js';
import { duration } from './sleep.js';
import { validDate } from './stages.js';

const plural = (n, word) => nf(n) + ' ' + word + (n === 1 ? '' : 's');

// What a note can aim at. `total` adds up over the week; the others are daily averages.
export const METRICS = {
  kcal: { page: 'nutrition', text: n => nf(n) + ' kcal' },
  proteinG: { page: 'nutrition', text: n => nf(n) + ' g' },
  sleepMin: { page: 'sleep', text: n => duration(Math.round(n)) },
  steps: { page: 'steps', text: n => nf(n) },
  workouts: { page: 'training', text: n => plural(n, 'workout'), total: true },
  weighIns: { page: 'weight', text: n => plural(n, 'weigh-in'), total: true },
  sets: { page: 'muscles', text: n => plural(n, 'set'), total: true },
};

const list = v => (Array.isArray(v) ? v.filter(Boolean) : []);
const said = v => typeof v === 'string' && v.trim().length > 0;
const days = (from, to) => Math.round((parseDay(to) - parseDay(from)) / 864e5);

export async function loadCoachNotes(signal) {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}coach.json`, { cache: 'no-store', signal });
    return res.ok ? readNotes(await res.json()) : null;
  } catch {
    return null; // The coach works without notes.
  }
}

/** The file in a safe shape: whatever the agent got wrong is left out instead of breaking the page. */
export function readNotes(raw) {
  return {
    weeks: list(raw?.weeks).filter(w => validDate(w.end)).sort((a, b) => b.end.localeCompare(a.end)).map(w => ({
      ...w, verdict: said(w.verdict) ? w.verdict : '',
      notes: list(w.notes).filter(n => said(n.title) && said(n.why) && Object.hasOwn(METRICS, n.metric) && isNum(n.goal)),
      food: list(w.food).filter(f => said(f.do)),
    })),
    focus: list(raw?.focus).filter(said),
    careful: list(raw?.careful).filter(c => (said(c.exercise) || said(c.muscle)) && said(c.reason) && validDate(c.until)),
    next: said(raw?.next?.title) ? raw.next : null,
    facts: list(raw?.facts).filter(f => said(f.text)),
    learned: list(raw?.learned).filter(f => said(f.text)),
  };
}

/** The newest week's notes, until they are two weeks old. They cover the seven days after `end`. */
export function activeWeek(notes, date) {
  const week = notes?.weeks?.[0];
  const age = week ? days(week.end, date) : 0;
  return age >= 1 && age <= 14 ? week : null;
}

/** Close counts for an average, because 2,780 of 2,800 kcal is a success. */
export function reached({ metric, from, goal }, value) {
  if (!isNum(value)) return false;
  const slack = METRICS[metric].total ? 0 : goal * 0.02;
  return from > goal ? value <= goal + slack : value >= goal - slack;
}

/** How a finished week went: met, closer, same, worse, or unknown without readings. */
export function outcome(note, value) {
  if (!isNum(value)) return 'unknown';
  if (reached(note, value)) return 'met';
  const share = isNum(note.from) && note.from !== note.goal ? (value - note.from) / (note.goal - note.from) : 0;
  return share >= 1 / 3 ? 'closer' : share > -1 / 3 ? 'same' : 'worse';
}

export function progressText({ metric, from, goal }, value) {
  const { text, total } = METRICS[metric];
  if (total) return nf(value || 0) + ' of ' + text(goal) + ' so far';
  const unit = metric === 'sleepMin' ? ' a night' : ' a day';
  const now = isNum(value) ? 'Now ' + text(value) + unit : isNum(from) ? 'Last week ' + text(from) + unit : '';
  return [now, 'goal ' + text(goal).replace(/ (kcal|g)$/, '')].filter(Boolean).join(' · ');
}

/** Why to hold back on an exercise, while the coach says so. */
export const careFor = (notes, name, muscle, date) =>
  notes?.careful?.find(c => c.until >= date && (c.exercise ? c.exercise === name : c.muscle === muscle));
