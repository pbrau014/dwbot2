import { createHash } from 'node:crypto';
import { validateReplayUpload } from '../domain/replay-contract.js';
import { validateImageUpload } from '../domain/image-contract.js';
import { DEFAULT_MAX_BATTLE_LOG_BYTES } from '../domain/replay-submission-package.js';

const DISCORD_API_ORIGIN = 'https://discord.com';
const WEBHOOK_PATH = /^\/api\/webhooks\/(\d{17,24})\/([A-Za-z0-9._-]{20,256})$/;
const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const PARTICIPANT_ID = /^[A-Za-z0-9_-]{1,100}$/;
const SUBMISSION_ID = /^[A-Za-z0-9_-]{16,100}$/;
const MAX_RESPONSE_BYTES = 32 * 1024;

function parseWebhookUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('A Discord intake webhook URL is required.'); }
  const match = WEBHOOK_PATH.exec(url.pathname);
  if (url.protocol !== 'https:' || url.origin !== DISCORD_API_ORIGIN || !match || url.search || url.hash || url.username || url.password) {
    throw new Error('The replay intake webhook URL is invalid.');
  }
  return Object.freeze({ url: url.toString(), webhookId: match[1] });
}

async function readBoundedJson(response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_RESPONSE_BYTES) throw new Error('Discord webhook response exceeded its size limit.');
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new Error('Discord webhook returned an invalid response.'); }
}

