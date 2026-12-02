import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../src/persistence/database.js';

const migration = await fs.readFile(new URL('../src/persistence/migrations/0074_submission_trace_context.sql', import.meta.url), 'utf8');

test('submission trace migration backfills existing receipts and keeps trace references append-only', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE submissions (submission_id TEXT PRIMARY KEY NOT NULL, received_at TEXT NOT NULL) STRICT");
    db.prepare('INSERT INTO submissions (submission_id, received_at) VALUES (?, ?)')
      .run('older-submission-1', '2026-11-10T12:00:00.000Z');
    db.exec(migration);
    assert.deepEqual({ ...db.prepare('SELECT submission_id, trace_id, created_at FROM submission_trace_context').get() }, {
      submission_id: 'older-submission-1', trace_id: 'trace_older-submission-1', created_at: '2026-11-10T12:00:00.000Z',
    });
    assert.throws(() => db.prepare('UPDATE submission_trace_context SET trace_id = ? WHERE submission_id = ?')
      .run('trace_replaced', 'older-submission-1'), /immutable/);
    assert.throws(() => db.prepare('DELETE FROM submission_trace_context WHERE submission_id = ?')
      .run('older-submission-1'), /append-only/);
  } finally {
    db.close();
  }
});

test('database upgrade backfills existing participant submissions through the migration runner', async () => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-submission-trace-upgrade-'));
  let opened;
  try {
    opened = openDatabase({ dataDir });
    const db = opened.db;
    const at = '2026-11-10T12:00:00.000Z';
    db.prepare("INSERT INTO scoring_rule_sets (rule_set_id,version,source_authority_ref,source_sha256,status) VALUES ('rules','v1','test',?,'draft')").run('a'.repeat(64));
    db.prepare('INSERT INTO participants (participant_id,discord_user_id,display_name,created_at,updated_at) VALUES (?,?,?,?,?)')
      .run('legacy-participant', '12345678901234567', 'Legacy participant', at, at);
    db.prepare("INSERT INTO events (event_id,event_code,name,format,timezone,status,rules_version,scoring_rule_set_id,created_at,updated_at) VALUES ('legacy-event','LEGACY','Legacy','pilot','UTC','active','v1','rules',?,?)").run(at, at);
    db.prepare("INSERT INTO event_participants (event_id,participant_id,event_role,joined_at) VALUES ('legacy-event','legacy-participant','participant',?)").run(at);
    db.prepare("INSERT INTO submissions (submission_id,event_id,participant_id,idempotency_key,status,received_at,event_metadata_json) VALUES ('legacy-submission-1','legacy-event','legacy-participant','legacy-key','received',?,'{}')").run(at);
    db.exec('DROP TABLE submission_trace_context');
    db.prepare('DELETE FROM schema_migrations WHERE migration_id = ?').run('0074');
    opened.close();
    opened = openDatabase({ dataDir });
    const migrated = opened.db.prepare('SELECT trace_id FROM submission_trace_context WHERE submission_id = ?').get('legacy-submission-1');
    assert.equal(migrated.trace_id, 'trace_legacy-submission-1');
    assert.equal(opened.db.prepare('SELECT MAX(migration_id) AS version FROM schema_migrations').get().version, '0074');
  } finally {
    opened?.close();
    await fs.rm(dataDir, { recursive: true, force: true });
  }
});
