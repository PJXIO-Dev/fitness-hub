// GitHub Pages caches index.html for up to 10 minutes, so a normal reload can
// keep serving the previous bundle. Compare the entry assets in the published
// HTML with the ones this tab is running and offer a cache-busting reload.

const entryAsset = /assets\/index-[A-Za-z0-9_-]+\.(?:js|css)/g;
const oneAsset = /assets\/index-[A-Za-z0-9_-]+\.(?:js|css)/;

export function assetSignature(html) {
  const names = String(html || '').match(entryAsset);
  return names ? [...new Set(names)].sort().join('|') : '';
}

export function currentSignature(doc = document) {
  const nodes = doc.querySelectorAll('script[type="module"][src], link[rel="stylesheet"][href]');
  const names = [];
  for (const node of nodes) {
    const url = node.getAttribute('src') || node.getAttribute('href') || '';
    const match = url.match(oneAsset);
    if (match) names.push(match[0]);
  }
  return [...new Set(names)].sort().join('|');
}

export function isNewerVersion(remote, current) {
  return Boolean(remote && current && remote !== current);
}

export async function fetchLatestSignature(base, fetchImpl = fetch, now = Date.now(), signal) {
  const response = await fetchImpl(base + 'index.html?ts=' + now, { cache: 'no-store', signal });
  if (!response.ok) return '';
  return assetSignature(await response.text());
}

export async function checkForUpdate({ base, fetchImpl = fetch, doc = document, now = Date.now(), signal } = {}) {
  try {
    const remote = await fetchLatestSignature(base, fetchImpl, now, signal);
    return isNewerVersion(remote, currentSignature(doc));
  } catch {
    return false;
  }
}

export function cacheBustUrl(href, now = Date.now()) {
  const url = new URL(href);
  url.searchParams.set('v', String(now));
  return url.toString();
}

export function reloadWithCacheBuster(now = Date.now()) {
  window.location.replace(cacheBustUrl(window.location.href, now));
}
