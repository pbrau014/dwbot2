import { sign, verify } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { validatePublicTournamentSnapshot, publicSnapshotLimits } from './public-feed-contract.js';

const TEXT_PREFIX = 'DWBOT1.';
const COMPRESSED_TEXT_PREFIX = 'DWBOT2.';
const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const KEY_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_ENVELOPE_BYTES = publicSnapshotLimits().maxBytes + 4096;
const MAX_COMPACT_CHARS = Math.ceil(MAX_ENVELOPE_BYTES * 4 / 3) + TEXT_PREFIX.length;

function serializeSnapshot(snapshot) {
  validatePublicTournamentSnapshot(snapshot);
  const bytes = Buffer.from(JSON.stringify(snapshot), 'utf8');
  if (bytes.byteLength > publicSnapshotLimits().maxBytes) throw new Error('Signed snapshot exceeds the supported size.');
  return bytes;
}

function parseEnvelope(envelope) {
  const v2 = envelope?.schemaVersion === 2;
  const keys = v2 ? 'keyId,schemaVersion,signature,snapshot,updateSequence' : 'keyId,schemaVersion,signature,snapshot';
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
      Object.keys(envelope).sort().join(',') !== keys ||
      ![1, 2].includes(envelope.schemaVersion) || typeof envelope.keyId !== 'string' || !KEY_ID.test(envelope.keyId) ||
      (v2 && (!Number.isSafeInteger(envelope.updateSequence) || envelope.updateSequence < 1)) ||
      typeof envelope.signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(envelope.signature)) {
    throw new Error('Signed snapshot envelope is invalid.');
  }
  const serializedSnapshot = serializeSnapshot(envelope.snapshot);
  const snapshotBytes = v2 ? Buffer.from(JSON.stringify({ snapshot: JSON.parse(serializedSnapshot.toString('utf8')), updateSequence: envelope.updateSequence }), 'utf8') : serializedSnapshot;
  const envelopeBytes = Buffer.byteLength(JSON.stringify(envelope), 'utf8');
  if (envelopeBytes > MAX_ENVELOPE_BYTES) throw new Error('Signed snapshot envelope exceeds the supported size.');
  return { snapshotBytes, signature: Buffer.from(envelope.signature, 'base64url') };
}

export function createSignedPublicSnapshot(snapshot, { privateKey, keyId, updateSequence } = {}) {
  if (!privateKey || typeof keyId !== 'string' || !KEY_ID.test(keyId)) throw new Error('A signing key and valid key ID are required.');
  const snapshotBytes = serializeSnapshot(snapshot);
  if (updateSequence !== undefined && (!Number.isSafeInteger(updateSequence) || updateSequence < 1)) throw new Error('A positive signed update sequence is required.');
  const normalizedSnapshot = JSON.parse(snapshotBytes.toString('utf8'));
  const signedBytes = updateSequence === undefined ? snapshotBytes : Buffer.from(JSON.stringify({ snapshot: normalizedSnapshot, updateSequence }), 'utf8');
  const signature = sign(null, signedBytes, privateKey).toString('base64url');
  return Object.freeze({ schemaVersion: updateSequence === undefined ? 1 : 2, keyId, signature, snapshot: normalizedSnapshot,
    ...(updateSequence === undefined ? {} : { updateSequence }) });
}

export function verifySignedPublicSnapshot(envelope, { publicKey, expectedEventCode, expectedKeyId } = {}) {
  if (!publicKey) throw new Error('A trusted public signing key is required.');
  const { snapshotBytes, signature } = parseEnvelope(envelope);
  if (expectedKeyId !== undefined && envelope.keyId !== expectedKeyId) throw new Error('Signed snapshot key ID does not match this event package.');
  if (expectedEventCode !== undefined && (!EVENT_CODE.test(expectedEventCode) || envelope.snapshot.event.eventCode !== expectedEventCode)) {
    throw new Error('Signed snapshot event code does not match this viewer.');
  }
  if (!verify(null, snapshotBytes, publicKey, signature)) throw new Error('Signed snapshot signature is invalid.');
  return envelope.snapshot;
}

export function encodeCompactPublicSnapshot(envelope) {
  parseEnvelope(envelope);
  const bytes = Buffer.from(JSON.stringify(envelope), 'utf8');
  const plain = TEXT_PREFIX + bytes.toString('base64url');
  const compressed = COMPRESSED_TEXT_PREFIX + deflateRawSync(bytes, { level: 9 }).toString('base64url');
  const text = compressed.length < plain.length ? compressed : plain;
  if (text.length > MAX_COMPACT_CHARS) throw new Error('Compact signed snapshot exceeds the supported size.');
  return text;
}

export function decodeCompactPublicSnapshot(text) {
  const compressed = typeof text === 'string' && text.startsWith(COMPRESSED_TEXT_PREFIX);
  const prefix = compressed ? COMPRESSED_TEXT_PREFIX : TEXT_PREFIX;
  if (typeof text !== 'string' || text.length <= prefix.length || text.length > MAX_COMPACT_CHARS || !text.startsWith(prefix)) {
    throw new Error('Compact signed snapshot has an invalid format or size.');
  }
  const encoded = text.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('Compact signed snapshot contains invalid encoding.');
  const encodedBytes = Buffer.from(encoded, 'base64url');
  if (encodedBytes.byteLength > MAX_ENVELOPE_BYTES || encodedBytes.toString('base64url') !== encoded) throw new Error('Compact signed snapshot exceeds the supported size or encoding.');
  let bytes;
  try { bytes = compressed ? inflateRawSync(encodedBytes, { maxOutputLength: MAX_ENVELOPE_BYTES }) : encodedBytes; }
  catch { throw new Error('Compact signed snapshot has invalid compressed data or exceeds the supported size.'); }
  let envelope;
  try { envelope = JSON.parse(bytes.toString('utf8')); } catch { throw new Error('Compact signed snapshot is invalid.'); }
  parseEnvelope(envelope);
  return envelope;
}

export function signedSnapshotLimits() {
  return Object.freeze({ maxEnvelopeBytes: MAX_ENVELOPE_BYTES, maxCompactChars: MAX_COMPACT_CHARS });
}
