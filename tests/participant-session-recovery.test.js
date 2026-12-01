import test from 'node:test';
import assert from 'node:assert/strict';
import { clearParticipantDraft, loadParticipantDraft, saveParticipantDraft } from '../src/participant-viewer/session-recovery.js';
import { clearPendingEvidence, loadPendingEvidence, savePendingEvidence } from '../src/participant-viewer/evidence-recovery.js';
import { startParticipantViewer } from '../src/participant-viewer/server.js';

function memoryStorage() {
  const values = new Map();
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}

function memoryIndexedDB() {
  const records = new Map();
  const factory = { open() {
    const request = { result: {
      objectStoreNames: { contains: () => true },
      createObjectStore() {},
      transaction() { return { objectStore() { return {
        put(value) { records.set(value.eventCode, value); return requestResult(value); },
        get(key) { return requestResult(records.get(key)); },
        delete(key) { records.delete(key); return requestResult(undefined); },
      }; } }; },
      close() {},
    } };
    queueMicrotask(() => request.onsuccess?.());
    return request;
  } };
  function requestResult(result) {
    const request = { result };
    queueMicrotask(() => request.onsuccess?.());
    return request;
  }
  return { factory, records };
}

test('participant drafts survive a page refresh within the same event browser session', () => {
  const storage = memoryStorage();
  const draft = { fields: { chat: 'Please check my score' }, retry: { idempotencyKey: 'stable-key' } };
  assert.equal(saveParticipantDraft('EVENT_1', draft, { storage, now: () => 1000 }), true);
  assert.deepEqual(loadParticipantDraft('EVENT_1', { storage, now: () => 2000 }), draft);
  assert.equal(loadParticipantDraft('EVENT_2', { storage, now: () => 2000 }), null);
});

test('expired, oversized, malformed, and invalid-event drafts are rejected', () => {
  const storage = memoryStorage();
  assert.equal(saveParticipantDraft('../EVENT', { fields: {} }, { storage }), false);
  assert.equal(saveParticipantDraft('EVENT_1', { text: 'x'.repeat(25_000) }, { storage }), false);
  storage.setItem('dwbot-participant-draft-v1:EVENT_1', '{');
  assert.equal(loadParticipantDraft('EVENT_1', { storage }), null);
  assert.equal(saveParticipantDraft('EVENT_2', { fields: { chat: 'draft' } }, { storage, now: () => 1 }), true);
  assert.equal(loadParticipantDraft('EVENT_2', { storage, now: () => 1 + 24 * 60 * 60 * 1000 + 1 }), null);
});

test('storage exceptions fail safely and drafts can be explicitly cleared', () => {
  const storage = memoryStorage();
  assert.equal(saveParticipantDraft('EVENT_1', { fields: {} }, { storage }), true);
  assert.equal(clearParticipantDraft('EVENT_1', { storage }), true);
  assert.equal(loadParticipantDraft('EVENT_1', { storage }), null);
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  assert.equal(saveParticipantDraft('EVENT_1', { fields: {} }, { storage: blocked }), false);
  assert.equal(loadParticipantDraft('EVENT_1', { storage: blocked }), null);
  assert.equal(clearParticipantDraft('EVENT_1', { storage: blocked }), false);
});

test('participant viewer serves the draft-recovery module to the browser', async () => {
  const app = await startParticipantViewer({ gatewayUrl: 'https://feed.example.invalid', eventCode: 'EVENT_1' });
  try {
    const response = await fetch(app.origin + '/session-recovery.js');
    assert.equal(response.status, 200);
    assert.match(await response.text(), /saveParticipantDraft/);
    const evidenceResponse = await fetch(app.origin + '/evidence-recovery.js');
    assert.equal(evidenceResponse.status, 200);
    assert.match(await evidenceResponse.text(), /savePendingEvidence/);
  } finally { await app.close(); }
});

test('selected evidence is opt-in, event-scoped, size-validated, and expires after 24 hours', async () => {
  const { factory, records } = memoryIndexedDB();
  const replay = new File([new Uint8Array(5)], 'battle.wowsreplay');
  const log = new File(['synthetic log'], 'python.log');
  const submissionId = 'synthetic-idempotency-0001';
  assert.equal(await savePendingEvidence('EVENT_1', { replay, log, submissionId, gameId: 'game_1' }, { indexedDBImpl: factory, now: () => 1000 }), true);
  assert.equal(records.has('EVENT_1'), true);
  const restored = await loadPendingEvidence('EVENT_1', { indexedDBImpl: factory, now: () => 2000 });
  assert.equal(restored.replay.name, 'battle.wowsreplay');
  assert.equal(restored.submissionId, submissionId);
  assert.equal(restored.gameId, 'game_1');
  assert.equal(await loadPendingEvidence('EVENT_2', { indexedDBImpl: factory, now: () => 2000 }), null);
  assert.equal(await savePendingEvidence('../EVENT', { replay, submissionId }, { indexedDBImpl: factory }), false);
  assert.equal(await savePendingEvidence('EVENT_2', { replay: new File(['bad'], 'bad.txt'), submissionId }, { indexedDBImpl: factory }), false);
  assert.equal(await loadPendingEvidence('EVENT_1', { indexedDBImpl: factory, now: () => 1000 + 24 * 60 * 60 * 1000 + 1 }), null);
  assert.equal(records.has('EVENT_1'), false);
  assert.equal(await clearPendingEvidence('EVENT_1', { indexedDBImpl: factory }), true);
});
