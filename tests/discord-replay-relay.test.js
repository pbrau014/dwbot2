import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createDiscordReplayRelay } from '../src/feed/discord-replay-relay.js';

const replayBytes = Buffer.from([0x12, 0x32, 0x34, 0x11, 0x99, 0x01]);
const battleLogBytes = Buffer.from('synthetic python.log');
const sha256 = createHash('sha256').update(replayBytes).digest('hex');
const battleLogSha256 = createHash('sha256').update(battleLogBytes).digest('hex');
const webhookUrl = 'https://discord.com/api/webhooks/12345678901234567/secret-token-value-that-is-long-enough';

test('replay relay forwards replay and python.log together to private Discord intake and deduplicates matching retries', async () => {
  const requests = [];
  const relay = createDiscordReplayRelay({
    webhookUrl,
    clock: () => Date.parse('2026-11-08T12:00:00.000Z'),
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      const body = JSON.parse(options.body.get('payload_json'));
      assert.equal(body.allowed_mentions.parse.length, 0);
      assert.equal(body.content, `DWBOT_EVIDENCE_V5|PILOT_1|participant_1|upload-id-1234567890|${sha256}|${battleLogSha256}|python.log|1794200000000|-`);
      const replayFile = options.body.get('files[0]');
      const logFile = options.body.get('files[1]');
      assert.equal(replayFile.name, 'battle.wowsreplay');
      assert.deepEqual(Buffer.from(await replayFile.arrayBuffer()), replayBytes);
      assert.equal(logFile.name, 'python.log');
      assert.deepEqual(Buffer.from(await logFile.arrayBuffer()), battleLogBytes);
      return Response.json({ id: '22345678901234567', channel_id: '32345678901234567', webhook_id: '12345678901234567', attachments: [{ filename: 'battle.wowsreplay' }, { filename: 'python.log' }] });
    },
  });
  const input = { eventCode: 'PILOT_1', participantId: 'participant_1', submissionId: 'upload-id-1234567890',
    replay: { filename: 'battle.wowsreplay', bytes: replayBytes }, battleLog: { filename: 'python.log', bytes: battleLogBytes, sourcePath: 'python.log', sourceLastModified: 1794200000000 } };
  const first = await relay.forwardReplay(input);
  const duplicate = await relay.forwardReplay(input);
  assert.equal(first.status, 'forwarded');
  assert.equal(first.discordMessageId, '22345678901234567');
  assert.equal(first.sha256, sha256);
  assert.equal(first.battleLogSha256, battleLogSha256);
  assert.equal(first.duplicate, false);
  assert.equal(duplicate.duplicate, true);
  await assert.rejects(relay.forwardReplay({ ...input, battleLog: { ...input.battleLog, sourcePath: 'profile/python.log' } }), /different data/);
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /wait=true/);
});

test('replay relay rejects malformed webhook addresses, unsafe files, and invalid battle logs', async () => {
  assert.throws(() => createDiscordReplayRelay({ webhookUrl: 'https://example.com/api/webhooks/1/token' }), /webhook URL is invalid/i);
  const relay = createDiscordReplayRelay({ webhookUrl, fetchImpl: async () => Response.json({ id: '22345678901234567', channel_id: '32345678901234567', webhook_id: '12345678901234567', attachments: [{ filename: 'battle.wowsreplay' }] }) });
  await assert.rejects(relay.forwardReplay({ eventCode: 'PILOT_1', participantId: 'p1', submissionId: 'upload-id-1234567890', replay: { filename: 'bad.txt', bytes: replayBytes }, battleLog: { filename: 'python.log', bytes: battleLogBytes, sourceLastModified: 1 } }), /filename|extension/i);
  await assert.rejects(relay.forwardReplay({ eventCode: 'PILOT_1', participantId: 'p1', submissionId: 'upload-id-1234567890', replay: null, battleLog: null }), /at least one/i);
  await assert.rejects(relay.forwardReplay({ eventCode: 'PILOT_1', participantId: 'p1', submissionId: 'upload-id-1234567890', replay: { filename: 'battle.wowsreplay', bytes: replayBytes }, battleLog: { filename: 'python.log', bytes: battleLogBytes, sourceLastModified: -1 } }), /battle log/i);
});

test('replay relay sends a python.log-only envelope and one private attachment', async () => {
  let sent;
  const relay = createDiscordReplayRelay({ webhookUrl, fetchImpl: async (_url, options) => {
    sent = options.body;
    return Response.json({ id: '22345678901234567', channel_id: '32345678901234567', webhook_id: '12345678901234567', attachments: [{ filename: 'python.log' }] });
  } });
  const result = await relay.forwardReplay({ eventCode: 'PILOT_1', participantId: 'participant_1', submissionId: 'upload-id-1234567890',
    replay: null, battleLog: { filename: 'python.log', bytes: battleLogBytes, sourcePath: 'profile/python.log', sourceLastModified: 9 } });
  const payload = JSON.parse(sent.get('payload_json'));
  assert.equal(payload.content, `DWBOT_EVIDENCE_V5|PILOT_1|participant_1|upload-id-1234567890|-|${battleLogSha256}|profile/python.log|9|-`);
  assert.equal(sent.get('files[0]').name, 'python.log');
  assert.equal(sent.get('files[1]'), null);
  assert.equal(result.sha256, null);
  assert.equal(result.battleLogSha256, battleLogSha256);
});
