import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  decodeBase64, encodeBase64, fetchPublishedLogbook, logbookFile, mergeLogbooks, normalizeLogbook, publishedLogbookUrl, pullLogbook, pushLogbook, riyadhDay,
} from './logbookSync.js';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test('Normalizing a logbook drops invalid foods, dates and hidden keys', () => {
  const book = normalizeLogbook({
    updated: '2026-12-17T15:00:00.000Z',
    saved: [{ name: 'Greek yogurt', kcal: 120 }, { name: 'Broken' }],
    days: {
      '2026-12-17': [{ name: 'Lunch', kcal: 400 }, { name: 'No calories' }],
      'not-a-date': [{ name: 'Ignored', kcal: 10 }],
      '2026-12-16': [],
    },
    hidden: { '2026-12-17': ['key', 3], 'bad': ['key'] },
  });
  assert.deepEqual(book.saved, [{ name: 'Greek yogurt', kcal: 120 }]);
  assert.deepEqual(Object.keys(book.days), ['2026-12-17']);
  assert.deepEqual(book.days['2026-12-17'], [{ name: 'Lunch', kcal: 400 }]);
  assert.deepEqual(book.hidden, { '2026-12-17': ['key'] });
  assert.equal(book.updated, '2026-12-17T15:00:00.000Z');
  assert.equal(normalizeLogbook(null), null);
  assert.equal(normalizeLogbook([]), null);
  assert.equal(normalizeLogbook({ saved: [], days: {} }).updated, null);
});

test('The stored file keeps saved foods, days, hidden meals and an update time', () => {
  const book = {
    updated: '2026-12-17T15:00:00.000Z',
    saved: [{ name: 'EFX Karbolyn Fuel', kcal: 300, carbsG: 75 }],
    days: { '2026-12-17': [{ name: 'Lunch', kcal: 400, time: '12:30', id: 'a' }] },
    hidden: { '2026-12-17': ['key'] },
  };
  const file = JSON.parse(logbookFile(book));
  assert.deepEqual(file, JSON.parse(JSON.stringify(book)));
});

test('Base64 helpers round-trip Unicode food names', () => {
  const text = JSON.stringify({ name: 'سالمون — Salmon bowl', kcal: 520 });
  assert.equal(decodeBase64(encodeBase64(text)), text);
});

test('Published logbook refreshes carry a timestamp to skip the CDN copy', () => {
  assert.equal(publishedLogbookUrl('/fitness-hub/', 1700000000000), '/fitness-hub/logbook.json?v=1700000000000');
  assert.match(publishedLogbookUrl('/'), /^\/logbook\.json\?v=\d+$/);
});

test('Reading the published logbook ignores 404 and parses valid files', async () => {
  assert.equal(await fetchPublishedLogbook('https://example.test/logbook.json', async () => jsonResponse(404, {})), null);
  const fetched = await fetchPublishedLogbook('https://example.test/logbook.json', async () => jsonResponse(200, {
    updated: '2026-12-17T15:00:00.000Z', saved: [{ name: 'Rice', kcal: 200 }], days: {}, hidden: {},
  }));
  assert.equal(fetched.saved[0].name, 'Rice');
  assert.deepEqual(fetched.days, {});
});

test('Pushing the logbook updates public/logbook.json with the existing file sha', async () => {
  const existing = { updated: '2026-12-17T14:00:00.000Z', saved: [], days: {}, hidden: {} };
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (!options.method || options.method === 'GET') {
      return jsonResponse(200, { sha: 'blob-sha', content: encodeBase64(JSON.stringify(existing)) });
    }
    return jsonResponse(200, { content: { sha: 'new-sha' } });
  };
  const book = { updated: '2026-12-17T15:00:00.000Z', saved: [{ name: 'Rice', kcal: 200 }], days: {}, hidden: {} };
  await pushLogbook('token-123', book, fakeFetch);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /contents\/public\/logbook\.json\?ref=main$/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer token-123');
  const put = calls[1];
  assert.equal(put.options.method, 'PUT');
  assert.equal(put.options.headers.Authorization, 'Bearer token-123');
  const body = JSON.parse(put.options.body);
  assert.equal(body.sha, 'blob-sha');
  assert.equal(body.branch, 'main');
  assert.match(body.message, /logbook/i);
  assert.deepEqual(JSON.parse(decodeBase64(body.content)), JSON.parse(JSON.stringify(book)));
});

test('Pushing creates the file without a sha when it does not exist yet', async () => {
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (!options.method || options.method === 'GET') return jsonResponse(404, { message: 'Not Found' });
    return jsonResponse(201, { content: { sha: 'new-sha' } });
  };
  const book = { updated: '2026-12-17T15:00:00.000Z', saved: [], days: {}, hidden: {} };
  await pushLogbook('token-123', book, fakeFetch);
  const body = JSON.parse(calls[1].options.body);
  assert.equal('sha' in body, false);
});

