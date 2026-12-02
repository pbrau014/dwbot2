import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateCheckService } from '../src/runtime/update-check.js';

const release = (tag_name, prerelease = false, draft = false) => ({ tag_name, prerelease, draft });
const response = (body) => ({ ok: true, json: async () => body });

test('stable channel refuses drafts and prereleases even with a stable-looking tag', async () => {
  for (const candidate of [release('v0.2.0', true), release('v0.2.0', false, true)]) {
    const service = createUpdateCheckService({ currentVersion: '0.1.12', fetchImpl: async () => response(candidate) });
    assert.equal((await service.check()).state, 'unavailable');
  }
});
test('beta channel compares numeric versions, ignores drafts and malformed tags, and uses the fixed release endpoint', async () => {
  let request;
  const service = createUpdateCheckService({ currentVersion: '0.1.12', releaseChannel: 'beta', fetchImpl: async (url, options) => {
    request = { url, options };
    return response([release('v0.3.0-beta.1', true, true), release('v0.2.0-beta.2', true), release('v0.2.0-beta.10', true), release('v0.2.0', true), release('v0.1.15'), release('v9007199254740992.0.0')]);
  }});
  const result = await service.check();
  assert.equal(result.state, 'update_available');
  assert.equal(result.latestVersion, '0.2.0-beta.10');
  assert.equal(request.url, 'https://api.github.com/repos/pbrau014/dwbot2/releases?per_page=100');
  assert.equal(request.options.redirect, 'error');
  assert.equal(result.releasesUrl, 'https://github.com/pbrau014/dwbot2/releases');
});
test('release candidates and stable builds outrank beta builds of the same version', async () => {
  for (const latest of ['0.2.0-rc.1', '0.2.0']) {
    const service = createUpdateCheckService({ currentVersion: '0.2.0-beta.10', releaseChannel: 'beta', fetchImpl: async () => response([release('v0.2.0-beta.11', true), release('v' + latest, latest.includes('-'))]) });
    assert.equal((await service.check()).latestVersion, latest);
    assert.equal((await service.check()).state, 'update_available');
  }
});
test('invalid release channels and unsafe version components fail closed', async () => {
  assert.throws(() => createUpdateCheckService({ currentVersion: '0.1.12', releaseChannel: 'unknown' }), /release channel/i);
  assert.throws(() => createUpdateCheckService({ currentVersion: '9007199254740992.0.0' }), /version/i);
});
