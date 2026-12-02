import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createParticipantEventProfileStore } from '../src/participant-viewer/event-profile-store.js';
import { createSignedPublicSnapshot } from '../src/feed/signed-public-snapshot.js';

async function withStore(run) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-profile-recovery-'));
  const pair = generateKeyPairSync('ed25519');
  const snapshotPublicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const snapshotKeyId = createHash('sha256').update(pair.publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24);
  const snapshot = (sequence, sourceVersion = 1) => createSignedPublicSnapshot({ schemaVersion: 2,
    view: { pageIds: [], publicFieldIds: [] },
    event: { eventCode: 'EVENT_A', name: null, format: null, timezone: null, status: null, startsAt: null, endsAt: null },
    sourceVersion, dataAsOf: '2026-11-13T12:00:00.000Z', publishedAt: '2026-11-13T12:00:00.000Z', standings: [], schedule: [] },
  { privateKey: pair.privateKey, keyId: snapshotKeyId, updateSequence: sequence });
  const store = createParticipantEventProfileStore({ dataDirectory: root });
  try {
    await store.add({ schemaVersion: 1, eventCode: 'EVENT_A', displayName: 'Synthetic event', snapshotPublicKeyPem, snapshotKeyId, manifestVersion: 1, initialSnapshot: snapshot(2) });
    await run({ root, store, snapshot });
  } finally { await rm(root, { recursive: true, force: true }); }
}

test('a queued older signed update cannot overwrite a newer persisted sequence', async () => {
  await withStore(async ({ root, store, snapshot }) => {
    const newer = store.setInitialSnapshot('EVENT_A', snapshot(4));
    const stale = store.setInitialSnapshot('EVENT_A', snapshot(3));
    await assert.rejects(stale, { message: 'signed_update_stale', status: 409 });
    await newer;
    assert.equal((await createParticipantEventProfileStore({ dataDirectory: root }).list())[0].initialSnapshot.updateSequence, 4);
  });
});

test('a repeated signed sequence is idempotent but conflicting content and unsequenced rollback are rejected', async () => {
  await withStore(async ({ store, snapshot }) => {
    const envelope = snapshot(3);
    await store.setInitialSnapshot('EVENT_A', envelope);
    assert.deepEqual((await store.setInitialSnapshot('EVENT_A', envelope)).initialSnapshot, envelope);
    await assert.rejects(store.setInitialSnapshot('EVENT_A', snapshot(3, 2)), { message: 'signed_update_sequence_conflict', status: 409 });
    await assert.rejects(store.setInitialSnapshot('EVENT_A', snapshot(undefined)), { message: 'signed_update_stale', status: 409 });
    assert.equal((await store.list())[0].initialSnapshot.updateSequence, 3);
  });
});

test('oversized or corrupt profiles fail closed and an explicit last-good restore remains available', async () => {
  await withStore(async ({ root, store }) => {
    const file = path.join(root, 'event-profiles.json');
    await writeFile(file, Buffer.alloc(8 * 1024 * 1024 + 1, 97));
    await assert.rejects(store.list(), /exceeds its supported size/);
    await writeFile(file, '{');
    await assert.rejects(store.list(), /malformed/);
    assert.equal((await store.restoreLastGood()).restored, true);
    assert.equal((await store.list())[0].initialSnapshot.updateSequence, 2);
  });
});

test('a private signing key disguised as the profile public key is rejected before persistence', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-profile-secret-'));
  try {
    const pair = generateKeyPairSync('ed25519');
    const snapshotKeyId = createHash('sha256').update(pair.publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24);
    const snapshotPublicKeyPem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const store = createParticipantEventProfileStore({ dataDirectory: root });
    assert.throws(() => store.add({ schemaVersion: 1, eventCode: 'EVENT_A', displayName: 'Synthetic event', snapshotPublicKeyPem, snapshotKeyId, manifestVersion: 1 }), /public key/i);
    assert.deepEqual(await store.list(), []);
  } finally { await rm(root, { recursive: true, force: true }); }
});
