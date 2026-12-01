import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { decodeReplaySubmissionPackage, encodeReplaySubmissionPackage } from '../src/domain/replay-submission-package.js';

const replay = Buffer.from([0x12, 0x32, 0x34, 0x11, 1, 2, 3]);
const pythonLog = Buffer.from('synthetic retMessages log block\n');

test('paired package round-trips replay and python.log as separate, attributable files', () => {
  const encoded = encodeReplaySubmissionPackage({
    replay: { filename: 'battle.wowsreplay', bytes: replay },
    battleLog: { filename: 'python.log', bytes: pythonLog, sourceLastModified: 1794200000000 },
  });
  const decoded = decodeReplaySubmissionPackage({ bytes: encoded });
  assert.deepEqual(decoded.replay.bytes, replay);
  assert.equal(decoded.replay.filename, 'battle.wowsreplay');
  assert.deepEqual(decoded.battleLog.bytes, pythonLog);
  assert.equal(decoded.battleLog.filename, 'python.log');
  assert.equal(decoded.battleLog.sourcePath, 'profile/python.log');
  assert.equal(decoded.battleLog.sourceLastModified, 1794200000000);
  assert.equal(decoded.battleLog.sha256, createHash('sha256').update(pythonLog).digest('hex'));
});

test('evidence package rejects empty, renamed, oversized, path-bearing, malformed, and truncated members', () => {
  assert.throws(() => encodeReplaySubmissionPackage({}), /At least one/);
  assert.throws(() => encodeReplaySubmissionPackage({ replay: { filename: 'battle.wowsreplay', bytes: replay }, battleLog: { filename: 'other.log', bytes: pythonLog, sourceLastModified: 1 } }), /python\.log file is invalid/);
  assert.throws(() => encodeReplaySubmissionPackage({ replay: { filename: '..\\battle.wowsreplay', bytes: replay }, battleLog: { filename: 'python.log', bytes: pythonLog, sourceLastModified: 1 } }), /filename|path/i);
  const valid = encodeReplaySubmissionPackage({ replay: { filename: 'battle.wowsreplay', bytes: replay }, battleLog: { filename: 'python.log', bytes: pythonLog, sourceLastModified: 1 } });
  assert.throws(() => decodeReplaySubmissionPackage({ bytes: valid.subarray(0, valid.length - 1) }), /lengths/);
  assert.throws(() => decodeReplaySubmissionPackage({ bytes: valid, maxBattleLogBytes: 4 }), /metadata/);
  const badMagic = Buffer.from(valid); badMagic[0] = 0;
  assert.throws(() => decodeReplaySubmissionPackage({ bytes: badMagic }), /header/);
});

test('evidence package round-trips replay-only and python.log-only submissions', () => {
  const replayOnly = decodeReplaySubmissionPackage({ bytes: encodeReplaySubmissionPackage({ replay: { filename: 'battle.wowsreplay', bytes: replay } }) });
  assert.deepEqual(replayOnly.replay.bytes, replay);
  assert.equal(replayOnly.battleLog, null);
  const logOnly = decodeReplaySubmissionPackage({ bytes: encodeReplaySubmissionPackage({
    battleLog: { filename: 'python.log', bytes: pythonLog, sourcePath: 'python.log', sourceLastModified: 17 },
  }) });
  assert.equal(logOnly.replay, null);
  assert.deepEqual(logOnly.battleLog.bytes, pythonLog);
  assert.equal(logOnly.battleLog.sourcePath, 'python.log');
  assert.equal(logOnly.battleLog.sourceLastModified, 17);
});

test('paired package preserves whether python.log came from the install root or profile folder', () => {
  for (const sourcePath of ['python.log', 'profile/python.log']) {
    const encoded = encodeReplaySubmissionPackage({
      replay: { filename: 'battle.wowsreplay', bytes: replay },
      battleLog: { filename: 'python.log', bytes: pythonLog, sourcePath, sourceLastModified: 1 },
    });
    assert.equal(decodeReplaySubmissionPackage({ bytes: encoded }).battleLog.sourcePath, sourcePath);
  }
});
