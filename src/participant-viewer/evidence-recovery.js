const DB_NAME = 'dwbot-participant-evidence-v1';
const STORE_NAME = 'pendingEvidence';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_REPLAY_BYTES = 64 * 1024 * 1024;
const MAX_LOG_BYTES = 16 * 1024 * 1024;
const EVENT_CODE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;

function validFile(file, kind) {
  if (!file || typeof file.name !== 'string' || typeof file.size !== 'number' || typeof file.slice !== 'function') return false;
  if (kind === 'replay') return file.name.toLowerCase().endsWith('.wowsreplay') && file.size >= 5 && file.size <= MAX_REPLAY_BYTES;
  return file.name.toLowerCase() === 'python.log' && file.size >= 1 && file.size <= MAX_LOG_BYTES;
}

function openDatabase(indexedDBImpl) {
  return new Promise((resolve, reject) => {
    if (!indexedDBImpl) { reject(new Error('browser_storage_unavailable')); return; }
    let request;
    try { request = indexedDBImpl.open(DB_NAME, 1); } catch (error) { reject(error); return; }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: 'eventCode' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('browser_storage_unavailable'));
    request.onblocked = () => reject(new Error('browser_storage_unavailable'));
  });
}

async function withStore(indexedDBImpl, mode, action) {
  const db = await openDatabase(indexedDBImpl);
  try {
    return await new Promise((resolve, reject) => {
      let transaction;
      try {
        transaction = db.transaction(STORE_NAME, mode);
        const request = action(transaction.objectStore(STORE_NAME));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('browser_storage_unavailable'));
        transaction.onabort = () => reject(transaction.error || new Error('browser_storage_unavailable'));
      } catch (error) { reject(error); }
    });
  } finally { db.close(); }
}

export async function savePendingEvidence(eventCode, { replay = null, log = null, logSourcePath = 'profile/python.log', submissionId, gameId = null } = {},
  { indexedDBImpl = globalThis.indexedDB, now = Date.now } = {}) {
  if (typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode) || (!replay && !log) ||
      (replay && !validFile(replay, 'replay')) || (log && !validFile(log, 'log')) ||
      !['profile/python.log', 'python.log'].includes(logSourcePath) || !/^[A-Za-z0-9_-]{16,100}$/.test(submissionId || '') ||
      (gameId !== null && (typeof gameId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(gameId)))) return false;
  try {
    await withStore(indexedDBImpl, 'readwrite', (store) => store.put({ eventCode, savedAt: now(), replay, log, logSourcePath, submissionId, gameId }));
    return true;
  } catch { return false; }
}

export async function loadPendingEvidence(eventCode, { indexedDBImpl = globalThis.indexedDB, now = Date.now } = {}) {
  if (typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode)) return null;
  try {
    const record = await withStore(indexedDBImpl, 'readonly', (store) => store.get(eventCode));
    if (!record || !Number.isFinite(record.savedAt) || record.savedAt > now() + 60_000 || now() - record.savedAt > MAX_AGE_MS ||
        (record.replay && !validFile(record.replay, 'replay')) || (record.log && !validFile(record.log, 'log')) || (!record.replay && !record.log) ||
        !/^[A-Za-z0-9_-]{16,100}$/.test(record.submissionId || '') ||
        (record.gameId !== null && (typeof record.gameId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(record.gameId)))) {
      if (record) await clearPendingEvidence(eventCode, { indexedDBImpl });
      return null;
    }
    return record;
  } catch { return null; }
}

export async function clearPendingEvidence(eventCode, { indexedDBImpl = globalThis.indexedDB } = {}) {
  if (typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode)) return false;
  try { await withStore(indexedDBImpl, 'readwrite', (store) => store.delete(eventCode)); return true; }
  catch { return false; }
}
