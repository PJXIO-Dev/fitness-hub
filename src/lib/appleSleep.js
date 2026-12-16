import { summary, validDate } from './stages.js';

const minute = 60000;
const hour = 60 * minute;
const kinds = {
  Awake: 'awake', AsleepREM: 'rem', AsleepCore: 'core', AsleepDeep: 'deep',
  AsleepUnspecified: 'unspecified', Asleep: 'unspecified',
};

function instant(value) {
  // Apple's XML uses "YYYY-MM-DD HH:mm:ss +0300". Require a timezone.
  const iso = value.replace(/^(\d{4}-\d\d-\d\d) /, '$1T').replace(/ ?([+-]\d\d)(\d\d)$/, '$1:$2');
  return /(?:Z|[+-]\d\d:\d\d)$/.test(iso) ? Date.parse(iso) : NaN;
}

function parseRecord(tag) {
  const value = /\bvalue="HKCategoryValueSleepAnalysis(\w+)"/.exec(tag)?.[1];
  if (!Object.hasOwn(kinds, value)) return null; // InBed can overlap every stage.
  const from = /\bstartDate="([^"]+)"/.exec(tag)?.[1] || '';
  const to = /\bendDate="([^"]+)"/.exec(tag)?.[1] || '';
  const start = instant(from);
  const end = instant(to);
  if (!(end > start && end - start <= 24 * hour) || !validDate(to.slice(0, 10))) return null;
  return { start, end, date: to.slice(0, 10), id: kinds[value] };
}

// Sweep boundaries once. Duplicate samples count once, specific stages take
// precedence over generic sleep, and conflicting stages stay unclassified.
function intervals(samples) {
  const events = samples.flatMap(s => [[s.start, s.id, 1], [s.end, s.id, -1]]);
  events.sort((a, b) => a[0] - b[0]);
  const active = new Map();
  const result = [];
  let last;
  for (const [time, id, delta] of events) {
    if (time > last && active.size) {
      const specific = [...active.keys()].filter(key => key !== 'unspecified');
      const stage = specific.length === 1 ? specific[0] : 'unspecified';
      const prior = result.at(-1);
      if (specific.length > 1 && specific.includes('awake')) {
        // A conflict about whether the user was asleep is a gap, not sleep.
      } else if (prior?.[0] === stage && prior[2] === last) prior[2] = time;
      else result.push([stage, last, time]);
    }
    const count = (active.get(id) || 0) + delta;
    if (count > 0) active.set(id, count);
    else active.delete(id);
    last = time;
  }
  return result;
}

function aggregate(timeline) {
  const totals = {};
  for (const [stage, start, end] of timeline) totals[stage] = (totals[stage] || 0) + end - start;
  const values = {};
  // Keep the sum of displayed stages equal to the rounded time asleep.
  const sleep = Object.keys(totals).filter(id => id !== 'awake');
  let remaining = Math.round(sleep.reduce((sum, id) => sum + totals[id], 0) / minute);
  for (const id of sleep) {
    values[id] = Math.floor(totals[id] / minute);
    remaining -= values[id];
  }
  sleep.sort((a, b) => totals[b] % minute - totals[a] % minute);
  for (const id of sleep.slice(0, remaining)) values[id]++;
  if (totals.awake) values.awake = Math.round(totals.awake / minute);
  return summary(values);
}

export function nightsFrom(samples) {
  samples.sort((a, b) => a.start - b.start);
  const byDate = new Map();
  // Group continuous nights over midnight by their final recorded wake date.
  // Separate naps ending on the same date are included without filling gaps.
  let session;
  for (const sample of samples) {
    if (!session || sample.start - session.end > 2 * hour || sample.end - session.start > 24 * hour) {
      if (session) add(session);
      session = { ...sample, records: [] };
    }
    session.records.push(sample);
    if (sample.end > session.end) {
      session.end = sample.end;
      session.date = sample.date;
    }
  }
  if (session) add(session);
  function add(group) {
    if (!byDate.has(group.date)) byDate.set(group.date, []);
    byDate.get(group.date).push(...group.records);
  }
  const nights = {};
  for (const date of [...byDate.keys()].sort().reverse()) {
    const timeline = intervals(byDate.get(date));
    const values = aggregate(timeline);
    if (values) nights[date] = { ...values, timeline };
    if (Object.keys(nights).length === 30) break;
  }
  return nights;
}

export async function importAppleSleep(file, onProgress = () => {}) {
  // Stream only the sleep records. Never render XML, resolve entities, or
  // retain the source file, device identifiers or unrelated Health readings.
  const samples = [];
  const decoder = new TextDecoder();
  let tail = '';
  let bytes = 0;
  let size = file.size;
  let lastPercent = -1;
  const sink = new WritableStream({
    write(chunk) {
      bytes += chunk.length;
      if (bytes > 4 * 1024 ** 3 || samples.length > 600000) throw new Error('Export too large');
      const pct = Math.min(100, Math.floor(bytes * 100 / size));
      if (pct !== lastPercent) {
        onProgress(pct);
        lastPercent = pct;
      }
      const text = tail + decoder.decode(chunk, { stream: true });
      const boundary = text.lastIndexOf('<');
      tail = boundary >= 0 && !text.includes('>', boundary) ? text.slice(boundary).slice(-16384) : '';
      if (!text.includes('HKCategoryTypeIdentifierSleepAnalysis')) return;
      for (const [tag] of text.matchAll(/<Record\b[^<>]*>/g)) {
        if (!tag.includes('type="HKCategoryTypeIdentifierSleepAnalysis"')) continue;
        const sample = parseRecord(tag);
        if (sample) samples.push(sample);
      }
    },
  });
  if (/\.zip$/i.test(file.name)) {
    const { ZipReader, BlobReader } = await import('@zip.js/zip.js');
    const reader = new ZipReader(new BlobReader(file), { useWebWorkers: false });
    try {
      const xml = (await reader.getEntries()).find(e => /(^|\/)export\.xml$/i.test(e.filename));
      if (!xml || xml.directory || xml.encrypted) throw new Error('Missing export.xml');
      size = xml.uncompressedSize;
      await xml.getData(sink, { checkSignature: true });
    } finally {
      await reader.close();
    }
  } else {
    await file.stream().pipeTo(sink);
  }
  return nightsFrom(samples);
}
