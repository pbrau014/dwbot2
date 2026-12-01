import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createParticipantEventProfileStore } from '../src/participant-viewer/event-profile-store.js';

function profile(eventCode, feedUrl = `https://feed.example/${eventCode}`) {
  return { schemaVersion: 1, eventCode, displayName: `Event ${eventCode}`, feedUrl, manifestVersion: 1 };
}

test('participant event profile library persists public profiles and supports explicit removal', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-event-profiles-'));
  try {
    const store = createParticipantEventProfileStore({ dataDirectory: root });
    assert.deepEqual(await store.list(), []);
    await store.add(profile('EVENT_A'));
    await store.add(profile('EVENT_B'));
    assert.deepEqual((await store.list()).map((item) => item.eventCode), ['EVENT_A', 'EVENT_B']);
    assert.deepEqual((await createParticipantEventProfileStore({ dataDirectory: root }).list()).map((item) => item.eventCode), ['EVENT_A', 'EVENT_B']);
    assert.equal(await store.remove('EVENT_A'), true);
    assert.deepEqual((await store.list()).map((item) => item.eventCode), ['EVENT_B']);
    assert.equal(await store.remove('EVENT_A'), false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('participant event profile storage never persists access credentials', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-event-profiles-'));
  try {
    const store = createParticipantEventProfileStore({ dataDirectory: root });
    assert.throws(() => store.add({ ...profile('EVENT_A'), accessCode: 'must-not-save' }), /schema|profile/i);
    assert.throws(() => store.add({ ...profile('EVENT_A'), sessionToken: 'must-not-save' }), /schema|profile/i);
    await assert.rejects(readFile(path.join(root, 'event-profiles.json'), 'utf8'));
  } finally { await rm(root, { recursive: true, force: true }); }
});
