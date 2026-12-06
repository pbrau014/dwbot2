import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [app, html] = await Promise.all([
  readFile(new URL('../src/ui/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/ui/index.html', import.meta.url), 'utf8'),
]);

test('editable Discord publication destination controls are removed in favor of fixed channel defaults', () => {
  assert.doesNotMatch(app, /function clearPublicationTargetEdit\(/);
  assert.doesNotMatch(app, /byId\('publication-enabled'\)/);
  assert.doesNotMatch(html, /id="publication-enabled"/);
});

test('default Discord channel structure is presented as read-only information', () => {
  assert.match(html, /tournament-information/);
  assert.match(html, /tournament-chat/);
  assert.match(html, /admin-operations/);
});
