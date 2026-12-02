import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, rename, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mergeParticipantEventProfiles, normalizeParticipantEventProfile, participantEventProfileLimits } from './event-profile.js';

const STORE_FILE = 'event-profiles.json';
const LAST_GOOD_FILE = 'event-profiles.last-good.json';
const STORE_SCHEMA_VERSION = 1;
const MAX_STORE_BYTES = 8 * 1024 * 1024;

export function resolveParticipantEventProfileDataDirectory({ env = process.env, homeDirectory = os.homedir() } = {}) {
  if (typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA.trim()) return path.join(env.LOCALAPPDATA, 'DWBOT', 'ParticipantViewer');
  if (typeof env.XDG_DATA_HOME === 'string' && env.XDG_DATA_HOME.trim()) return path.join(env.XDG_DATA_HOME, 'dwbot', 'participant-viewer');
  if (typeof homeDirectory !== 'string' || !homeDirectory.trim()) throw new Error('Participant event profile data directory is unavailable.');
  return path.join(homeDirectory, '.dwbot', 'participant-viewer');
}

export function createParticipantEventProfileStore({ dataDirectory } = {}) {
  if (typeof dataDirectory !== 'string' || !dataDirectory.trim()) throw new Error('Participant event profile data directory is required.');
  const directory = path.resolve(dataDirectory);
  const filePath = path.join(directory, STORE_FILE);
  const lastGoodPath = path.join(directory, LAST_GOOD_FILE);
  let writes = Promise.resolve();

  async function readProfiles(targetPath) {
    let handle;
    try { handle = await open(targetPath, 'r'); }
    catch (error) { if (error?.code === 'ENOENT') return []; throw error; }
    let raw;
    try {
      const info = await handle.stat();
      if (!info.isFile()) throw new Error('Participant event profile library is not a regular file.');
      if (info.size > MAX_STORE_BYTES) throw new Error('Participant event profile library exceeds its supported size.');
      const bytes = Buffer.alloc(info.size + 1);
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
        if (!bytesRead) break;
        offset += bytesRead;
      }
      if (offset > info.size) throw new Error('Participant event profile library changed while being read.');
      raw = bytes.subarray(0, offset);
    } finally { await handle.close(); }
    let document;
    try { document = JSON.parse(raw.toString('utf8')); } catch { throw new Error('Participant event profile library is malformed.'); }
    if (!document || typeof document !== 'object' || Array.isArray(document) || Object.keys(document).sort().join(',') !== 'profiles,schemaVersion' ||
        document.schemaVersion !== STORE_SCHEMA_VERSION || !Array.isArray(document.profiles) || document.profiles.length > participantEventProfileLimits().maxProfiles) {
      throw new Error('Participant event profile library schema is invalid.');
    }
    return [...mergeParticipantEventProfiles([], document.profiles)];
  }

  async function loadProfiles() { return readProfiles(filePath); }

  async function writeDocument(targetPath, profiles) {
    const normalized = mergeParticipantEventProfiles([], profiles);
    const bytes = Buffer.from(JSON.stringify({ schemaVersion: STORE_SCHEMA_VERSION, profiles: normalized }), 'utf8');
    if (bytes.byteLength > MAX_STORE_BYTES) throw new Error('Participant event profile library exceeds its supported size.');
    await mkdir(directory, { recursive: true });
    const temporaryPath = path.join(directory, '.event-profiles-' + randomUUID() + '.tmp');
    let handle;
    try {
      handle = await open(temporaryPath, 'wx', 0o600);
      await handle.writeFile(bytes);
      await handle.sync();
      await handle.close();
      handle = null;
      await rename(temporaryPath, targetPath);
    } catch (error) {
      if (handle) await handle.close().catch(() => {});
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
    return normalized;
  }

  async function saveLastGood(profiles) {
    return writeDocument(lastGoodPath, profiles);
  }

  async function saveProfiles(profiles) {
    const normalized = mergeParticipantEventProfiles([], profiles);
    const saved = await writeDocument(filePath, normalized);
    if (normalized.length) await saveLastGood(normalized);
    return saved;
  }

  function enqueueWrite(operation) {
    const next = writes.then(operation);
    writes = next.catch(() => {});
    return next;
  }

  return Object.freeze({
    async list() { await writes; return Object.freeze(await loadProfiles()); },
    async backupStatus() {
      await writes;
      const current = await loadProfiles();
      let lastGood = [];
      let lastGoodExists = false;
      let lastGoodSavedAt = null;
      try { lastGood = await readProfiles(lastGoodPath); lastGoodExists = lastGood.length > 0; }
      catch { lastGood = []; }
      if (lastGoodExists) { const info = await stat(lastGoodPath).catch(() => null); if (info?.isFile()) lastGoodSavedAt = info.mtime.toISOString(); }
      return Object.freeze({ profileCount: current.length, lastGoodExists, lastGoodProfileCount: lastGood.length, lastGoodSavedAt });
    },
    saveCurrent() { return enqueueWrite(async () => { const current = await loadProfiles(); if (!current.length) throw new Error('No saved participant settings are available yet.'); await saveLastGood(current); return Object.freeze({ saved: true, profileCount: current.length }); }); },
    restoreLastGood() { return enqueueWrite(async () => { const lastGood = await readProfiles(lastGoodPath); if (!lastGood.length) throw new Error('No valid last-good participant settings are available.'); await saveProfiles(lastGood); return Object.freeze({ restored: true, profileCount: lastGood.length }); }); },
    add(profile) { const normalized = normalizeParticipantEventProfile(profile); return enqueueWrite(async () => saveProfiles(mergeParticipantEventProfiles(await loadProfiles(), [normalized]))); },
    setInitialSnapshot(eventCode, envelope) {
      if (typeof eventCode !== 'string' || !/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(eventCode)) throw new Error('Participant event code is invalid.');
      return enqueueWrite(async () => {
        const profiles = await loadProfiles();
        const current = profiles.find(profile => profile.eventCode === eventCode);
        if (!current || !current.snapshotPublicKeyPem) throw new Error('A trusted participant event profile is required to save a signed update.');
        const updated = normalizeParticipantEventProfile({ ...current, initialSnapshot: envelope });
        // Recheck inside the serialized write, not only in the HTTP request handler.
        const prior = current.initialSnapshot;
        const incoming = updated.initialSnapshot;
        if (prior) {
          const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
          const priorSequence = prior.updateSequence ?? null;
          const incomingSequence = incoming.updateSequence ?? null;
          if (digest(prior) === digest(incoming)) return current;
          const conflict = (message) => Object.assign(new Error(message), { status: 409 });
          if (incomingSequence === null || (priorSequence !== null && incomingSequence < priorSequence)) throw conflict('signed_update_stale');
          if (priorSequence !== null && incomingSequence === priorSequence) throw conflict('signed_update_sequence_conflict');
          if (priorSequence === null && Date.parse(incoming.snapshot.dataAsOf) < Date.parse(prior.snapshot.dataAsOf) &&
              incoming.snapshot.sourceVersion <= prior.snapshot.sourceVersion) throw conflict('signed_update_stale');
        }
        await saveProfiles([...profiles.filter(profile => profile.eventCode !== eventCode), updated]);
        return updated;
      });
    },
    remove(eventCode) {
      if (typeof eventCode !== 'string' || !/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(eventCode)) throw new Error('Participant event code is invalid.');
      return enqueueWrite(async () => { const profiles = await loadProfiles(); const found = profiles.some((item) => item.eventCode === eventCode);
        if (found) await saveProfiles(profiles.filter((item) => item.eventCode !== eventCode)); return found; });
    },
  });
}
