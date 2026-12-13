import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { dailyState } from './daily.js';
import { resolvePlan } from './plan.js';

// Exercise the actual feed on every deployment, including data-only commits.
// Only report the tab name to avoid printing personal readings in build logs.
test('the published feed can render every dashboard tab', async t => {
  const data = JSON.parse(await readFile(new URL('../../public/fitness.json', import.meta.url), 'utf8'));
  assert.ok(data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length);
  const server = await createServer({
    configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    for (const name of ['Today', 'Training', 'Nutrition', 'Sleep', 'Trends', 'Coach']) {
      await t.test(name, async () => {
        const { default: Page } = await server.ssrLoadModule('/src/pages/' + name + 'Page.jsx');
        const content = renderToStaticMarkup(React.createElement(Page, {
          data, plan: resolvePlan(data, null), daily: dailyState(), savedStages: {},
        }));
        assert.ok(content.includes('<h1'), 'Page should render a heading');
      });
    }
  } finally {
    await server.close();
  }
});
