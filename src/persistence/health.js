import fs from 'node:fs';
import { readRestoreActivity } from './restore-activity.js';

function fileSizeOrZero(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return 0;
  }
}

function availableBytesOrNull(dataDirectory) {
  try {
    const stats = fs.statfsSync(dataDirectory);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

function readWalCheckpointSnapshot(opened) {
  if (opened.connection?.journalMode !== 'wal' || typeof opened.db?.prepare !== 'function') return null;
  try {
    const row = opened.db.prepare('PRAGMA wal_checkpoint(NOOP)').get();
    if (!row || !Number.isSafeInteger(row.busy) ||
        !Number.isSafeInteger(row.log) || !Number.isSafeInteger(row.checkpointed)) {
      return null;
    }
    return Object.freeze({
      mode: 'NOOP',
      busy: row.busy,
      logFrames: row.log,
      checkpointedFrames: row.checkpointed,
    });
  } catch {
    return null;
  }
}

export function getPersistenceHealthSnapshot(opened, { backupScheduler } = {}) {
  if (!opened?.databasePath || !opened?.dataDir) {
    throw new Error('An open DWBOT persistence context is required.');
  }
  return Object.freeze({
    databaseSizeBytes: fileSizeOrZero(opened.databasePath),
    walSizeBytes: fileSizeOrZero(opened.databasePath + '-wal'),
    shmSizeBytes: fileSizeOrZero(opened.databasePath + '-shm'),
    freeBytes: availableBytesOrNull(opened.dataDir),
    journalMode: opened.connection?.journalMode ?? null,
    busyTimeoutMs: opened.connection?.busyTimeoutMs ?? null,
    dataDirectoryPermissions: opened.connection?.dataDirectoryPermissions ?? null,
    walCheckpoint: readWalCheckpointSnapshot(opened),
    writeQueue: opened.writeQueue?.metrics ?? null,
    backup: Object.freeze({ ...(backupScheduler?.getStatus?.() ?? { state: 'not_configured', credentialStatus: 'not_configured', intervalHours: 6, keepMostRecent: 3, retainedBundleCount: 0, lastAttemptAt: null, lastSuccessAt: null, lastFailureAt: null, nextRunAt: null }), lastRestoreAt: readRestoreActivity(opened.dataDir) }),
  });
}
