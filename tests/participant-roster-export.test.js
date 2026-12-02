import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { createParticipantRosterExportService } from '../src/application/participant-roster-export.js';

const eventDetails = {
  event: { eventId: 'event-1', eventCode: 'PILOT_1', name: 'Example event' },
  participants: [{ participantId: 'private-id', discordUserId: '123456789012345678', displayName: '=HYPERLINK("bad")',
    rosterAssignment: 'Captain', teamAssignment: 'Blue', eventRole: 'captain', joinedAt: '2026-12-01T12:00:00.000Z' }],
};
const actor = { identity: 'synthetic-admin', role: 'administrator' };
const root = path.join(os.tmpdir(), 'dwbot-roster-fixture');
const candidates = [
  { kind: 'Desktop', directory: path.join(root, 'Desktop') },
  { kind: 'Documents', directory: path.join(root, 'Documents') },
  { kind: 'LocalAppData', directory: path.join(root, 'AppData', 'Local', 'DWBOT', 'Exports') },
];

test('participant roster CSV export falls back from protected folders and neutralizes spreadsheet formulas', async () => {
  const attempted = [];
  let saved;
  const service = createParticipantRosterExportService({ getEvent: async () => eventDetails, directoryCandidates: () => candidates,
    clock: () => new Date('2026-12-01T12:34:56.000Z'),
    writeAtomic: async (filePath, bytes, options) => {
      attempted.push(filePath);
      assert.deepEqual(options, { mode: 0o600, replace: false });
      if (attempted.length < 3) throw Object.assign(new Error('blocked'), { code: 'EPERM' });
      saved = { filePath, text: Buffer.from(bytes).toString('utf8') };
    } });
  const result = await service.exportRoster({ eventId: 'event-1', format: 'csv', actor });
  assert.equal(result.destination, 'LocalAppData');
  assert.equal(attempted.length, 3);
  assert.equal(saved.filePath, path.join(candidates[2].directory, result.fileName));
  assert.match(saved.text, /"'=HYPERLINK\(""bad""\)"/);
  assert.doesNotMatch(saved.text, /private-id|123456789012345678/);
});

test('participant roster JSON export contains only display fields and uses no fallback unless needed', async () => {
  let saved;
  const service = createParticipantRosterExportService({ getEvent: async () => eventDetails, directoryCandidates: () => candidates,
    clock: () => new Date('2026-12-01T12:34:56.000Z'),
    writeAtomic: async (filePath, bytes) => { saved = { filePath, body: JSON.parse(Buffer.from(bytes).toString('utf8')) }; } });
  const result = await service.exportRoster({ eventId: 'event-1', format: 'json', actor });
  assert.equal(result.destination, 'Desktop');
  assert.equal(saved.body.event.eventCode, 'PILOT_1');
  assert.equal(saved.body.participants[0].displayName, '=HYPERLINK("bad")');
  assert.equal('participantId' in saved.body.participants[0], false);
  assert.equal('discordUserId' in saved.body.participants[0], false);
});

test('roster export validates role, format, event ID, and export directories before writing', async () => {
  let reads = 0;
  let writes = 0;
  const service = createParticipantRosterExportService({ getEvent: async () => { reads += 1; return eventDetails; },
    directoryCandidates: () => candidates, writeAtomic: async () => { writes += 1; } });
  await assert.rejects(service.exportRoster({ eventId: 'event-1', format: 'csv', actor: { identity: 'player', role: 'participant' } }), /Administrator access/);
  await assert.rejects(service.exportRoster({ eventId: '..\\escape', format: 'csv', actor }), /invalid/);
  await assert.rejects(service.exportRoster({ eventId: 'event-1', format: 'xml', actor }), /invalid/);
  assert.equal(reads, 0);
  assert.equal(writes, 0);
});

test('CSV preserves international names and the UTF-8 BOM; JSON preserves names without a BOM', async () => {
  const names = ['Капитан', '艦長', 'قائد', 'Élodie', '⚓🚢'];
  const details = { ...eventDetails, participants: names.map(displayName => ({ ...eventDetails.participants[0], displayName })) };
  let saved;
  const service = createParticipantRosterExportService({ getEvent: async () => details, directoryCandidates: () => candidates,
    writeAtomic: async (_filePath, bytes) => { saved = Buffer.from(bytes); } });
  await service.exportRoster({ eventId: 'event-1', format: 'csv', actor });
  assert.deepEqual([...saved.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  for (const name of names) assert.ok(saved.toString('utf8').includes('"' + name + '"'));
  await service.exportRoster({ eventId: 'event-1', format: 'json', actor });
  assert.equal(saved[0], 0x7b);
  assert.deepEqual(JSON.parse(saved.toString('utf8')).participants.map(item => item.displayName), names);
});