export function createDiscordReplayRelay({ webhookUrl, fetchImpl = globalThis.fetch, clock = () => Date.now(), maxReplayBytes = 64 * 1024 * 1024, maxBattleLogBytes = DEFAULT_MAX_BATTLE_LOG_BYTES } = {}) {
  const webhook = parseWebhookUrl(webhookUrl);
  if (typeof fetchImpl !== 'function' || !Number.isSafeInteger(maxReplayBytes) || maxReplayBytes < 5) throw new Error('Replay relay configuration is invalid.');
  const receipts = new Map();
  const screenshotReceipts = new Map();

  async function forwardReplay({ eventCode, participantId, submissionId, replay, battleLog, gameId = null } = {}) {
    if (!EVENT_CODE.test(eventCode || '') || !PARTICIPANT_ID.test(participantId || '') || !SUBMISSION_ID.test(submissionId || '')) throw new Error('Replay relay identity is invalid.');
    if (!replay && !battleLog) throw new Error('At least one allowed evidence file is required.');
    const validReplay = replay ? validateReplayUpload({ bytes: replay.bytes, filename: replay.filename, maxBytes: maxReplayBytes }) : null;
    if (battleLog && (battleLog.filename?.toLowerCase() !== 'python.log' || !Buffer.isBuffer(battleLog.bytes) || battleLog.bytes.length < 1 || battleLog.bytes.length > maxBattleLogBytes || !['python.log', 'profile/python.log'].includes(battleLog.sourcePath ?? 'profile/python.log') || !Number.isSafeInteger(battleLog.sourceLastModified) || battleLog.sourceLastModified < 0)) throw new Error('Participant battle log is invalid.');
    const actualHash = validReplay ? createHash('sha256').update(validReplay.bytes).digest('hex') : null;
    const logHash = battleLog ? createHash('sha256').update(battleLog.bytes).digest('hex') : null;
    if(gameId!==null&&(typeof gameId!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(gameId)))throw new Error('Replay occurrence identity is invalid.');

    const prior = receipts.get(submissionId);
    if (prior) {
      if (prior.participantId !== participantId || prior.eventCode !== eventCode || prior.sha256 !== actualHash || prior.battleLogSha256 !== logHash ||
          prior.battleLogSourcePath !== (battleLog ? (battleLog.sourcePath ?? 'profile/python.log') : null) || prior.battleLogLastModified !== (battleLog?.sourceLastModified ?? null) || prior.gameId!==gameId) throw new Error('Replay submission ID was already used for different data.');
      return Object.freeze({ ...prior.receipt, duplicate: true });
    }

    const payload = {
      content: `DWBOT_EVIDENCE_V5|${eventCode}|${participantId}|${submissionId}|${actualHash || '-'}|${logHash || '-'}|${battleLog ? (battleLog.sourcePath ?? 'profile/python.log') : '-'}|${battleLog ? battleLog.sourceLastModified : 0}|${gameId || '-'}`,
      allowed_mentions: { parse: [], users: [], roles: [], replied_user: false },
    };
    const form = new FormData();
    form.set('payload_json', JSON.stringify(payload));
    let attachmentIndex = 0;
    if (validReplay) form.set(`files[${attachmentIndex++}]`, new Blob([validReplay.bytes], { type: 'application/x-world-of-warships-replay' }), validReplay.filename);
    if (battleLog) form.set(`files[${attachmentIndex++}]`, new Blob([battleLog.bytes], { type: 'text/plain' }), 'python.log');
    const separator = webhook.url.includes('?') ? '&' : '?';
    const response = await fetchImpl(webhook.url + separator + 'wait=true', {
      method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(120_000),
    });
    const body = await readBoundedJson(response);
    if (!response.ok || typeof body.id !== 'string' || !/^\d{17,24}$/.test(body.id) ||
        typeof body.channel_id !== 'string' || !/^\d{17,24}$/.test(body.channel_id) ||
        body.webhook_id !== webhook.webhookId || !Array.isArray(body.attachments) || body.attachments.length !== (Number(Boolean(validReplay)) + Number(Boolean(battleLog))) ||
        (validReplay && !body.attachments.some((item) => item.filename === validReplay.filename)) ||
        (battleLog && !body.attachments.some((item) => item.filename.toLowerCase() === 'python.log'))) {
      throw Object.assign(new Error('Discord rejected the replay upload.'), { status: response.status });
    }
    const receipt = Object.freeze({ submissionId, sha256: actualHash, battleLogSha256: logHash, discordMessageId: body.id, status: 'forwarded', receivedAt: new Date(clock()).toISOString(), duplicate: false });
    receipts.set(submissionId, { eventCode, participantId, sha256: actualHash, battleLogSha256: logHash,
      battleLogSourcePath: battleLog ? (battleLog.sourcePath ?? 'profile/python.log') : null,
      battleLogLastModified: battleLog?.sourceLastModified ?? null, gameId, receipt, expiresAt: clock() + 24 * 60 * 60 * 1000 });
    for (const [key, value] of receipts) if (value.expiresAt <= clock()) receipts.delete(key);
    while (receipts.size > 10000) receipts.delete(receipts.keys().next().value);
    return receipt;
  }

  async function forwardScreenshot({ eventCode, participantId, uploadId, screenshotKind, filename, bytes, declaredMediaType, privacyAcknowledged, gameId = null, relatedSubmissionId } = {}) {
    if (!EVENT_CODE.test(eventCode || '') || !PARTICIPANT_ID.test(participantId || '') || !SUBMISSION_ID.test(uploadId || '') ||
        !['personal_score', 'team_score', 'detailed_report', 'credits_xp'].includes(screenshotKind) || privacyAcknowledged !== true) {
      throw new Error('Screenshot relay metadata is invalid.');
    }
    const image = validateImageUpload({ bytes, filename, declaredMediaType, maxBytes: 20 * 1024 * 1024 });
    const prior = screenshotReceipts.get(uploadId);
    if (prior) {
      if (prior.eventCode !== eventCode || prior.participantId !== participantId || prior.screenshotKind !== screenshotKind || prior.sha256 !== image.sha256 || prior.relatedSubmissionId !== relatedSubmissionId || prior.gameId !== gameId) {
        throw new Error('Screenshot upload ID was already used for different data.');
      }
      return Object.freeze({ ...prior.receipt, duplicate: true });
    }
    if(gameId!==null&&(typeof gameId!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(gameId)))throw new Error('Screenshot occurrence identity is invalid.');
    if(typeof relatedSubmissionId!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(relatedSubmissionId))throw new Error('Screenshot must reference its replay submission.');
    const payload = { content: `DWBOT_SCREENSHOT_V3|${eventCode}|${participantId}|${uploadId}|${screenshotKind}|${gameId||'-'}|${relatedSubmissionId}|${image.sha256}`,
      allowed_mentions: { parse: [], users: [], roles: [], replied_user: false } };
    const form = new FormData();
    form.set('payload_json', JSON.stringify(payload));
    form.set('files[0]', new Blob([image.bytes], { type: image.mediaType }), image.filename);
    const separator = webhook.url.includes('?') ? '&' : '?';
    const response = await fetchImpl(webhook.url + separator + 'wait=true', { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(120_000) });
    const body = await readBoundedJson(response);
    if (!response.ok || typeof body.id !== 'string' || !/^\d{17,24}$/.test(body.id) || body.webhook_id !== webhook.webhookId ||
        !Array.isArray(body.attachments) || body.attachments.length !== 1 || body.attachments[0].filename !== image.filename) {
      throw Object.assign(new Error('Discord rejected the screenshot evidence upload.'), { status: response.status });
    }
    const receipt = Object.freeze({ uploadId, screenshotKind, sha256: image.sha256, discordMessageId: body.id,
      status: 'forwarded', receivedAt: new Date(clock()).toISOString(), duplicate: false });
    screenshotReceipts.set(uploadId, { eventCode, participantId, screenshotKind, sha256: image.sha256, relatedSubmissionId, gameId, receipt, expiresAt: clock() + 24 * 60 * 60 * 1000 });
    for (const [key, value] of screenshotReceipts) if (value.expiresAt <= clock()) screenshotReceipts.delete(key);
    while (screenshotReceipts.size > 10000) screenshotReceipts.delete(screenshotReceipts.keys().next().value);
    return receipt;
  }

  return Object.freeze({ forwardReplay, forwardScreenshot, webhookId: webhook.webhookId });
}
