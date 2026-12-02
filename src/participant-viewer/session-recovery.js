const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const MAX_DRAFT_BYTES = 24 * 1024;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function keyFor(eventCode) {
  if (typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode)) return null;
  return `dwbot-participant-draft-v1:${eventCode}`;
}

function globalStorage(name) {
  try { return globalThis[name] || null; } catch { return null; }
}

function resolveStores({ storage, legacyStorage } = {}) {
  const explicitStorage = storage !== undefined;
  const primary = storage ?? globalStorage('localStorage');
  return {
    primary,
    legacy: legacyStorage ?? (explicitStorage ? null : globalStorage('sessionStorage')),
    primaryAvailable: explicitStorage || Boolean(primary),
  };
}

export function saveParticipantDraft(eventCode, draft, { storage, now = Date.now } = {}) {
  const key = keyFor(eventCode);
  if (!key || typeof draft !== 'object' || !draft) return false;
  try {
    storage ??= globalStorage('localStorage');
    if (!storage) return false;
    const serialized = JSON.stringify({ savedAt: now(), draft });
    if (new TextEncoder().encode(serialized).byteLength > MAX_DRAFT_BYTES) return false;
    storage.setItem(key, serialized);
    return true;
  } catch { return false; }
}

export function loadParticipantDraft(eventCode, { storage, legacyStorage, now = Date.now } = {}) {
  const key = keyFor(eventCode);
  if (!key) return null;
  const stores = resolveStores({ storage, legacyStorage });
  for (const candidate of [stores.primary, stores.legacy]) {
    if (!candidate) continue;
    let raw;
    try { raw = candidate.getItem(key); } catch { continue; }
    if (typeof raw !== 'string' || raw.length > MAX_DRAFT_BYTES) continue;
    let record;
    try { record = JSON.parse(raw); } catch { continue; }
    if (!Number.isFinite(record?.savedAt) || now() - record.savedAt > MAX_AGE_MS || record.savedAt > now() + 60_000 ||
        !record.draft || typeof record.draft !== 'object' || Array.isArray(record.draft)) continue;
    if (candidate === stores.legacy && stores.primary) {
      try { stores.primary.setItem(key, raw); candidate.removeItem(key); } catch { /* Keep the legacy tab copy if migration is blocked. */ }
    }
    return record.draft;
  }
  return null;
}

export function clearParticipantDraft(eventCode, { storage, legacyStorage } = {}) {
  const key = keyFor(eventCode);
  if (!key) return false;
  const stores = resolveStores({ storage, legacyStorage });
  const candidates = [...new Set([stores.primary, stores.legacy].filter(Boolean))];
  if (!candidates.length) return false;
  let failed = !stores.primaryAvailable;
  for (const candidate of candidates) {
    try { candidate.removeItem(key); } catch { failed = true; }
  }
  return !failed;
}

export function clearAllParticipantDrafts({ storage, legacyStorage } = {}) {
  const stores = resolveStores({ storage, legacyStorage });
  const candidates = [...new Set([stores.primary, stores.legacy].filter(Boolean))];
  if (!candidates.length) return false;
  // If persistent storage cannot be inspected, clearing a legacy tab store
  // does not prove that browser-profile drafts were removed.
  let failed = !stores.primaryAvailable;
  for (const candidate of candidates) {
    try {
      const keys = [];
      for (let index = 0; index < candidate.length; index += 1) {
        const key = candidate.key(index);
        if (typeof key === 'string' && key.startsWith('dwbot-participant-draft-v1:')) keys.push(key);
      }
      for (const key of keys) candidate.removeItem(key);
    } catch { failed = true; }
  }
  return !failed;
}
