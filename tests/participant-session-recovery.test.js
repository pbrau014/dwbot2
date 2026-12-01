import test from 'node:test';
import assert from 'node:assert/strict';
import { clearParticipantDraft, loadParticipantDraft, saveParticipantDraft } from '../src/participant-viewer/session-recovery.js';
import { startParticipantViewer } from '../src/participant-viewer/server.js';

function memoryStorage() {
  const values = new Map();
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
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
  } finally { await app.close(); }
});
