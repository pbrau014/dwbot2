import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from '../src/persistence/database.js';

const now = '2026-11-12T15:00:00.000Z';

async function withDatabase(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-manual-metrics-'));
  const opened = openDatabase({ dataDir: path.join(root, 'data') });
  try {
    const db = opened.db;
    db.prepare("INSERT INTO scoring_rule_sets(rule_set_id,version,source_authority_ref,source_sha256,status) VALUES('rules','v1','synthetic',?,'active')").run('a'.repeat(64));
    db.prepare("INSERT INTO events(event_id,event_code,name,format,timezone,status,rules_version,scoring_rule_set_id,created_at,updated_at) VALUES('event','SYN','Synthetic','pilot','UTC','active','rules-v1','rules',?,?)").run(now, now);
    db.prepare("INSERT INTO participants(participant_id,discord_user_id,display_name,created_at,updated_at) VALUES('pilot','12345678901234567','Pilot',?,?),('admin','12345678901234568','Admin',?,?)").run(now, now, now, now);
    db.prepare("INSERT INTO event_participants(event_id,participant_id,event_role,joined_at) VALUES('event','pilot','participant',?),('event','admin','administrator',?)").run(now, now);
    db.prepare("INSERT INTO submissions(submission_id,event_id,participant_id,idempotency_key,status,received_at) VALUES('sub1','event','pilot','submission-key','completed',?)").run(now);
    await run(opened);
  } finally {
    opened.close();
    await fs.rm(root, { recursive: true, force: true });
  }
}

test('participant can persist allowed detailed-report metrics as typed supplemental claims', async () => {
  await withDatabase(async (opened) => {
    const claims = opened.repositories.participantManualMetricClaims;
    assert.ok(claims, 'manual metric repository is registered');
    const input = { eventId: 'event', participantId: 'pilot', submissionId: 'sub1',
      values: { damage_received: 40550, capture_points: { earned: 0, total: 122 }, points_deduction: -800 },
      reason: 'Entered from this battle’s Detailed Report screen.', actorIdentity: '12345678901234567',
      requiredMetrics: ['damage_received'], allowedMetrics: ['damage_received', 'capture_points', 'points_deduction'],
      requestId: 'act_0123456789abcdef0123456789abcdef', idempotencyKey: 'synthetic-manual-metrics-01',
      requestHash: 'b'.repeat(64), enteredAt: now, screenshotRequired: true };
    const saved = claims.recordClaims(input);
    assert.equal(saved.recorded, true);
    assert.equal(saved.duplicate, false);
    const rows = claims.listForSubmission({ eventId: 'event', participantId: 'pilot', submissionId: 'sub1' });
    assert.deepEqual(rows.map((row) => [row.metricCode, row.value, row.unit, row.evidenceState]), [
      ['capture_points', { earned: 0, total: 122 }, 'points_pair', 'pending_required_screenshot'],
      ['damage_received', 40550, 'damage', 'pending_required_screenshot'],
      ['points_deduction', -800, 'points', 'pending_required_screenshot'],
    ]);
    assert.equal(rows.every((row) => row.reviewState === 'pending_review'), true);
    assert.equal(claims.recordClaims(input).duplicate, true);
    assert.throws(() => claims.recordClaims({ ...input, values: { ...input.values, damage_received: 1 } }), { code: 'idempotency_conflict' });
  });
});

test('manual metric claims reject values outside the host allowlist and malformed pairs', async () => {
  await withDatabase(async (opened) => {
    const claims = opened.repositories.participantManualMetricClaims;
    assert.ok(claims, 'manual metric repository is registered');
    const base = { eventId: 'event', participantId: 'pilot', submissionId: 'sub1', reason: 'Synthetic entry.',
      actorIdentity: '12345678901234567', requiredMetrics: [], allowedMetrics: ['capture_points'],
      requestId: 'act_0123456789abcdef0123456789abcdef', idempotencyKey: 'synthetic-manual-metrics-02',
      requestHash: 'c'.repeat(64), enteredAt: now };
    assert.throws(() => claims.recordClaims({ ...base, values: { spotting_damage: 12 } }));
    assert.throws(() => claims.recordClaims({ ...base, values: { capture_points: { earned: 9, total: 8 } } }));
    assert.equal(opened.db.prepare('SELECT COUNT(*) AS count FROM participant_manual_metric_claims').get().count, 0);
  });
});
