import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateCheckService } from '../src/runtime/update-check.js';

test('oversized release response is rejected and cancelled without consuming its whole body', async () => {
  let pulled = 0;
  let cancelled = false;
  const padding = new Uint8Array(1024 * 1024).fill(32);
  const body = new ReadableStream({
    pull(controller) {
      if (pulled++ === 0) controller.enqueue(new TextEncoder().encode('{"tag_name":"v0.2.0"}'));
      else controller.enqueue(padding);
      if (pulled === 25) controller.close();
    },
    cancel() { cancelled = true; },
  });
  const service = createUpdateCheckService({ currentVersion: '0.1.12', fetchImpl: async () => new Response(body) });
  assert.equal((await service.check()).state, 'unavailable');
  assert.equal(cancelled, true);
  assert.ok(pulled < 25);
});

test('valid streamed release response and recovery after invalid JSON', async () => {
  let calls = 0;
  const service = createUpdateCheckService({ currentVersion: '0.1.12', fetchImpl: async () => new Response(++calls === 1 ? '{' : '{"tag_name":"v0.2.0","name":"舰⚓"}') });
  assert.equal((await service.check()).state, 'unavailable');
  assert.equal((await service.check({ force: true })).state, 'update_available');
});
