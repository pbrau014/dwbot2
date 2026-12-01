const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const MAX_DRAFT_BYTES = 24 * 1024;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function keyFor(eventCode) {
  if (typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode)) return null;
  return `dwbot-participant-draft-v1:${eventCode}`;
}

export function saveParticipantDraft(eventCode, draft, { storage, now = Date.now } = {}) {
  const key = keyFor(eventCode);
  if (!key || typeof draft !== 'object' || !draft) return false;
  try {
    storage ??= globalThis.sessionStorage;
    if (!storage) return false;
    const serialized = JSON.stringify({ savedAt: now(), draft });
    if (new TextEncoder().encode(serialized).byteLength > MAX_DRAFT_BYTES) return false;
    storage.setItem(key, serialized);
    return true;
  } catch { return false; }
}

export function loadParticipantDraft(eventCode, { storage, now = Date.now } = {}) {
  const key = keyFor(eventCode);
  if (!key) return null;
  try {
    storage ??= globalThis.sessionStorage;
    if (!storage) return null;
    const raw = storage.getItem(key);
    if (typeof raw !== 'string' || raw.length > MAX_DRAFT_BYTES) return null;
    const record = JSON.parse(raw);
    if (!Number.isFinite(record?.savedAt) || now() - record.savedAt > MAX_AGE_MS || record.savedAt > now() + 60_000 ||
        !record.draft || typeof record.draft !== 'object' || Array.isArray(record.draft)) return null;
    return record.draft;
  } catch { return null; }
}

export function clearParticipantDraft(eventCode, { storage } = {}) {
  const key = keyFor(eventCode);
  if (!key) return false;
  try { storage ??= globalThis.sessionStorage; if (!storage) return false; storage.removeItem(key); return true; } catch { return false; }
}