test('GitHub errors report rejected tokens and conflicts', async () => {
  const pull401 = async () => jsonResponse(401, { message: 'Bad credentials' });
  await assert.rejects(() => pullLogbook('bad', pull401), /Token was rejected by GitHub/);
  const pull409 = async (url, options = {}) => (options.method === 'PUT'
    ? jsonResponse(409, { message: 'sha does not match' })
    : jsonResponse(404, { message: 'Not Found' }));
  const book = { updated: '2026-12-17T15:00:00.000Z', saved: [], days: {}, hidden: {} };
  await assert.rejects(() => pushLogbook('token', book, pull409), /changed on GitHub/);
  const pull403 = async () => jsonResponse(403, { message: 'Resource not accessible' });
  await assert.rejects(() => pullLogbook('token', pull403), /refused the token/);
});

test('Meal dates use the Asia/Riyadh calendar day', () => {
  assert.equal(riyadhDay(new Date('2026-12-29T21:30:00Z')), '2026-12-30');
  assert.equal(riyadhDay(new Date('2026-12-29T20:30:00Z')), '2026-12-29');
});

test('Merging keeps remote-only keys and meals while applying local days', () => {
  const merged = mergeLogbooks({
    updated: '2026-12-17T16:02:04.264Z',
    note: 'keep me',
    saved: [{ name: 'Rice', kcal: 200 }],
    days: { '2026-12-28': [{ id: 'old', name: 'Soup', time: '19:00', kcal: 300, proteinG: 20, carbsG: 30, fatG: 8 }] },
    hidden: {},
  }, {
    updated: '2026-12-29T18:00:00.000Z',
    saved: [{ name: 'Rice', kcal: 200 }],
    days: { '2026-12-29': [{ id: 'm1', name: 'Chicken', time: '13:00', kcal: 540, proteinG: 45, carbsG: 40, fatG: 18 }] },
    hidden: {},
  });
  assert.equal(merged.note, 'keep me');
  assert.equal(merged.days['2026-12-28'][0].name, 'Soup');
  assert.deepEqual(merged.days['2026-12-29'][0], {
    name: 'Chicken', time: '13:00', kcal: 540, proteinG: 45, carbsG: 40, fatG: 18, id: 'm1',
  });
});

test('Pushing writes daily meals and retries after a SHA conflict', async () => {
  let sha = 'sha-1';
  let remote = {
    updated: '2026-12-17T16:02:04.264Z',
    saved: [{ name: 'Rice', kcal: 200 }],
    days: {},
    hidden: {},
    extra: true,
  };
  const puts = [];
  const fakeFetch = async (url, options = {}) => {
    if (!options.method || options.method === 'GET') {
      return jsonResponse(200, { sha, content: encodeBase64(JSON.stringify(remote)) });
    }
    const body = JSON.parse(options.body);
    puts.push(body);
    if (body.sha !== sha) return jsonResponse(409, { message: 'sha does not match' });
    remote = JSON.parse(decodeBase64(body.content));
    sha = 'sha-' + (puts.length + 1);
    return jsonResponse(200, { content: { sha } });
  };
  const book = {
    updated: '2026-12-29T18:00:00.000Z',
    saved: [{ name: 'Rice', kcal: 200 }],
    days: {
      '2026-12-29': [{
        id: 'm1', name: 'Chicken and rice', time: '13:10', kcal: 540,
        proteinG: 45, carbsG: 40, fatG: 18, local: true,
      }],
    },
    hidden: {},
  };
  sha = 'sha-stale';
  const first = pushLogbook('token-123', book, async (url, options = {}) => {
    if (options.method === 'PUT' && puts.length === 0) {
      puts.push(JSON.parse(options.body));
      sha = 'sha-2';
      remote = { ...remote, days: { '2026-12-28': [{ id: 'keep', name: 'Soup', kcal: 300, time: '19:00' }] } };
      return jsonResponse(409, { message: 'sha does not match' });
    }
    return fakeFetch(url, options);
  });
  await first;
  assert.equal(puts.length, 2);
  assert.equal(remote.extra, true);
  assert.equal(remote.days['2026-12-28'][0].name, 'Soup');
  assert.equal(remote.days['2026-12-29'][0].name, 'Chicken and rice');
  assert.equal(remote.days['2026-12-29'][0].kcal, 540);
  assert.equal(remote.days['2026-12-29'][0].proteinG, 45);
  assert.equal(remote.days['2026-12-29'][0].carbsG, 40);
  assert.equal(remote.days['2026-12-29'][0].fatG, 18);
  assert.equal(remote.days['2026-12-29'][0].time, '13:10');
});

test('A deleted local meal is not restored from the remote day', () => {
  const merged = mergeLogbooks({
    days: { '2026-12-29': [{ id: 'm1', name: 'Chicken', kcal: 540, time: '13:00' }] },
    saved: [], hidden: {},
  }, {
    days: {},
    saved: [], hidden: {},
    removed: { '2026-12-29': ['m1'] },
  }, { preferLocalHidden: true });
  assert.deepEqual(merged.days, {});
});
