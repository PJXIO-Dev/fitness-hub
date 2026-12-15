import test from 'node:test';
import assert from 'node:assert/strict';
import { ZipWriter, BlobWriter, TextReader } from '@zip.js/zip.js';
import { stageNights, summary, parseMinutes, sleepFileNights } from './stages.js';
import { importAppleSleep } from './appleSleep.js';
import { sleepReport, withPublishedSleep } from './sleep.js';
import { dayReadings } from './daily.js';

test('Health minutes agree across Today, history and stages without inventing missing stages', () => {
  const data = { today: { date: '2026-02-03', sleepHours: 6.1 }, trends: { sleep: [
    { date: '2026-02-01', value: 8 }, { date: '2026-02-03', value: 6.1 },
  ] } };
  const published = sleepFileNights([
    { date: '2026-02-01', asleepMinutes: -1 },
    { date: '2026-02-02', asleepMinutes: 301, awake: 10 },
    { date: '2026-02-03', asleepMinutes: 368, deep: 50, core: 248, rem: 71, awake: 35 },
  ]);
  const source = withPublishedSleep(data, published);
  const nights = stageNights(source, {}, published);
  assert.deepEqual(sleepReport(source, 3, nights).days.map(d => d.minutes), [480, 301, 368]);
  assert.equal(dayReadings(source, '2026-02-03', nights).sleep, 368);
  assert.equal(nights['2026-02-03'].asleep, 368);
  assert.equal(nights['2026-02-02'], undefined);
  assert.equal(data.today.sleepHours, 6.1);
});

const record = (stage, from, to) => '<Record type="HKCategoryTypeIdentifierSleepAnalysis" ' +
  'sourceName="Fixture" startDate="2026-03-' + from + ':00 +0300" endDate="2026-03-' + to +
  ':00 +0300" value="HKCategoryValueSleepAnalysis' + stage + '"/>';
const sample = '<HealthData>' + [
  record('InBed', '01 21:00', '02 07:30'),
  record('AsleepUnspecified', '01 23:00', '02 04:00'),
  record('AsleepCore', '01 23:00', '02 00:15'),
  record('AsleepCore', '01 23:00', '02 00:15'),
  record('Awake', '02 00:15', '02 00:25'),
  record('AsleepDeep', '02 00:25', '02 01:00'),
  record('AsleepREM', '02 01:00', '02 02:00'),
  record('AsleepCore', '02 02:00', '02 04:00'),
].join('\n') + '</HealthData>';

test('ZIP export groups overnight stages by wake date and excludes Awake, InBed and duplicate samples', async () => {
  const zip = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await zip.add('apple_health_export/export.xml', new TextReader(sample));
  const blob = await zip.close();
  const nights = await importAppleSleep(Object.assign(blob, { name: 'export.zip' }));
  assert.deepEqual(Object.keys(nights), ['2026-03-02']);
  const { timeline, ...totals } = nights['2026-03-02'];
  assert.deepEqual(totals, { awake: 10, core: 195, deep: 35, rem: 60, asleep: 290 });
  assert.equal(timeline.length, 5);
  assert.equal(JSON.stringify(nights).includes('Fixture'), false);
});

test('XML records survive split chunks, and unclassified sleep is preserved', async () => {
  const xml = sample.replace('02 04:00:00','02 05:00:00');
  const data = new TextEncoder().encode(xml);
  const stream = () => new ReadableStream({ start(c) {
    for (let i = 0; i < data.length; i += 43) c.enqueue(data.slice(i, i + 43));
    c.close();
  } });
  const nights = await importAppleSleep({ name: 'export.xml', stream, size: data.length });
  assert.equal(nights['2026-03-02'].unspecified, 60);
  assert.equal(nights['2026-03-02'].asleep, 350);
  assert.deepEqual(await importAppleSleep(new Blob([record('Asleep', '02 01:00', '02 02:00')])), {});
});

test('Duration-only feeds stay empty and stage totals never include awake time', () => {
  const data = { today: { date: '2026-03-03', sleepHours: 7 } };
  assert.deepEqual(stageNights(data), {});
  data.today.sleepStages = { remMin: 95, coreMin: 270, deepMin: 55, awakeMin: 16 };
  data.trends = { sleep: [{ date: '2026-03-02', stages: { rem: 71, core: 250, deep: 59 } }] };
  const nights = stageNights(data);
  assert.equal(nights['2026-03-03'].asleep, 420);
  assert.equal(nights['2026-03-02'].asleep, 380);
  assert.equal(sleepReport(data, 7, nights).average, 400);
  const local = stageNights(data, { '2026-03-03': { rem: 40, core: 220, deep: 80 } });
  assert.equal(local['2026-03-03'].asleep, 340);
  assert.equal(sleepReport(data, 7, local).latest.minutes, 420);
});

test('Published sleep.json is primary and a local entry overrides that night', () => {
  const data = { today: { date: '2026-12-14', sleepHours: 7 } };
  const file = sleepFileNights({
    source: 'Apple Health',
    units: 'minutes',
    nights: [
      { date: '2026-12-14', asleepMinutes: 419, core: 268, deep: 69, rem: 82, awake: 9 },
      { date: '2026-12-11', asleepMinutes: 173, core: null, deep: null, rem: null, awake: 5 },
      { date: 'not-a-date', core: 10, deep: 10, rem: 10 },
    ],
  });
  assert.deepEqual(sleepFileNights(null), {});
  const nights = stageNights(data, {}, file);
  assert.equal(nights['2026-12-14'].core, 268);
  assert.equal(nights['2026-12-14'].deep, 69);
  assert.equal(nights['2026-12-14'].rem, 82);
  assert.equal(nights['2026-12-14'].awake, 9);
  assert.equal(nights['2026-12-14'].asleep, 419);
  assert.equal(nights['2026-12-14'].local, false);
  assert.equal(nights['2026-12-11'], undefined);
  const local = stageNights(data, { '2026-12-14': { rem: 10, core: 20, deep: 30 } }, file);
  assert.equal(local['2026-12-14'].asleep, 60);
  assert.equal(local['2026-12-14'].local, true);
});

test('Manual entries support H:MM and minutes and reject bad values', () => {
  assert.equal(parseMinutes('1:25'), 85);
  assert.equal(parseMinutes('135'), 135);
  assert.ok(Number.isNaN(parseMinutes('1:75')));
  assert.equal(summary({ rem: 10, core: -10 }), null);
  assert.equal(summary({ awake: 45, rem: 1440 }), null);
  assert.equal(summary({ awake: 0, core: 55 }).awake, 0);
});
