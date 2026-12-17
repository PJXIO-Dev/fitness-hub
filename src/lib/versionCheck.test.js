import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assetSignature, cacheBustUrl, checkForUpdate, currentSignature, fetchLatestSignature, isNewerVersion,
} from './versionCheck.js';

const published = '<!doctype html><html><head>'
  + '<script type="module" crossorigin src="/fitness-hub/assets/index-New123.js"></script>'
  + '<link rel="stylesheet" crossorigin href="/fitness-hub/assets/index-NewCss.css">'
  + '</head><body><script src="/fitness-hub/assets/TodayPage-Old.js"></script></body></html>';

const htmlResponse = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body });
const docFor = (urls) => ({ querySelectorAll: () => urls.map((url) => ({ getAttribute: () => url })) });

test('The entry asset signature covers the hashed JS and CSS and ignores lazy chunks', () => {
  assert.equal(assetSignature(published), 'assets/index-New123.js|assets/index-NewCss.css');
  assert.equal(assetSignature('<script type="module" src="/fitness-hub/src/main.jsx"></script>'), '');
  assert.equal(assetSignature(''), '');
});

test('The running page signature matches the published HTML when it is up to date', () => {
  const doc = docFor(['/fitness-hub/assets/index-New123.js', '/fitness-hub/assets/index-NewCss.css']);
  assert.equal(currentSignature(doc), assetSignature(published));
  assert.equal(isNewerVersion(assetSignature(published), currentSignature(doc)), false);
  const older = docFor(['/fitness-hub/assets/index-Old.js', '/fitness-hub/assets/index-OldCss.css']);
  assert.equal(isNewerVersion(assetSignature(published), currentSignature(older)), true);
  assert.equal(isNewerVersion('', currentSignature(doc)), false);
  assert.equal(isNewerVersion(assetSignature(published), ''), false);
});

test('The latest HTML is fetched with a timestamp and no browser cache', async () => {
  const calls = [];
  const fakeFetch = async (url, options) => {
    calls.push({ url, options });
    return htmlResponse(200, published);
  };
  const signature = await fetchLatestSignature('/fitness-hub/', fakeFetch, 777);
  assert.equal(signature, 'assets/index-New123.js|assets/index-NewCss.css');
  assert.equal(calls[0].url, '/fitness-hub/index.html?ts=777');
  assert.equal(calls[0].options.cache, 'no-store');
  assert.equal(await fetchLatestSignature('/fitness-hub/', async () => htmlResponse(404, ''), 777), '');
});

test('checkForUpdate reports a new deploy, stays quiet when current, and ignores failures', async () => {
  const doc = docFor(['/fitness-hub/assets/index-Old.js', '/fitness-hub/assets/index-OldCss.css']);
  const adapter = (text) => async () => htmlResponse(200, text);
  assert.equal(await checkForUpdate({ base: '/fitness-hub/', fetchImpl: adapter(published), doc, now: 1 }), true);
  assert.equal(await checkForUpdate({ base: '/fitness-hub/', fetchImpl: adapter('<html><head></head></html>'), doc, now: 1 }), false);
  assert.equal(await checkForUpdate({ base: '/fitness-hub/', fetchImpl: async () => { throw new Error('offline'); }, doc, now: 1 }), false);
});

test('The reload URL carries a fresh query value and keeps the sleep shortcut hash', () => {
  assert.equal(cacheBustUrl('https://pjxio-dev.github.io/fitness-hub/', 42), 'https://pjxio-dev.github.io/fitness-hub/?v=42');
  assert.equal(
    cacheBustUrl('https://pjxio-dev.github.io/fitness-hub/?v=1#sleep-v1=abc', 42),
    'https://pjxio-dev.github.io/fitness-hub/?v=42#sleep-v1=abc',
  );
});
