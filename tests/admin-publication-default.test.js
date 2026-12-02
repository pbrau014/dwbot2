import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [app, html] = await Promise.all([
  readFile(new URL('../src/ui/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/ui/index.html', import.meta.url), 'utf8'),
]);

test('a new Discord publication destination starts disabled', () => {
  const reset = app.match(/function clearPublicationTargetEdit\(\) \{([\s\S]*?)\n\}/)?.[1];
  assert.ok(reset, 'publication form reset handler exists');
  assert.match(reset, /byId\('publication-enabled'\)\.checked = false;/);
  assert.doesNotMatch(reset, /byId\('publication-enabled'\)\.checked = true;/);
  assert.match(html, /<input id="publication-enabled" type="checkbox" disabled>/);
});

test('editing a saved destination restores its saved enabled state', () => {
  assert.match(app, /byId\('publication-enabled'\)\.checked = button\.dataset\.enabled === 'true';/);
});
