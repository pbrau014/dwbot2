import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateCheckService } from '../src/runtime/update-check.js';

test('a synchronous transport failure does not permanently wedge the update check', async () => {
  let calls = 0;
  const service = createUpdateCheckService({ currentVersion: '0.1.12', fetchImpl: () => {
    if (++calls === 1) throw new Error('offline');
    return Promise.resolve({ ok: true, json: async () => ({ tag_name: 'v0.1.13' }) });
  }});
  assert.equal((await service.check()).state, 'unavailable');
  assert.equal((await service.check({ force: true })).state, 'update_available');
  assert.equal(calls, 2);
});
test('a backwards clock adjustment does not indefinitely extend the update cache', async () => {
  let now = 2000;
  let calls = 0;
  const service = createUpdateCheckService({ currentVersion: '0.1.12', clock: () => now, fetchImpl: async () => {
    calls++;
    return { ok: true, json: async () => ({ tag_name: 'v0.1.12' }) };
  }});
  await service.check();
  now = 1000;
  await service.check();
  assert.equal(calls, 2);
});
test('a stalled response body cannot indefinitely block update checking', { timeout: 4000 }, async () => {
  const service = createUpdateCheckService({ currentVersion: '0.1.12', fetchImpl: async () => ({ ok: true, json: () => new Promise(() => {}) }) });
  assert.equal((await service.check()).state, 'unavailable');
});
