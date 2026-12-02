import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createParticipantReplayDiskOutbox } from '../src/participant-viewer/replay-upload-outbox.js';

test('participant replay outbox survives restart and removes payload only after receipt persistence', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-outbox-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const eventCode = 'SYNTHETIC_EVENT';
  const submissionId = 'synthetic-disk-outbox-0001';
  const bytes = Buffer.from('synthetic replay package');
  const outbox = createParticipantReplayDiskOutbox({ directory });
  const claim = await outbox.enqueue({ eventCode, submissionId, bytes });
  assert.equal(claim.state, 'pending');
  assert.deepEqual(await outbox.readPackage({ eventCode, submissionId }), bytes);

  const restarted = createParticipantReplayDiskOutbox({ directory });
  assert.deepEqual(await restarted.readPackage({ eventCode, submissionId }), bytes);
  const receipt = { submissionId, status: 'forwarded', receiptId: 'synthetic-receipt' };
  await restarted.saveReceipt({ eventCode, submissionId, sha256: claim.sha256, receipt });
  assert.equal(await restarted.readPackage({ eventCode, submissionId }), null);
  assert.deepEqual(await restarted.enqueue({ eventCode, submissionId, bytes }), { state: 'confirmed', receipt });
  assert.deepEqual(await fs.readdir(directory), [`${eventCode}-${submissionId}.json`]);
});

test('participant replay outbox rejects conflicting request reuse and enforces its pending capacity', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-capacity-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const outbox = createParticipantReplayDiskOutbox({ directory, maxEntries: 1 });
  const first = { eventCode: 'SYNTHETIC_EVENT', submissionId: 'synthetic-disk-outbox-0002', bytes: Buffer.from('first') };
  await outbox.enqueue(first);
  await assert.rejects(outbox.enqueue({ ...first, bytes: Buffer.from('different') }), (error) => error.statusCode === 409 && error.message === 'submission_id_conflict');
  await assert.rejects(outbox.enqueue({ ...first, submissionId: 'synthetic-disk-outbox-0003' }), (error) => error.statusCode === 429 && error.message === 'replay_outbox_full');
});

test('participant replay outbox cancellation leaves a tombstone that prevents a stale tab from resending', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-cancel-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const outbox = createParticipantReplayDiskOutbox({ directory });
  const upload = { eventCode: 'SYNTHETIC_EVENT', submissionId: 'synthetic-disk-outbox-0005', bytes: Buffer.from('pending upload') };
  await outbox.enqueue(upload);
  assert.deepEqual(await outbox.clearPending(upload), { state: 'cancelled' });
  assert.equal(await outbox.readPackage(upload), null);
  assert.deepEqual(await outbox.enqueue(upload), { state: 'cancelled' });
  await assert.rejects(outbox.enqueue({ ...upload, bytes: Buffer.from('changed upload') }), (error) => error.statusCode === 409);
});

test('participant replay outbox preserves FIFO order when the system clock does not advance', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-order-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const outbox = createParticipantReplayDiskOutbox({ directory, now: () => 1000 });
  const firstId = 'synthetic-disk-outbox-order-01';
  const secondId = 'synthetic-disk-outbox-order-02';
  await outbox.enqueue({ eventCode: 'SYNTHETIC_EVENT', submissionId: firstId, bytes: Buffer.from('first') });
  await outbox.enqueue({ eventCode: 'SYNTHETIC_EVENT', submissionId: secondId, bytes: Buffer.from('second') });
  assert.deepEqual((await outbox.listPending({ eventCode: 'SYNTHETIC_EVENT' })).map((item) => item.submissionId), [firstId, secondId]);
});

test('participant replay outbox removes orphan packages left by an interrupted atomic claim', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-orphan-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  await fs.writeFile(path.join(directory, 'SYNTHETIC_EVENT-synthetic-orphaned-package.dwbevid'), 'orphaned bytes');
  const outbox = createParticipantReplayDiskOutbox({ directory });
  await outbox.enqueue({ eventCode: 'SYNTHETIC_EVENT', submissionId: 'synthetic-disk-outbox-0006', bytes: Buffer.from('current upload') });
  assert.equal((await fs.readdir(directory)).some((name) => name.includes('orphaned-package')), false);
});

test('participant replay outbox rejects unsafe identifiers and fails closed on corrupt manifests', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-disk-corrupt-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const outbox = createParticipantReplayDiskOutbox({ directory });
  await assert.rejects(outbox.enqueue({ eventCode: '../EVENT', submissionId: 'synthetic-disk-outbox-0004', bytes: Buffer.from('x') }),
    (error) => error.statusCode === 400);
  await fs.writeFile(path.join(directory, 'SYNTHETIC_EVENT-synthetic-disk-outbox-0004.json'), '{broken');
  await assert.rejects(outbox.enqueue({ eventCode: 'SYNTHETIC_EVENT', submissionId: 'synthetic-disk-outbox-0004', bytes: Buffer.from('x') }),
    (error) => error.statusCode === 503 && error.message === 'replay_outbox_unavailable');
});

test('participant replay outbox enforces FIFO capacity independently for each event', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-replay-event-capacity-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const outbox = createParticipantReplayDiskOutbox({ directory, maxEntries: 2, now: () => 1000 });
  const firstEventIds = ['synthetic-event-a-0001', 'synthetic-event-a-0002'];
  const secondEventIds = ['synthetic-event-b-0001', 'synthetic-event-b-0002'];

  for (const submissionId of firstEventIds) {
    await outbox.enqueue({ eventCode: 'SYNTHETIC_A', submissionId, bytes: Buffer.from(submissionId) });
  }
  await assert.rejects(outbox.enqueue({ eventCode: 'SYNTHETIC_A', submissionId: 'synthetic-event-a-0003', bytes: Buffer.from('third') }),
    (error) => error.statusCode === 429 && error.message === 'replay_outbox_full');

  for (const submissionId of secondEventIds) {
    await outbox.enqueue({ eventCode: 'SYNTHETIC_B', submissionId, bytes: Buffer.from(submissionId) });
  }
  await assert.rejects(outbox.enqueue({ eventCode: 'SYNTHETIC_B', submissionId: 'synthetic-event-b-0003', bytes: Buffer.from('third') }),
    (error) => error.statusCode === 429 && error.message === 'replay_outbox_full');
  assert.deepEqual((await outbox.listPending({ eventCode: 'SYNTHETIC_A' })).map((item) => item.submissionId), firstEventIds);
  assert.deepEqual((await outbox.listPending({ eventCode: 'SYNTHETIC_B' })).map((item) => item.submissionId), secondEventIds);
});
