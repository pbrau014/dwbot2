import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { loadParticipantViewerPackageConfig, resolveParticipantViewerConfigPath } from '../src/participant-viewer/package-config.js';

test('participant package configuration resolves from the package root, independent of working directory', () => {
  assert.equal(resolveParticipantViewerConfigPath({ runtimeDirectory: 'C:/bundle/src/runtime' }), 'C:\\bundle\\participant-config.json');
  assert.equal(resolveParticipantViewerConfigPath({ runtimeDirectory: 'C:/bundle/src/runtime', override: 'C:/custom/config.json' }), 'C:\\custom\\config.json');
  assert.throws(() => resolveParticipantViewerConfigPath({ runtimeDirectory: '' }), /runtime directory/);
});

test('participant package requires a pinned signed-update key while live feed routes are held', async () => {
  await assert.rejects(loadParticipantViewerPackageConfig({
    configPath: 'participant-config.json', readConfig: async () => JSON.stringify({ feedUrl: 'https://feed.example/v1', eventCode: 'PILOT_1' }), env: {},
  }), /needs an HTTPS feed or a trusted signed-update key/);
});

test('participant package does not activate a configured gateway while live routes are held', async () => {
  await assert.rejects(loadParticipantViewerPackageConfig({
    configPath: 'participant-config.json', readConfig: async () => JSON.stringify({ gatewayUrl: 'https://owner-gateway.example/v1', eventCode: 'PILOT_1' }), env: {},
  }), /needs an HTTPS feed or a trusted signed-update key/);
});

test('participant package refuses bot tokens and unknown configuration fields', async () => {
  await assert.rejects(loadParticipantViewerPackageConfig({
    configPath: 'participant-config.json', readConfig: async () => JSON.stringify({ feedUrl: 'https://feed.example/v1', eventCode: 'PILOT_1', botToken: 'never-allowed' }), env: {},
  }), /unsupported fields/);
});

test('participant package preserves launcher event code but ignores live feed settings while held', async () => {
  const pair = generateKeyPairSync('ed25519');
  const snapshotPublicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const snapshotKeyId = createHash('sha256').update(pair.publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24);
  const config = await loadParticipantViewerPackageConfig({ configPath: 'participant-config.json',
    env: { DWBOT_PARTICIPANT_FEED_URL: 'https://feed.example/v1', DWBOT_PARTICIPANT_EVENT_CODE: 'PILOT_1' },
    readConfig: async () => JSON.stringify({ snapshotPublicKeyPem, snapshotKeyId }) });
  assert.equal(config.feedUrl, null);
  assert.equal(config.eventCode, 'PILOT_1');
});

test('participant package supports signed attachment fallback with a pinned public verification key and no feed', async () => {
  const pair = generateKeyPairSync('ed25519');
  const snapshotPublicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const snapshotKeyId = createHash('sha256').update(pair.publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24);
  const config = await loadParticipantViewerPackageConfig({
    configPath: 'participant-config.json',
    readConfig: async () => JSON.stringify({ eventCode: 'PILOT_1', feedUrl: null, snapshotPublicKeyPem, snapshotKeyId }),
    env: {},
  });
  assert.equal(config.feedUrl, null);
  assert.equal(config.eventCode, 'PILOT_1');
  assert.equal(config.snapshotKeyId, snapshotKeyId);
});
