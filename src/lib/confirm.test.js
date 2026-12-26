import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { answer, ask, pending, subscribe } from './confirm.js';

test('a question stays open until it is answered', async () => {
  let updates = 0;
  const stop = subscribe(() => updates++);
  const reply = ask({ title: 'Remove?' });
  assert.equal(pending().title, 'Remove?');
  answer(true);
  assert.equal(await reply, true);
  assert.equal(pending(), null);
  assert.equal(updates, 2);
  stop();
  answer(true); // Nothing is open, so a late answer does nothing.
  assert.equal(updates, 2);
});

test('a newer question cancels the open one', async () => {
  const first = ask({ title: 'First' });
  const { id } = pending();
  const second = ask({ title: 'Second' });
  assert.equal(await first, false);
  assert.equal(pending().title, 'Second');
  answer(true, id); // A late reply to the first question can't answer the second.
  assert.equal(pending().title, 'Second');
  answer(false);
  assert.equal(await second, false);
});

test('the site never opens a system popup', async () => {
  const root = new URL('../', import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter(name => /\.jsx?$/.test(name) && !name.endsWith('.test.js'));
  assert.ok(files.length > 40);
  for (const name of files) {
    assert.doesNotMatch(await readFile(new URL(name, root), 'utf8'), /\b(?:window\.)?(?:confirm|alert|prompt)\(/, name);
  }
});
