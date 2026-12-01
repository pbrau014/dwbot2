import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('owner interface presents the active Discord and signed-reader route and hides held route guidance', async () => {
  const html = await readFile(new URL('../src/ui/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  const pilotSetup = await readFile(new URL('../src/ui/pilot-setup.js', import.meta.url), 'utf8');
  assert.ok(html.indexOf('id="pilot-setup-view"') < html.indexOf('id="organizer-setup-view"'), 'the Pilot format chooser should precede the hidden legacy setup');
  assert.match(pilotSetup, /One-night or four-night tournament\?/);
  assert.match(html, /Downloadable signed update file/);
  assert.match(html, /Signed update text to copy/);
  assert.match(html, /class="status-box held-route-controls"[^>]*hidden/,
    'held gateway and tunnel instructions must remain hidden from the rendered owner workflow');
  assert.match(html, /Discord applies these permissions to GhostFace's server role/i);
  assert.match(html, /may also apply in other channels unless channel permissions deny them/i);
  assert.match(html, /Manage Channels is a server-level permission/i);
  assert.match(html, /review GhostFace's role and channel access in Discord after setup/i);
  assert.match(app, /discordAuthorizationFlowGuard\.begin\(/);
  assert.ok((app.match(/discordAuthorizationFlowGuard\.isCurrent\(/g) || []).length >= 4,
    'both Discord authorization requests must discard stale success and error responses');
});
