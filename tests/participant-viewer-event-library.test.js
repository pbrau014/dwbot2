import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { publicSnapshotSha256 } from '../src/feed/public-feed-contract.js';
import { createParticipantEventProfileStore } from '../src/participant-viewer/event-profile-store.js';
import { startParticipantViewer } from '../src/participant-viewer/server.js';

function profile(eventCode, feedUrl) {
  return { schemaVersion: 1, eventCode, displayName: `Tournament ${eventCode}`, feedUrl, manifestVersion: 1 };
}

function feedSnapshot(eventCode, sourceVersion = 1) {
  const snapshot = { schemaVersion: 2, view: { pageIds: [], publicFieldIds: [] },
    event: { eventCode, name: null, format: null, timezone: null, status: null, startsAt: null, endsAt: null },
    sourceVersion, dataAsOf: '2026-11-14T00:00:00.000Z', publishedAt: '2026-11-14T00:00:00.000Z', standings: [], schedule: [] };
  return { snapshot, sha256: publicSnapshotSha256(snapshot), expiresAt: Date.now() + 3600000, sessionExpiresAt: Date.now() + 3600000 };
}

async function call(app, token, route, { method = 'GET', body } = {}) {
  const response = await fetch(app.origin + route, { method, headers: {
    ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { 'x-dwbot-viewer-launch-token': token } : {}),
  }, ...(body ? { body: JSON.stringify(body) } : {}) });
  let json = {}; try { json = await response.json(); } catch {}
  return { status: response.status, body: json };
}

test('participant viewer imports event profiles while live exchange remains on hold', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-viewer-event-library-'));
  const store = createParticipantEventProfileStore({ dataDirectory: root });
  await store.add(profile('EVENT_A', 'https://feed-a.example'));
  await store.add(profile('EVENT_B', 'https://feed-b.example'));
  const feedCalls = [];
  const fetchImpl = async (url, options = {}) => {
    const value = new URL(url); const method = options.method || 'GET';
    feedCalls.push({ url: value.toString(), method, body: options.body ? JSON.parse(options.body) : null });
    if (method === 'POST' && value.pathname === '/v1/viewer-sessions') {
      const payload = JSON.parse(options.body);
      return new Response(JSON.stringify({ eventCode: payload.eventCode, token: `synthetic-token-long-enough-for-${payload.eventCode}`, expiresAt: Date.now() + 60_000 }), { status: 201 });
    }
    if (method === 'GET' && value.pathname.endsWith('/snapshot')) {
      const eventCode = value.pathname.split('/')[3];
      return new Response(JSON.stringify(feedSnapshot(eventCode)), { status: 200 });
    }
    return new Response(method === 'DELETE' ? null : JSON.stringify({}), { status: method === 'DELETE' ? 204 : 404 });
  };
  const app = await startParticipantViewer({ eventProfileStore: store, fetchImpl });
  const token = new URL(app.launchUrl).hash.slice('#launch='.length);
  try {
    const profiles = await call(app, token, '/api/event-profiles');
    assert.equal(profiles.status, 200);
    assert.deepEqual(profiles.body.profiles.map((item) => item.eventCode), ['EVENT_A', 'EVENT_B']);

    const imported = await call(app, token, '/api/event-profiles', { method: 'POST', body: {
      profile: profile('EVENT_C', 'https://feed-c.example'), trustConfirmed: true,
    } });
    assert.equal(imported.status, 201);
    assert.equal((await store.list()).length, 3);

    const selected = await call(app, token, '/api/select-event', { method: 'POST', body: { eventCode: 'EVENT_B' } });
    assert.equal(selected.status, 200);
    const exchange = await call(app, token, '/api/exchange', { method: 'POST', body: { eventCode: 'EVENT_B', code: 'B'.repeat(24) } });
    assert.equal(exchange.status, 409);
    assert.deepEqual(exchange.body, { error: 'participant_live_route_on_hold_use_discord_and_signed_updates' });
    assert.equal(feedCalls.length, 0, 'held routes must not contact an upstream feed');
  } finally { await app.close(); await rm(root, { recursive: true, force: true }); }
});

