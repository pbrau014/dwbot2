import path from 'node:path';
import os from 'node:os';

export const PARTICIPANT_DIAGNOSTICS_LOG_NAME = 'participant-viewer.jsonl';
export const PARTICIPANT_DIAGNOSTICS_MAX_BYTES = 2 * 1024 * 1024;
export const PARTICIPANT_DIAGNOSTICS_FILE_COUNT = 3;
export const PARTICIPANT_DIAGNOSTICS_LOG_FILES = Object.freeze([
  'participant-viewer.log.2', 'participant-viewer.log.1', 'participant-viewer.log',
  'participant-viewer.jsonl.2', 'participant-viewer.jsonl.1', 'participant-viewer.jsonl',
]);
export const PARTICIPANT_DIAGNOSTIC_EVENT_TYPES = Object.freeze([
  'viewer_opened', 'page_error', 'unhandled_rejection', 'offline', 'online', 'tab_resumed',
  'gateway_connect_started', 'gateway_connect_succeeded', 'gateway_connect_failed',
  'snapshot_refresh_started', 'snapshot_refresh_succeeded', 'snapshot_refresh_failed', 'snapshot_cache_write_failed',
  'signed_update_import_started', 'signed_update_import_succeeded', 'signed_update_import_failed', 'evidence_saved_local',
  'evidence_outbox_queued', 'evidence_retry_started', 'evidence_retry_succeeded', 'evidence_retry_failed', 'evidence_cleared',
  'disk_evidence_recovery_failed',
]);
const SAFE_ERROR_NAMES = new Set(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AbortError', 'NetworkError', 'SecurityError', 'QuotaExceededError', 'NotFoundError']);

export function sanitizeParticipantDiagnosticEvents(lines, { limit = 100, now = Date.now() } = {}) {
  if (!Array.isArray(lines) || !Number.isSafeInteger(limit) || limit < 0 || limit > 1000 || !Number.isFinite(now)) return [];
  if (limit === 0) return [];
  const accepted = [];
  const allowedTypes = new Set(PARTICIPANT_DIAGNOSTIC_EVENT_TYPES);
  for (const line of lines.slice(-limit)) {
    let value;
    try { value = typeof line === 'string' ? JSON.parse(line) : line; } catch { continue; }
    if (!value || typeof value !== 'object' || Array.isArray(value) || !allowedTypes.has(value.event)) continue;
    const timestamp = Date.parse(value.timestamp);
    if (!Number.isFinite(timestamp) || timestamp > now + 60_000 || now - timestamp > 7 * 24 * 60 * 60 * 1000) continue;
    const mayHaveErrorName = value.event === 'page_error' || value.event === 'unhandled_rejection';
    if (Object.hasOwn(value, 'errorName') && (!mayHaveErrorName || !SAFE_ERROR_NAMES.has(value.errorName))) continue;
    const record = { timestamp: new Date(timestamp).toISOString(), event: value.event };
    if (mayHaveErrorName && SAFE_ERROR_NAMES.has(value.errorName)) record.errorName = value.errorName;
    accepted.push(Object.freeze(record));
  }
  return accepted;
}

export function resolveParticipantDiagnosticsLogDirectory({ env = process.env, homeDirectory = os.homedir() } = {}) {
  const localAppData = typeof env.LOCALAPPDATA === 'string' && path.isAbsolute(env.LOCALAPPDATA)
    ? env.LOCALAPPDATA
    : path.join(homeDirectory, 'AppData', 'Local');
  return path.join(localAppData, 'dwbot2', 'logs');
}
