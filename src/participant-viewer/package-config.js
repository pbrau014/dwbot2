import { createHash, createPublicKey } from 'node:crypto';
import path from 'node:path';
import { PARTICIPANT_LIVE_GATEWAY_ENABLED } from '../config/runtime-feature-state.js';

const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;

export function resolveParticipantViewerConfigPath({ runtimeDirectory, override = null } = {}) {
  if (override !== null) {
    if (typeof override !== 'string' || !override.trim()) throw new Error('Participant package configuration override path is invalid.');
    return path.resolve(override);
  }
  if (typeof runtimeDirectory !== 'string' || !runtimeDirectory.trim()) throw new Error('Participant package runtime directory is required.');
  return path.resolve(runtimeDirectory, '../..', 'participant-config.json');
}

export async function loadParticipantViewerPackageConfig({ configPath, env = process.env, readConfig } = {}) {
  if (typeof configPath !== 'string' || !configPath.trim()) throw new Error('A participant package configuration path is required.');
  const load = typeof readConfig === 'function' ? readConfig : async () => (await import('node:fs/promises')).readFile(configPath, 'utf8');
  let packaged = {};
  try {
    const raw = await load(configPath);
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.keys(parsed).some((key) => !['gatewayUrl', 'feedUrl', 'eventCode', 'snapshotPublicKeyPem', 'snapshotKeyId'].includes(key))) {
      throw new Error('Participant package configuration contains unsupported fields.');
    }
    packaged = parsed;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const feedUrl = PARTICIPANT_LIVE_GATEWAY_ENABLED
    ? env.DWBOT_PARTICIPANT_GATEWAY_URL || packaged.gatewayUrl || env.DWBOT_PARTICIPANT_FEED_URL || packaged.feedUrl
    : null;
  const eventCode = env.DWBOT_PARTICIPANT_EVENT_CODE || packaged.eventCode || null;
  const snapshotPublicKeyPem = packaged.snapshotPublicKeyPem ?? null;
  const snapshotKeyId = packaged.snapshotKeyId ?? null;
  if (feedUrl !== null && feedUrl !== undefined && (typeof feedUrl !== 'string' || !feedUrl.trim())) throw new Error('Participant feed URL is invalid.');
  if (typeof feedUrl !== 'string' && !(snapshotPublicKeyPem && snapshotKeyId)) throw new Error('This participant package needs an HTTPS feed or a trusted signed-update key from the Tournament Administrator. It does not need a Discord Developer Portal account or bot token.');
  if (typeof eventCode === 'string' && !EVENT_CODE.test(eventCode)) throw new Error('Participant package event code is invalid.');
  if (eventCode !== null && typeof eventCode !== 'string') throw new Error('Participant package event code is invalid.');
  if ((snapshotPublicKeyPem === null) !== (snapshotKeyId === null)) throw new Error('Participant signed-update trust configuration is incomplete.');
  if (snapshotPublicKeyPem !== null) {
    if (typeof snapshotPublicKeyPem !== 'string' || snapshotPublicKeyPem.length > 4096 || typeof snapshotKeyId !== 'string' || !/^[a-f0-9]{24}$/.test(snapshotKeyId)) throw new Error('Participant signed-update trust configuration is invalid.');
    let publicKey;
    try { publicKey = createPublicKey(snapshotPublicKeyPem); } catch { throw new Error('Participant signed-update public key is invalid.'); }
    if (publicKey.asymmetricKeyType !== 'ed25519' || createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24) !== snapshotKeyId) throw new Error('Participant signed-update key ID does not match the public key.');
  }
  return Object.freeze({ feedUrl: typeof feedUrl === 'string' ? feedUrl.trim() : null, eventCode,
    ...(snapshotPublicKeyPem ? { snapshotPublicKeyPem, snapshotKeyId } : {}) });
}