test('participant event profile removal clears the active event selection', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-viewer-event-library-'));
  const store = createParticipantEventProfileStore({ dataDirectory: root });
  await store.add(profile('EVENT_A', 'https://feed-a.example'));
  const fetchImpl = async (url, options = {}) => {
    const value = new URL(url);
    if (options.method === 'POST' && value.pathname === '/v1/viewer-sessions') {
      const payload = JSON.parse(options.body);
      return new Response(JSON.stringify({ eventCode: payload.eventCode, token: 'synthetic-token-long-enough-for-tests', expiresAt: Date.now() + 60_000 }), { status: 201 });
    }
    if (options.method === 'GET' && value.pathname.endsWith('/snapshot')) return new Response(JSON.stringify(feedSnapshot('EVENT_A')), { status: 200 });
    return new Response(options.method === 'DELETE' ? null : '{}', { status: options.method === 'DELETE' ? 204 : 404 });
  };
  const app = await startParticipantViewer({ eventProfileStore: store, fetchImpl });
  const token = new URL(app.launchUrl).hash.slice('#launch='.length);
  try {
    const removed = await call(app, token, '/api/event-profiles/EVENT_A', { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.removed, true);
    assert.deepEqual((await call(app, token, '/api/event-profiles')).body.profiles, []);
    assert.equal((await call(app, token, '/api/config')).body.eventCode, null);
  } finally { await app.close(); await rm(root, { recursive: true, force: true }); }
});

test('read-only gateway profile rejects participant screenshot evidence uploads', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dwbot-viewer-readonly-evidence-'));
  const store = createParticipantEventProfileStore({ dataDirectory: root });
  await store.add({ schemaVersion: 1, eventCode: 'EVENT_GATEWAY', displayName: 'Gateway Event',
    gatewayUrl: 'https://gateway.example', manifestVersion: 1 });
  const feedCalls = [];
  const fetchImpl = async (url, options = {}) => {
    const value = new URL(url); const method = options.method || 'GET';
    feedCalls.push({ pathname: value.pathname, method });
    if (method === 'POST' && value.pathname === '/v1/viewer-sessions') {
      const payload = JSON.parse(options.body);
      return new Response(JSON.stringify({ eventCode: payload.eventCode, token: 'synthetic-viewer-token-'.padEnd(40, 'x'), expiresAt: Date.now() + 60_000 }), { status: 201 });
    }
    if (method === 'GET' && value.pathname.endsWith('/snapshot')) {
      const eventCode = value.pathname.split('/')[3];
      return new Response(JSON.stringify(feedSnapshot(eventCode)), { status: 200 });
    }
    return new Response(method === 'DELETE' ? null : JSON.stringify({}), { status: method === 'DELETE' ? 204 : 404 });
  };
  const app = await startParticipantViewer({ eventProfileStore: store, fetchImpl });
  const token = new URL(app.launchUrl).hash.slice('#launch='.length);
  try {
    const exchange = await call(app, token, '/api/exchange', { method: 'POST', body: { eventCode: 'EVENT_GATEWAY', code: 'G'.repeat(24) } });
    assert.equal(exchange.status, 409);
    const beforeUpload = feedCalls.length;
    const response = await fetch(app.origin + '/api/screenshot-evidence', { method: 'POST', headers: {
      'content-type': 'application/octet-stream', 'x-dwbot-viewer-launch-token': token,
      'x-dwbot-screenshot-kind': 'team_score', 'x-dwbot-filename': 'team-score.png',
      'x-dwbot-media-type': 'image/png', 'x-dwbot-private-evidence-ack': 'true',
      'x-dwbot-idempotency-key': 'gateway-screenshot-id-0001',
    }, body: new Uint8Array([1, 2, 3]) });
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: 'participant_live_route_on_hold_use_discord_and_signed_updates' });
    assert.equal(feedCalls.length, beforeUpload);
  } finally { await app.close(); await rm(root, { recursive: true, force: true }); }
});
