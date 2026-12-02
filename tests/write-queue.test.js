import test from 'node:test';
import assert from 'node:assert/strict';
import { createWriteQueue } from '../src/persistence/write-queue.js';

test('tracks queued operations, duration, failures, and SQLite busy outcomes', async () => {
  const queue = createWriteQueue();
  assert.deepEqual(queue.metrics, {
    pendingOperations: 0,
    completedOperations: 0,
    failedOperations: 0,
    busyFailures: 0,
    lastOperationDurationMs: null,
    maxOperationDurationMs: 0,
  });

  let signalStarted;
  let release;
  const started = new Promise((resolve) => { signalStarted = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  const first = queue.run(async () => {
    signalStarted();
    await gate;
    return 'first';
  });
  await started;
  const second = queue.run(() => 'second');
  assert.equal(queue.metrics.pendingOperations, 2);
  release();
  assert.deepEqual(await Promise.all([first, second]), ['first', 'second']);
  assert.equal(queue.metrics.pendingOperations, 0);
  assert.equal(queue.metrics.completedOperations, 2);
  assert.equal(queue.metrics.lastOperationDurationMs >= 0, true);
  assert.equal(queue.metrics.maxOperationDurationMs >= queue.metrics.lastOperationDurationMs, true);

  const busy = Object.assign(new Error('database busy'), { code: 'SQLITE_BUSY', errcode: 5 });
  await assert.rejects(queue.run(() => { throw busy; }), /database busy/);
  assert.equal(queue.metrics.failedOperations, 1);
  assert.equal(queue.metrics.busyFailures, 1);
});

test('pending metrics reflect settled success and failure immediately to callers', async () => {
  const queue = createWriteQueue();
  await queue.run(() => 'saved');
  assert.equal(queue.pending, 0);
  assert.equal(queue.metrics.pendingOperations, 0);
  try { await queue.run(() => { throw new Error('failed'); }); assert.fail('expected failure'); }
  catch (error) { assert.equal(error.message, 'failed'); }
  assert.equal(queue.pending, 0);
  assert.equal(await queue.run(() => 'recovered'), 'recovered');
  assert.equal(queue.metrics.pendingOperations, 0);
});
