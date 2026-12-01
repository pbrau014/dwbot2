import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAppealDeadline } from '../src/domain/appeal-window.js';

test('appeal deadline follows the exact host-selected result-posting window', () => {
  const resultPostedAt = '2026-11-15T23:30:00.000Z';
  assert.equal(calculateAppealDeadline({ choiceId: 'no_fixed_window', resultPostedAt }), null);
  assert.equal(calculateAppealDeadline({ choiceId: '24_hours', resultPostedAt }), '2026-11-16T23:30:00.000Z');
  assert.equal(calculateAppealDeadline({ choiceId: '48_hours', resultPostedAt }), '2026-11-17T23:30:00.000Z');
  assert.equal(calculateAppealDeadline({ choiceId: '7_days', resultPostedAt }), '2026-11-22T23:30:00.000Z');
  assert.equal(calculateAppealDeadline({ choiceId: '14_days', resultPostedAt }), '2026-11-29T23:30:00.000Z');
});

test('recommended default appeal deadline is one hour after the recorded last game end', () => {
  assert.equal(calculateAppealDeadline({ choiceId: 'one_hour_after_last_game', lastGameEndedAt: '2026-11-16T02:14:30.000Z' }), '2026-11-16T03:14:30.000Z');
  assert.throws(() => calculateAppealDeadline({ choiceId: 'one_hour_after_last_game' }), /last game end time.*normalized UTC/);
  assert.throws(() => calculateAppealDeadline({ choiceId: 'one_hour_after_last_game', lastGameEndedAt: '2026-02-30T00:00:00.000Z' }), /last game end time.*normalized UTC/);
});

test('appeal deadline refuses unselected, malformed, and unsupported policies', () => {
  assert.throws(() => calculateAppealDeadline({ choiceId: null, resultPostedAt: '2026-11-15T23:30:00.000Z' }), /host-selected/);
  assert.throws(() => calculateAppealDeadline({ choiceId: '24_hours', resultPostedAt: '2026-11-15' }), /normalized UTC/);
  assert.throws(() => calculateAppealDeadline({ choiceId: 'custom', resultPostedAt: '2026-11-15T23:30:00.000Z' }), /host-selected/);
});
