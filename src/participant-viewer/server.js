import { PARTICIPANT_LIVE_GATEWAY_ENABLED } from '../config/runtime-feature-state.js';
import http from 'node:http';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validateImageUpload } from '../domain/image-contract.js';
import { decodeReplaySubmissionPackage, encodeReplaySubmissionPackage, DEFAULT_MAX_BATTLE_LOG_BYTES } from '../domain/replay-submission-package.js';
import { encodeScreenshotEvidencePackage, MAX_SCREENSHOT_EVIDENCE_BYTES } from '../domain/screenshot-evidence-package.js';
import { validateParticipantOperationEnvelope } from '../feed/participant-operation-relay.js';
import { publicSnapshotSha256, validatePublicTournamentSnapshot } from '../feed/public-feed-contract.js';
import { verifySignedPublicSnapshot, decodeCompactPublicSnapshot, signedSnapshotLimits } from '../feed/signed-public-snapshot.js';
import { normalizeParticipantEventProfile } from './event-profile.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = new Map([
  ['/viewer', ['viewer.html', 'text/html; charset=utf-8']],
  ['/viewer.js', ['viewer.js', 'text/javascript; charset=utf-8']],
  ['/evidence-policy.js', ['evidence-policy.js', 'text/javascript; charset=utf-8']],
  ['/session-recovery.js', ['session-recovery.js', 'text/javascript; charset=utf-8']],
  ['/evidence-recovery.js', ['evidence-recovery.js', 'text/javascript; charset=utf-8']],
  ['/viewer.css', ['viewer.css', 'text/css; charset=utf-8']],
]);
const SLIDESHOW_CSP = "default-src 'none'; img-src 'self' data: https://wowsp-wows-eu.wgcdn.co https://wows-wowsp-global.gcdn.co https://wows-web-static.wgcdn.co https://shared.fastly.steamstatic.com https://www.4gamer.net; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'";
const PARTICIPANT_RESOURCES = new Map([
  ['/resources/yolo-slideshow', { file: 'There_Is_No_Team_It_Is_A_YOLO_Slideshow_7s_Rules_and_Tactics_Controls_Fixed.html', contentType: 'text/html; charset=utf-8', contentSecurityPolicy: SLIDESHOW_CSP, frameOptions: 'SAMEORIGIN' }],
  ['/resources/yolo-decision-architecture', { file: 'YOLO_Decision_Architecture.html', contentType: 'text/html; charset=utf-8', contentSecurityPolicy: "default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; font-src data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" }],
  ['/resources/yolo-novella.pdf', { file: 'The_YOLO_Novella.pdf', contentType: 'application/pdf', contentDisposition: 'attachment; filename="The_YOLO_Novella.pdf"', contentSecurityPolicy: "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }],
  ['/resources/yolo-scenario-workbook.xlsm', { file: 'YOLO_Scoring_Scenario.xlsm', contentType: 'application/vnd.ms-excel.sheet.macroEnabled.12', contentDisposition: 'attachment; filename="YOLO_Scoring_Scenario.xlsm"', contentSecurityPolicy: "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }],
  ['/resources/participant-materials.zip', { file: 'YOLO_Participant_Reading_Materials.zip', contentType: 'application/zip', contentDisposition: 'attachment; filename="YOLO_Participant_Reading_Materials.zip"', contentSecurityPolicy: "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }],
]);

function secretMatches(candidate, expected) {
  if (typeof candidate !== 'string' || typeof expected !== 'string') return false;
  const left = Buffer.from(candidate); const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
function send(response, status, body, type = 'application/json; charset=utf-8') {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  response.writeHead(status, {
    'cache-control': 'no-store', 'content-type': type, 'content-length': bytes.length,
    'content-security-policy': type.startsWith('text/html') || type.startsWith('text/javascript') || type.startsWith('text/css')
      ? "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
      : "default-src 'none'; frame-ancestors 'none'",
    'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY',
  });
  response.end(bytes);
}
export async function loadParticipantResource(route) {
  const resource = PARTICIPANT_RESOURCES.get(route);
  if (!resource) return null;
  const bytes = await readFile(path.join(directory, 'resources', resource.file));
  if (resource.file.endsWith('.xlsm') || resource.file.endsWith('.pdf') || resource.file.endsWith('.zip') || resource.file.endsWith('.html')) {
    const manifest = JSON.parse(await readFile(path.join(directory, 'resources', 'manifest.json'), 'utf8'));
    const record = resource.file.endsWith('.zip') ? manifest.participantMaterialsArchive : manifest.resources.find((item) => item.file === resource.file);
    if (!record || record.bytes !== bytes.byteLength || record.sha256.toLowerCase() !== createHash('sha256').update(bytes).digest('hex')) {
      throw new Error('Participant resource failed its integrity check.');
    }
  }
  return Object.freeze({
    bytes, contentType: resource.contentType, contentDisposition: resource.contentDisposition || null,
    contentSecurityPolicy: resource.contentSecurityPolicy, frameOptions: resource.frameOptions || 'DENY',
  });
}
function sendParticipantResource(response, resource, method = 'GET') {
  response.writeHead(200, {
    'cache-control': 'no-store', 'content-type': resource.contentType, 'content-length': resource.bytes.length,
    'content-security-policy': resource.contentSecurityPolicy, 'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff', 'x-frame-options': resource.frameOptions,
    ...(resource.contentDisposition ? { 'content-disposition': resource.contentDisposition } : {}),
  });
  response.end(method === 'HEAD' ? undefined : resource.bytes);
}
async function readBody(request, maxBytes = 4096) {
  if (String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') throw Object.assign(new Error(), { statusCode: 415 });
  const chunks = []; let size = 0;
  for await (const chunk of request) { size += chunk.length; if (size > maxBytes) throw Object.assign(new Error(), { statusCode: 413 }); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error(), { statusCode: 400 }); }
}
async function readReplayBody(request, maxBytes) {
  if (String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/vnd.dwbot.replay-package') throw Object.assign(new Error(), { statusCode: 415 });
  const chunks = []; let size = 0;
  for await (const chunk of request) { size += chunk.length; if (size > maxBytes + DEFAULT_MAX_BATTLE_LOG_BYTES + 8192) throw Object.assign(new Error(), { statusCode: 413 }); chunks.push(chunk); }
  return Buffer.concat(chunks, size);
}
async function boundedJson(response, maxBytes = 8192) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > maxBytes) throw new Error('feed_response_too_large');
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new Error('feed_response_invalid'); }
}
function exactKeys(value, keys) { return Boolean(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',')); }
function safeEventCode(value) { return typeof value === 'string' && /^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(value); }
function isReadOnlyWriteRoute(pathname) {
  return pathname === '/api/replay-submissions' || pathname === '/api/screenshot-evidence' ||
    pathname === '/api/participant-operations' || pathname.startsWith('/api/participant-operations/');
}
function feedRoot(value, allowInsecureLocalhost) {
  const url = new URL(value);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(allowInsecureLocalhost && local && url.protocol === 'http:')) throw new Error('Participant feed must use HTTPS.');
  if (url.username || url.password || url.search || url.hash) throw new Error('Participant feed URL is invalid.');
  return url.toString().replace(/\/$/, '');
}

export async function startParticipantViewer({ gatewayUrl = null, eventCode = null, snapshotPublicKeyPem = null, snapshotKeyId = null, initialSignedUpdateEnvelope = null, eventProfileStore = null, port = 0, allowInsecureLocalhost = false, fetchImpl = globalThis.fetch,
  maxReplayBytes = 64 * 1024 * 1024, maxBattleLogBytes = DEFAULT_MAX_BATTLE_LOG_BYTES, maxScreenshotBytes = MAX_SCREENSHOT_EVIDENCE_BYTES } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is unavailable for the participant viewer.');
  if (!Number.isSafeInteger(maxReplayBytes) || maxReplayBytes < 5 || maxReplayBytes > 64 * 1024 * 1024) throw new Error('Participant replay upload limit is invalid.');
  if (!Number.isSafeInteger(maxScreenshotBytes) || maxScreenshotBytes < 1024 || maxScreenshotBytes > MAX_SCREENSHOT_EVIDENCE_BYTES) throw new Error('Participant screenshot upload limit is invalid.');
  const hasSignedUpdateTrust = typeof snapshotPublicKeyPem === 'string' && typeof snapshotKeyId === 'string';
  if ((snapshotPublicKeyPem === null) !== (snapshotKeyId === null)) throw new Error('Participant signed-update trust configuration is incomplete.');
  if (!eventProfileStore && gatewayUrl === null && !hasSignedUpdateTrust) throw new Error('Participant viewer needs an event profile store, owner-configured HTTPS gateway, or a pinned signed-update public key.');
  const root = gatewayUrl === null ? null : feedRoot(gatewayUrl, allowInsecureLocalhost);
  if (hasSignedUpdateTrust) {
    const { createPublicKey, createHash } = await import('node:crypto');
    let key;
    try { key = createPublicKey(snapshotPublicKeyPem); } catch { throw new Error('Participant signed-update public key is invalid.'); }
    if (key.asymmetricKeyType !== 'ed25519' || createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 24) !== snapshotKeyId) throw new Error('Participant signed-update key ID does not match the public key.');
  }
  if (eventCode !== null && !safeEventCode(eventCode)) throw new Error('Participant viewer event code is invalid.');
  let packageSnapshot = null;
  if (initialSignedUpdateEnvelope !== null) {
    if (!hasSignedUpdateTrust || !eventCode) throw new Error('An initial signed update requires a pinned event key and event code.');
    try {
      const snapshot = verifySignedPublicSnapshot(initialSignedUpdateEnvelope, { publicKey: snapshotPublicKeyPem, expectedEventCode: eventCode, expectedKeyId: snapshotKeyId });
      packageSnapshot = Object.freeze({ snapshot, sha256: createHash('sha256').update(JSON.stringify(initialSignedUpdateEnvelope)).digest('hex'),
        lastRefreshedAt: new Date().toISOString(), stale: false, source: 'signed_package_snapshot' });
    } catch { throw new Error('The participant package initial signed update failed its trust or event check.'); }
  }
  const profiles = new Map();
  if (eventProfileStore) {
    if (typeof eventProfileStore.list !== 'function' || typeof eventProfileStore.add !== 'function' || typeof eventProfileStore.remove !== 'function') throw new Error('Participant event profile store is invalid.');
    for (const profile of await eventProfileStore.list()) profiles.set(profile.eventCode, normalizeParticipantEventProfile(profile));
  }
  if (eventCode) {
    const legacyProfile = normalizeParticipantEventProfile({ schemaVersion: 1, eventCode, displayName: eventCode, gatewayUrl,
      ...(hasSignedUpdateTrust ? { snapshotPublicKeyPem, snapshotKeyId } : {}), manifestVersion: 1,
      ...(initialSignedUpdateEnvelope ? { initialSnapshot: initialSignedUpdateEnvelope } : {}) });
    if (!profiles.has(eventCode)) {
      if (eventProfileStore) await eventProfileStore.add(legacyProfile);
      profiles.set(eventCode, legacyProfile);
    }
  }
  const initialSnapshots = new Map();
  for (const [code, profile] of profiles) {
    const configuredRoot = profile.gatewayUrl == null ? null : feedRoot(profile.gatewayUrl, allowInsecureLocalhost);
    const snapshot = profile.initialSnapshot ? verifySignedPublicSnapshot(profile.initialSnapshot, { publicKey: profile.snapshotPublicKeyPem, expectedEventCode: code, expectedKeyId: profile.snapshotKeyId }) : null;
    if (snapshot) initialSnapshots.set(code, Object.freeze({ snapshot, sha256: createHash('sha256').update(JSON.stringify(profile.initialSnapshot)).digest('hex'),
      lastRefreshedAt: new Date().toISOString(), stale: false, source: 'signed_package_snapshot' }));
    if (configuredRoot === null && !profile.snapshotPublicKeyPem && !profile.feedUrl) throw new Error('Participant event profile is missing a gateway and signed-update trust.');
  }
  packageSnapshot = initialSnapshots.get(eventCode) || initialSnapshots.values().next().value || null;
  const configuredEventCode = eventCode;
  const launchToken = randomBytes(32).toString('hex');
  let session = null;
  let activeProfileCode = packageSnapshot?.snapshot?.event?.eventCode || configuredEventCode || null;
  const lastSnapshots = new Map(initialSnapshots);
  let lastSnapshot = packageSnapshot;
  let server;

  function getProfile(code = activeProfileCode) { return code ? profiles.get(code) || null : null; }
  function getRoot(code = activeProfileCode) { const endpoint = getProfile(code)?.gatewayUrl; return endpoint ? feedRoot(endpoint, allowInsecureLocalhost) : null; }
  function safeProfile(profile) { return { eventCode: profile.eventCode, displayName: profile.displayName, gatewayAvailable: Boolean(profile.gatewayUrl), readOnlyGateway: true, feedAvailable: false,
    signedUpdateAvailable: Boolean(profile.snapshotPublicKeyPem), hasInitialSnapshot: Boolean(profile.initialSnapshot) }; }
  function activeProfileIsReadOnlyGateway() { return Boolean(session); }
  async function clearActiveSession({ removeSnapshot = false } = {}) {
    const oldSession = session; const oldCode = oldSession?.eventCode || activeProfileCode;
    session = null;
    if (oldCode) { lastSnapshot = removeSnapshot ? null : lastSnapshots.get(oldCode) || null; }
    if (oldSession) {
      const oldProfile = profiles.get(oldSession.eventCode);
      const oldRoot = oldProfile?.gatewayUrl ? feedRoot(oldProfile.gatewayUrl, allowInsecureLocalhost) : null;
      if (oldRoot) try { await fetchImpl(oldRoot + '/v1/viewer-sessions', { method: 'DELETE', redirect: 'error', headers: { authorization: 'Bearer ' + oldSession.token } }); } catch {}
    }
  }

  async function feedRequest(url, options) {
    const response = await fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(12000) });
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > 300 * 1024) throw new Error('feed_response_too_large');
    let body; try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('feed_response_invalid'); }
    if (!response.ok) throw Object.assign(new Error(body.error || 'feed_request_failed'), { status: response.status });
    return body;
  }
  async function refreshSnapshot() {
    if (!session || session.expiresAt <= Date.now()) { session = null; throw new Error('viewer_session_expired'); }
    try {
      const activeRoot = getRoot(session.eventCode);
      if (!activeRoot) throw new Error('event_feed_unavailable');
      const body = await feedRequest(activeRoot + '/v1/events/' + encodeURIComponent(session.eventCode) + '/snapshot', {
        method: 'GET', headers: { authorization: 'Bearer ' + session.token },
      });
      if (!exactKeys(body, ['snapshot', 'sha256', 'expiresAt', 'sessionExpiresAt']) ||
          !Number.isSafeInteger(body.expiresAt) || !Number.isSafeInteger(body.sessionExpiresAt)) {
        throw Object.assign(new Error('feed_snapshot_invalid'), { code: 'feed_snapshot_invalid' });
      }
      let snapshot;
      try { snapshot = validatePublicTournamentSnapshot(body.snapshot, { expectedEventCode: session.eventCode }); }
      catch { throw Object.assign(new Error('feed_snapshot_invalid'), { code: 'feed_snapshot_invalid' }); }
      if (typeof body.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(body.sha256) || publicSnapshotSha256(snapshot) !== body.sha256) {
        throw Object.assign(new Error('feed_snapshot_integrity_invalid'), { code: 'feed_snapshot_integrity_invalid' });
      }
      const cached = lastSnapshots.get(session.eventCode);
      if (cached && snapshot.sourceVersion < cached.snapshot.sourceVersion) {
        throw Object.assign(new Error('feed_snapshot_rollback'), { code: 'feed_snapshot_rollback' });
      }
      if (cached && snapshot.sourceVersion === cached.snapshot.sourceVersion && body.sha256 !== cached.sha256) {
        throw Object.assign(new Error('feed_snapshot_version_conflict'), { code: 'feed_snapshot_version_conflict' });
      }
      const source = 'owner_local_gateway';
      lastSnapshot = Object.freeze({ snapshot, sha256: body.sha256, lastRefreshedAt: new Date().toISOString(), stale: false, source });
      lastSnapshots.set(session.eventCode, lastSnapshot);
      return lastSnapshot;
    } catch (error) {
      const cached = lastSnapshots.get(session?.eventCode) || lastSnapshot;
      if (cached) return Object.freeze({ ...cached, stale: true, staleReason: error?.code || 'feed_unavailable' });
      throw error;
    }
  }
  async function forwardReplay({ replay, battleLog, submissionId, gameId = null }) {
    if (!session || session.expiresAt <= Date.now()) { session = null; throw new Error('viewer_session_expired'); }
    const packageBytes = encodeReplaySubmissionPackage({ replay, battleLog, gameId });
    const activeRoot = getRoot(session.eventCode); if (!activeRoot) throw new Error('event_feed_unavailable');
    const response = await fetchImpl(activeRoot + '/v1/events/' + encodeURIComponent(session.eventCode) + '/replay-submissions', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45_000),
      headers: { authorization: 'Bearer ' + session.token, 'content-type': 'application/vnd.dwbot.replay-package',
        'x-dwbot-idempotency-key': submissionId, ...(gameId?{'x-dwbot-occurrence-id':gameId}:{}) },
      body: packageBytes,
    });
    const result = await boundedJson(response, 8192);
    if (!response.ok) throw Object.assign(new Error(result.error || 'replay_upload_failed'), { status: response.status });
    const expectedReplayHash = replay ? createHash('sha256').update(replay.bytes).digest('hex') : null;
    const expectedLogHash = battleLog ? createHash('sha256').update(battleLog.bytes).digest('hex') : null;
    if (result.submissionId !== submissionId || result.status !== 'forwarded' || result.sha256 !== expectedReplayHash || result.battleLogSha256 !== expectedLogHash ||
        (!expectedReplayHash && !expectedLogHash) ||
        !/^\d{17,24}$/.test(result.discordMessageId || '')) throw new Error('replay_upload_receipt_invalid');
    return result;
  }
  async function forwardScreenshot({ bytes, filename, declaredMediaType, screenshotKind, privacyAcknowledged, uploadId, gameId = null, relatedSubmissionId }) {
    if (!session || session.expiresAt <= Date.now()) { session = null; throw new Error('viewer_session_expired'); }
    const packageBytes = encodeScreenshotEvidencePackage({ bytes, filename, declaredMediaType, screenshotKind, privacyAcknowledged, maxBytes: maxScreenshotBytes });
    const activeRoot = getRoot(session.eventCode); if (!activeRoot) throw new Error('event_feed_unavailable');
    const response = await fetchImpl(activeRoot + '/v1/events/' + encodeURIComponent(session.eventCode) + '/screenshot-evidence', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45_000),
      headers: { authorization: 'Bearer ' + session.token, 'content-type': 'application/vnd.dwbot.screenshot-package',
        'x-dwbot-screenshot-kind': screenshotKind, 'x-dwbot-idempotency-key': uploadId,
        'x-dwbot-related-submission-id': relatedSubmissionId, ...(gameId?{'x-dwbot-occurrence-id':gameId}:{}) }, body: packageBytes,
    });
    const result = await boundedJson(response, 8192);
    if (!response.ok) throw Object.assign(new Error(result.error || 'screenshot_upload_failed'), { status: response.status });
    if (result.uploadId !== uploadId || result.status !== 'forwarded' || result.sha256 !== createHash('sha256').update(bytes).digest('hex') ||
        !/^\d{17,24}$/.test(result.discordMessageId || '')) throw new Error('screenshot_upload_receipt_invalid');
    return result;
  }
  server = http.createServer(async (request, response) => {
    const address = server.address(); const expectedHost = '127.0.0.1:' + address.port;
    const origin = 'http://' + expectedHost;
    const requestOrigin = request.headers.origin;
    if (String(request.headers.host || '').toLowerCase() !== expectedHost || (requestOrigin && requestOrigin !== origin)) { send(response, 421, { error: 'unexpected_host_or_origin' }); return; }
    const url = new URL(request.url || '/', origin);
    if (!PARTICIPANT_LIVE_GATEWAY_ENABLED && (url.pathname === '/api/exchange' || url.pathname === '/api/logout')) {
      send(response, 409, { error: 'participant_live_route_on_hold_use_discord_and_signed_updates' }); return;
    }
    if (isReadOnlyWriteRoute(url.pathname)) { send(response, 409, { error: 'participant_write_operations_use_discord' }); return; }
    if (url.pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) { response.writeHead(302, { location: '/viewer', 'cache-control': 'no-store' }); response.end(); return; }
    if (url.pathname === '/api/config' && request.method === 'GET') { send(response, 200, { eventCode: activeProfileCode, eventPreconfigured: profiles.size === 1, signedUpdateAvailable: Boolean(getProfile()?.snapshotPublicKeyPem), hasInitialSnapshot: Boolean(lastSnapshots.get(activeProfileCode)), liveGatewayAvailable: PARTICIPANT_LIVE_GATEWAY_ENABLED && Boolean(getRoot()), readOnlyGateway: true, liveFeedAvailable: false, eventLibraryEnabled: true }); return; }
    if (url.pathname === '/api/event-profiles' && request.method === 'GET') {
      send(response, 200, { activeEventCode: activeProfileCode, profiles: [...profiles.values()].map(safeProfile) }); return;
    }
    if (url.pathname === '/api/reader-backup-status' && request.method === 'GET') {
      try { send(response, 200, await eventProfileStore?.backupStatus?.() || { profileCount: profiles.size, lastGoodExists: false, lastGoodProfileCount: 0, lastGoodSavedAt: null }); }
      catch { send(response, 503, { error: 'reader_backup_status_unavailable' }); }
      return;
    }
    if (url.pathname === '/api/reader-save' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        if (typeof eventProfileStore?.saveCurrent !== 'function') throw new Error('reader_save_unavailable');
        const saved = await eventProfileStore.saveCurrent();
        send(response, 200, { saved: true, ...saved, savedAt: new Date().toISOString() });
      } catch { send(response, 409, { error: 'reader_settings_not_saved' }); }
      return;
    }
    if (url.pathname === '/api/reader-restore-last-good' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        if (typeof eventProfileStore?.restoreLastGood !== 'function') throw new Error('reader_restore_unavailable');
        const restored = await eventProfileStore.restoreLastGood();
        const saved = await eventProfileStore.list();
        profiles.clear();
        lastSnapshots.clear();
        for (const profile of saved) {
          const normalized = normalizeParticipantEventProfile(profile);
          profiles.set(normalized.eventCode, normalized);
          if (normalized.initialSnapshot) {
            const snapshot = verifySignedPublicSnapshot(normalized.initialSnapshot, { publicKey: normalized.snapshotPublicKeyPem, expectedEventCode: normalized.eventCode, expectedKeyId: normalized.snapshotKeyId });
            lastSnapshots.set(normalized.eventCode, Object.freeze({ snapshot, sha256: createHash('sha256').update(JSON.stringify(normalized.initialSnapshot)).digest('hex'), lastRefreshedAt: new Date().toISOString(), stale: true, source: 'signed_package_snapshot' }));
          }
        }
        await clearActiveSession();
        if (!profiles.has(activeProfileCode)) activeProfileCode = [...profiles.keys()][0] || null;
        lastSnapshot = activeProfileCode ? lastSnapshots.get(activeProfileCode) || null : null;
        send(response, 200, { restored: true, ...restored, activeEventCode: activeProfileCode, snapshot: lastSnapshot ? { ...lastSnapshot, stale: true, staleReason: 'viewer_not_connected' } : null });
      } catch { send(response, 409, { error: 'reader_last_good_unavailable' }); }
      return;
    }
    if (url.pathname === '/api/event-profiles' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        const body = await readBody(request, 340 * 1024);
        if (!exactKeys(body, ['profile', 'trustConfirmed']) || body.trustConfirmed !== true) throw new Error('profile_import_requires_trust_confirmation');
        const profile = normalizeParticipantEventProfile(body.profile);
        const prior = profiles.get(profile.eventCode);
        if (prior && JSON.stringify(prior) !== JSON.stringify(profile)) throw new Error('event_profile_conflict');
        if (!prior) {
          if (eventProfileStore) await eventProfileStore.add(profile);
          profiles.set(profile.eventCode, profile);
        }
        send(response, 201, { profile: safeProfile(profiles.get(profile.eventCode)) });
      } catch { send(response, 400, { error: 'event_profile_invalid_or_conflicting' }); }
      return;
    }
    if (url.pathname === '/api/select-event' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        const body = await readBody(request);
        if (!exactKeys(body, ['eventCode']) || !safeEventCode(body.eventCode) || !profiles.has(body.eventCode)) throw new Error('event_profile_not_found');
        await clearActiveSession();
        activeProfileCode = body.eventCode;
        lastSnapshot = lastSnapshots.get(activeProfileCode) || null;
        send(response, 200, { activeEventCode: activeProfileCode, profile: safeProfile(getProfile()), snapshot: lastSnapshot ? { ...lastSnapshot, stale: true, staleReason: 'viewer_not_connected' } : null });
      } catch { send(response, 404, { error: 'event_profile_not_found' }); }
      return;
    }
    const profileDeleteMatch = /^\/api\/event-profiles\/([A-Z0-9][A-Z0-9_-]{0,39})$/.exec(url.pathname);
    if (profileDeleteMatch && request.method === 'DELETE') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      const code = profileDeleteMatch[1];
      if (!profiles.has(code)) { send(response, 404, { error: 'event_profile_not_found' }); return; }
      if (session?.eventCode === code) await clearActiveSession({ removeSnapshot: true });
      if (eventProfileStore) await eventProfileStore.remove(code);
      profiles.delete(code); lastSnapshots.delete(code);
      if (activeProfileCode === code) { activeProfileCode = [...profiles.keys()][0] || null; lastSnapshot = activeProfileCode ? lastSnapshots.get(activeProfileCode) || null : null; }
      send(response, 200, { removed: true, activeEventCode: activeProfileCode }); return;
    }
    const asset = ASSETS.get(url.pathname);
    if (asset && (request.method === 'GET' || request.method === 'HEAD')) {
      try { send(response, 200, await readFile(path.join(directory, asset[0])), asset[1]); }
      catch { send(response, 503, { error: 'viewer_asset_unavailable' }); }
      return;
    }
    if (PARTICIPANT_RESOURCES.has(url.pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      try { sendParticipantResource(response, await loadParticipantResource(url.pathname), request.method); }
      catch { send(response, 503, { error: 'participant_resource_unavailable' }); }
      return;
    }
    if (url.pathname === '/api/import-signed-update' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        const body = await readBody(request, signedSnapshotLimits().maxEnvelopeBytes + 64);
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !['envelope', 'compactText'].includes(Object.keys(body)[0])) throw new Error('signed_update_invalid');
        const envelope = typeof body.compactText === 'string' ? decodeCompactPublicSnapshot(body.compactText) : body.envelope;
        const incomingCode = envelope?.snapshot?.event?.eventCode;
        const profile = getProfile(incomingCode);
        if (!profile?.snapshotPublicKeyPem) throw new Error('signed_update_not_configured');
        const snapshot = verifySignedPublicSnapshot(envelope, { publicKey: profile.snapshotPublicKeyPem, expectedEventCode: incomingCode, expectedKeyId: profile.snapshotKeyId });
        const priorEnvelope = profile.initialSnapshot || null;
        const priorSequence = Number.isSafeInteger(priorEnvelope?.updateSequence) ? priorEnvelope.updateSequence : null;
        const incomingSequence = Number.isSafeInteger(envelope?.updateSequence) ? envelope.updateSequence : null;
        const incomingDigest = createHash('sha256').update(JSON.stringify(envelope)).digest('hex');
        const priorDigest = priorEnvelope ? createHash('sha256').update(JSON.stringify(priorEnvelope)).digest('hex') : null;
        if (priorEnvelope && incomingSequence === null && incomingDigest !== priorDigest) throw Object.assign(new Error('signed_update_stale'), { status: 409 });
        if (priorSequence !== null && (incomingSequence === null || incomingSequence < priorSequence)) throw Object.assign(new Error('signed_update_stale'), { status: 409 });
        if (priorSequence !== null && incomingSequence === priorSequence && incomingDigest !== priorDigest) throw Object.assign(new Error('signed_update_sequence_conflict'), { status: 409 });
        if (priorSequence === null && priorEnvelope && incomingSequence !== null) {
          const previousTime = Date.parse(priorEnvelope.snapshot?.dataAsOf || '');
          const incomingTime = Date.parse(snapshot.dataAsOf || '');
          if (!Number.isFinite(previousTime) || !Number.isFinite(incomingTime) ||
              (incomingTime < previousTime && snapshot.sourceVersion <= priorEnvelope.snapshot.sourceVersion)) {
            throw Object.assign(new Error('signed_update_stale'), { status: 409 });
          }
        }
        if (priorEnvelope && incomingDigest === priorDigest) {
          await clearActiveSession();
          activeProfileCode = incomingCode;
          lastSnapshot = lastSnapshots.get(incomingCode) || Object.freeze({ snapshot, sha256: incomingDigest, lastRefreshedAt: new Date().toISOString(), stale: false, source: 'signed_discord_update' });
          lastSnapshots.set(incomingCode, lastSnapshot);
          send(response, 200, { snapshot: lastSnapshot.snapshot, lastRefreshedAt: lastSnapshot.lastRefreshedAt, source: lastSnapshot.source || 'signed_discord_update', reused: true });
          return;
        }
        const updatedProfile = typeof eventProfileStore?.setInitialSnapshot === 'function'
          ? await eventProfileStore.setInitialSnapshot(incomingCode, envelope)
          : normalizeParticipantEventProfile({ ...profile, initialSnapshot: envelope });
        profiles.set(incomingCode, updatedProfile);
        await clearActiveSession();
        activeProfileCode = incomingCode;
        const importedAt = new Date().toISOString();
        lastSnapshot = Object.freeze({ snapshot, sha256: incomingDigest, lastRefreshedAt: importedAt, stale: false, source: 'signed_discord_update' });
        lastSnapshots.set(activeProfileCode, lastSnapshot);
        send(response, 200, { snapshot, lastRefreshedAt: importedAt, source: 'signed_discord_update' });
      } catch (error) { send(response, error?.status === 409 ? 409 : 400, { error: error?.status === 409 ? error.message : 'signed_update_invalid_or_untrusted' }); }
      return;
    }
    if (url.pathname === '/api/exchange' && request.method === 'POST') {
      if (!PARTICIPANT_LIVE_GATEWAY_ENABLED) { send(response, 409, { error: 'live_gateway_on_hold_use_signed_discord_update' }); return; }
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      try {
        const body = await readBody(request);
        if (!exactKeys(body, ['eventCode', 'code']) || !safeEventCode(body.eventCode) || typeof body.code !== 'string' || !/^[A-Za-z0-9_-]{20,64}$/.test(body.code)) { send(response, 400, { error: 'invalid_viewer_code' }); return; }
        let profile = getProfile(body.eventCode);
        // A standalone package without a preselected event binds its configured gateway
        // to the first accepted event for this process.
        if (!profile && profiles.size === 0 && root) {
          profile = eventProfileStore
            ? normalizeParticipantEventProfile({ schemaVersion: 1, eventCode: body.eventCode, displayName: body.eventCode, gatewayUrl: root, manifestVersion: 1 })
            : Object.freeze({ schemaVersion: 1, eventCode: body.eventCode, displayName: body.eventCode, gatewayUrl: root, manifestVersion: 1 });
          if (eventProfileStore) await eventProfileStore.add(profile);
          profiles.set(body.eventCode, profile);
        }
        if (!profile && configuredEventCode && body.eventCode !== configuredEventCode) { send(response, 409, { error: 'event_code_mismatch' }); return; }
        if (!profile?.gatewayUrl) { send(response, 404, { error: 'event_gateway_not_configured' }); return; }
        const selectedRoot = getRoot(body.eventCode);
        const exchanged = await feedRequest(selectedRoot + '/v1/viewer-sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        if (exchanged.eventCode !== body.eventCode || typeof exchanged.token !== 'string' || exchanged.token.length < 32 || !Number.isSafeInteger(exchanged.expiresAt)) { send(response, 502, { error: 'feed_session_invalid' }); return; }
        await clearActiveSession();
        activeProfileCode = body.eventCode;
        session = { eventCode: exchanged.eventCode, token: exchanged.token, expiresAt: exchanged.expiresAt };
        lastSnapshot = null;
        let initial = null;
        try { initial = await refreshSnapshot(); } catch {}
        send(response, 201, { eventCode: session.eventCode, expiresAt: session.expiresAt, snapshot: initial?.snapshot || null, sha256: initial?.sha256 || null,
          lastRefreshedAt: initial?.lastRefreshedAt || null, stale: Boolean(initial?.stale), source: initial?.source || null, staleReason: initial?.staleReason || null });
      } catch (error) { send(response, error.status || error.statusCode || 502, { error: error.status === 403 ? 'viewer_code_invalid_or_expired' : 'feed_unavailable' }); }
      return;
    }
    if (url.pathname === '/api/snapshot' && request.method === 'GET') {
      lastSnapshot = lastSnapshots.get(activeProfileCode) || null;
      if (!session && lastSnapshot) { send(response, 200, { ...lastSnapshot, stale: true, staleReason: 'viewer_not_connected' }); return; }
      if (!session) { send(response, 401, { error: 'viewer_sign_in_required' }); return; }
      try { send(response, 200, await refreshSnapshot()); }
      catch (error) {
        const expired = !session || session.expiresAt <= Date.now() || error?.message === 'viewer_session_expired' || [401, 403].includes(error?.status);
        send(response, expired ? 401 : 502, { error: expired ? 'viewer_session_expired' : 'feed_snapshot_unavailable' });
      }
      return;
    }
    if (url.pathname === '/api/participant-operations/capabilities' && request.method === 'GET') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 200, { operations: [], readOnlyGateway: true }); return; }
      try {
        const body = await feedRequest(getRoot(session.eventCode) + '/v1/events/' + encodeURIComponent(session.eventCode) + '/participant-operations/capabilities', {
          method: 'GET', headers: { authorization: 'Bearer ' + session.token },
        });
        if (!Array.isArray(body.operations) || body.operations.length > 10 || body.operations.some((item) => !['send-tournament-chat', 'submit-support-request', 'correct-own-submission-field', 'submit-manual-reward-values', 'get-my-submission-status'].includes(item)) || new Set(body.operations).size !== body.operations.length) { send(response, 502, { error: 'participant_operation_manifest_invalid' }); return; }
        send(response, 200, { operations: body.operations });
      } catch { send(response, 200, { operations: [] }); }
      return;
    }
    if (url.pathname === '/api/participant-operations' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 409, { error: 'read_only_gateway' }); return; }
      try {
        const envelope = validateParticipantOperationEnvelope(await readBody(request, 8192));
        const body = await feedRequest(getRoot(session.eventCode) + '/v1/events/' + encodeURIComponent(session.eventCode) + '/participant-operations', {
          method: 'POST', headers: { authorization: 'Bearer ' + session.token, 'content-type': 'application/json' }, body: JSON.stringify(envelope),
        });
        if (typeof body.requestId !== 'string' || !/^act_[A-Fa-f0-9]{32}$/.test(body.requestId) ||
            !['waiting_for_owner', 'processing', 'completed', 'declined', 'cancelled'].includes(body.status) || !Number.isSafeInteger(body.expiresAt)) {
          send(response, 502, { error: 'participant_operation_receipt_invalid' }); return;
        }
        send(response, 202, { requestId: body.requestId, status: body.status, expiresAt: body.expiresAt });
      } catch (error) {
        const status = error.status || error.statusCode || 400;
        const code = status === 401 || status === 403 ? 'participant_action_not_authorized' : status === 429 ? 'participant_operation_rate_limited' :
          status === 503 ? 'participant_operations_unavailable' : status === 409 ? 'participant_operation_conflict' : 'participant_operation_failed';
        send(response, status, { error: code });
      }
      return;
    }
    const participantOperationStatusMatch = /^\/api\/participant-operations\/(act_[A-Fa-f0-9]{32})$/.exec(url.pathname);
    if (participantOperationStatusMatch && request.method === 'GET') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 409, { error: 'read_only_gateway' }); return; }
      try {
        const body = await feedRequest(getRoot(session.eventCode) + '/v1/events/' + encodeURIComponent(session.eventCode) + '/participant-operations/' + encodeURIComponent(participantOperationStatusMatch[1]), {
          method: 'GET', headers: { authorization: 'Bearer ' + session.token },
        });
        if (body.requestId !== participantOperationStatusMatch[1] || !['waiting_for_owner', 'processing', 'completed', 'declined', 'cancelled'].includes(body.status) || !Number.isSafeInteger(body.expiresAt) ||
            (body.result !== null && (typeof body.result !== 'object' || Array.isArray(body.result)))) { send(response, 502, { error: 'participant_operation_receipt_invalid' }); return; }
        send(response, 200, { requestId: body.requestId, status: body.status, result: body.result, expiresAt: body.expiresAt });
      } catch (error) {
        const status = error.status || 502;
        send(response, status === 404 ? 404 : status === 403 ? 403 : 503, { error: status === 404 ? 'participant_operation_not_found' : 'participant_operation_status_unavailable' });
      }
      return;
    }
    const participantOperationCancelMatch = /^\/api\/participant-operations\/(act_[A-Fa-f0-9]{32})\/cancel$/.exec(url.pathname);
    if (participantOperationCancelMatch && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 409, { error: 'read_only_gateway' }); return; }
      try {
        const result = await feedRequest(getRoot(session.eventCode) + '/v1/events/' + encodeURIComponent(session.eventCode) + '/participant-operations/' + encodeURIComponent(participantOperationCancelMatch[1]) + '/cancel', {
          method: 'POST', headers: { authorization: 'Bearer ' + session.token },
        });
        if (typeof result.cancelled !== 'boolean' || !['cancelled', 'processing', 'completed', 'declined', 'not_found'].includes(result.status)) { send(response, 502, { error: 'participant_operation_cancel_invalid' }); return; }
        send(response, 200, result);
      } catch (error) {
        const status = error.status || 502;
        send(response, status === 404 ? 404 : status === 403 ? 403 : 503, { error: status === 404 ? 'participant_operation_not_found' : 'participant_operation_cancel_unavailable' });
      }
      return;
    }
    if (url.pathname === '/api/replay-submissions' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 409, { error: 'read_only_gateway' }); return; }
      try {
        const bytes = await readReplayBody(request, maxReplayBytes);
        const { replay, battleLog, gameId } = decodeReplaySubmissionPackage({ bytes, maxReplayBytes, maxBattleLogBytes });
        const requestedId = String(request.headers['x-dwbot-idempotency-key'] || '');
        const submissionId = /^[A-Za-z0-9_-]{16,100}$/.test(requestedId) ? requestedId : randomUUID();
        const requestedGameId=String(request.headers['x-dwbot-occurrence-id']||'')||null;
        if(gameId!==requestedGameId)throw Object.assign(new Error('occurrence_mismatch'),{statusCode:400});
        const receipt = await forwardReplay({ replay, battleLog, submissionId, gameId });
        send(response, 202, receipt);
      } catch (error) {
        const status = error.status || error.statusCode || (error.message === 'viewer_session_expired' ? 401 : 400);
        const code = status === 413 ? 'request_too_large' : status === 415 ? 'unsupported_media_type' :
          status === 429 ? 'replay_upload_rate_limited' : status === 503 ? 'replay_upload_unavailable' :
            status === 401 ? 'viewer_session_expired' : 'replay_upload_failed';
        send(response, status, { error: code });
      }
      return;
    }
    if (url.pathname === '/api/screenshot-evidence' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      if (!session || session.expiresAt <= Date.now()) { session = null; send(response, 401, { error: 'viewer_session_expired' }); return; }
      if (activeProfileIsReadOnlyGateway()) { send(response, 409, { error: 'read_only_gateway' }); return; }
      try {
        const kind = String(request.headers['x-dwbot-screenshot-kind'] || '');
        const gameId=String(request.headers['x-dwbot-occurrence-id']||'')||null;
        const relatedSubmissionId=String(request.headers['x-dwbot-related-submission-id']||'');
        const uploadId = String(request.headers['x-dwbot-idempotency-key'] || '');
        if (!/^[A-Za-z0-9_-]{16,100}$/.test(uploadId)) throw Object.assign(new Error(), { statusCode: 400 });
        if (String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/octet-stream') throw Object.assign(new Error(), { statusCode: 415 });
        const chunks = []; let total = 0;
        for await (const chunk of request) { total += chunk.length; if (total > maxScreenshotBytes) throw Object.assign(new Error(), { statusCode: 413 }); chunks.push(chunk); }
        const bytes = Buffer.concat(chunks, total);
        let filename = '';
        try { filename = decodeURIComponent(String(request.headers['x-dwbot-filename'] || '')); } catch { throw Object.assign(new Error(), { statusCode: 400 }); }
        const mediaType = String(request.headers['x-dwbot-media-type'] || '').toLowerCase();
        const privacyAcknowledged = request.headers['x-dwbot-private-evidence-ack'] === 'true';
        const image = validateImageUpload({ bytes, filename, declaredMediaType: mediaType, maxBytes: maxScreenshotBytes });
        const receipt = await forwardScreenshot({ bytes: image.bytes, filename: image.filename, declaredMediaType: mediaType,
          screenshotKind: kind, privacyAcknowledged, uploadId, gameId, relatedSubmissionId });
        send(response, 202, { ...receipt, filename: image.filename, byteLength: image.byteLength, screenshotKind: kind });
      } catch (error) {
        const status = error.status || error.statusCode || 400;
        const code = status === 413 ? 'request_too_large' : status === 415 ? 'unsupported_media_type' : status === 401 ? 'viewer_session_expired' :
          status === 403 ? 'screenshot_not_allowed' : status === 429 ? 'screenshot_upload_rate_limited' : 'screenshot_upload_failed';
        send(response, status, { error: code });
      }
      return;
    }
    if (url.pathname === '/api/logout' && request.method === 'POST') {
      if (!secretMatches(request.headers['x-dwbot-viewer-launch-token'], launchToken)) { send(response, 403, { error: 'invalid_launch_session' }); return; }
      await clearActiveSession({ removeSnapshot: true });
      send(response, 200, { signedOut: true }); return;
    }
    send(response, 404, { error: 'not_found' });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => { server.removeListener('error', reject); resolve(); }); });
  const address = server.address(); const origin = `http://127.0.0.1:${address.port}`;
  return Object.freeze({ address, origin, url: origin + '/viewer', launchUrl: origin + '/viewer#launch=' + launchToken,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())) });
}
