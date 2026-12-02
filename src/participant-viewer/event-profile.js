import { createHash, createPublicKey } from 'node:crypto';
import { verifySignedPublicSnapshot, signedSnapshotLimits } from '../feed/signed-public-snapshot.js';

const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const KEY_ID = /^[a-f0-9]{24}$/;
const ALLOWED_KEYS = new Set(['schemaVersion', 'eventCode', 'displayName', 'gatewayUrl', 'feedUrl', 'snapshotPublicKeyPem', 'snapshotKeyId', 'manifestVersion', 'initialSnapshot']);
const MAX_PROFILE_BYTES = 320 * 1024;

function validateFeedUrl(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Participant event profile feed URL is invalid.');
  let url;
  try { url = new URL(value); } catch { throw new Error('Participant event profile feed URL is invalid.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Participant event profile feed URL must be a public HTTPS root without credentials, query, or fragment.');
  return url.toString().replace(/\/$/, '');
}

export function normalizeParticipantEventProfile(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Buffer.byteLength(JSON.stringify(input), 'utf8') > MAX_PROFILE_BYTES ||
      Object.keys(input).some((key) => !ALLOWED_KEYS.has(key)) || input.schemaVersion !== 1 || !EVENT_CODE.test(input.eventCode || '') ||
      !Number.isSafeInteger(input.manifestVersion) || input.manifestVersion < 1) {
    throw new Error('Participant event profile schema or size is invalid.');
  }
  const displayName = input.displayName;
  if (typeof displayName !== 'string' || !displayName.trim() || displayName.length > 80 || /[<>\u0000-\u001f]/.test(displayName)) {
    throw new Error('Participant event profile display name is invalid.');
  }
  const gatewayUrl = input.gatewayUrl == null ? null : validateFeedUrl(input.gatewayUrl);
  const legacyFeedUrl = input.feedUrl == null ? null : validateFeedUrl(input.feedUrl);
  if (gatewayUrl !== null && legacyFeedUrl !== null && gatewayUrl !== legacyFeedUrl) throw new Error('Participant event profile cannot mix a legacy feed URL with the selected gateway URL.');
  const feedUrl = gatewayUrl || legacyFeedUrl;
  const hasKey = typeof input.snapshotPublicKeyPem === 'string' && typeof input.snapshotKeyId === 'string';
  if ((input.snapshotPublicKeyPem == null) !== (input.snapshotKeyId == null)) throw new Error('Participant event profile signing-key settings are incomplete.');
  if (!feedUrl && !hasKey) throw new Error('Participant event profile needs a feed URL or signed-update key.');
  let publicKey = null;
  let snapshotPublicKeyPem = null;
  let snapshotKeyId = null;
  if (hasKey) {
    snapshotPublicKeyPem = input.snapshotPublicKeyPem;
    snapshotKeyId = input.snapshotKeyId;
    if (snapshotPublicKeyPem.length > 4096 || !KEY_ID.test(snapshotKeyId)) throw new Error('Participant event profile signing-key settings are invalid.');
    // createPublicKey also accepts private PEM input; never persist that material in a reader profile.
    if (!/^-----BEGIN PUBLIC KEY-----\r?\n(?:[A-Za-z0-9+/=]+\r?\n)+-----END PUBLIC KEY-----$/.test(snapshotPublicKeyPem.trim())) {
      throw new Error('Participant event profile public key is invalid.');
    }
    try { publicKey = createPublicKey(snapshotPublicKeyPem); } catch { throw new Error('Participant event profile public key is invalid.'); }
    if (publicKey.asymmetricKeyType !== 'ed25519' || createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24) !== snapshotKeyId) {
      throw new Error('Participant event profile key ID does not match its Ed25519 public key.');
    }
  }
  let initialSnapshot = null;
  if (input.initialSnapshot !== undefined) {
    if (!publicKey || Buffer.byteLength(JSON.stringify(input.initialSnapshot), 'utf8') > signedSnapshotLimits().maxEnvelopeBytes) throw new Error('Participant event profile initial snapshot is invalid or oversized.');
    try { verifySignedPublicSnapshot(input.initialSnapshot, { publicKey, expectedEventCode: input.eventCode, expectedKeyId: snapshotKeyId }); }
    catch { throw new Error('Participant event profile initial snapshot is not valid for its event and key.'); }
    initialSnapshot = structuredClone(input.initialSnapshot);
  }
  return Object.freeze({ schemaVersion: 1, eventCode: input.eventCode, displayName: displayName.trim(), feedUrl, ...(gatewayUrl ? { gatewayUrl } : {}),
    ...(snapshotPublicKeyPem ? { snapshotPublicKeyPem, snapshotKeyId } : {}), manifestVersion: input.manifestVersion,
    ...(initialSnapshot ? { initialSnapshot } : {}) });
}

function profileFingerprint(profile) {
  return createHash('sha256').update(JSON.stringify(normalizeParticipantEventProfile(profile))).digest('hex');
}

export function mergeParticipantEventProfiles(existing = [], incoming = []) {
  if (!Array.isArray(existing) || !Array.isArray(incoming) || existing.length + incoming.length > 500) throw new Error('Participant event profile list is invalid or too large.');
  const byCode = new Map();
  for (const raw of [...existing, ...incoming]) {
    const profile = normalizeParticipantEventProfile(raw);
    const prior = byCode.get(profile.eventCode);
    if (prior && profileFingerprint(prior) !== profileFingerprint(profile)) throw new Error('Participant event profile conflict for this event code.');
    byCode.set(profile.eventCode, prior || profile);
  }
  return Object.freeze([...byCode.values()].sort((a, b) => a.eventCode.localeCompare(b.eventCode)));
}

export function participantEventProfileLimits() {
  return Object.freeze({ maxProfileBytes: MAX_PROFILE_BYTES, maxProfiles: 500 });
}
