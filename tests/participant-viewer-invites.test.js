import test from 'node:test';
import assert from 'node:assert/strict';
import { createParticipantViewerInviteService } from '../src/application/participant-viewer-invites.js';

function makeService(overrides = {}) {
  const audit = [];
  const calls = [];
  const service = createParticipantViewerInviteService({
    eventsRepository: { getEventDetails: ({ eventId }) => eventId === 'event-1' ? {
      event: { eventId, eventCode: 'PILOT_1', status: 'active' },
      participants: [
        { participantId: 'player-1', displayName: 'Synthetic Player', eventRole: 'participant' },
        { participantId: 'staff-1', displayName: 'Synthetic Staff', eventRole: 'administrator' },
      ],
    } : null },
    publicationRepository: { getFeedTarget: ({ eventId }) => eventId === 'event-1' ? { endpoint: 'https://feed.example/v1', enabled: true } : null },
    createViewerCode: async (input) => { calls.push(input); return { eventCode: input.eventCode, code: 'synthetic-one-use-code-0123456789', expiresAt: 1_800_000_000_000 }; },
    auditRepository: { append: (entry) => audit.push(entry) },
    clock: () => Date.parse('2026-11-09T12:00:00.000Z'),
    ...overrides,
  });
  return { service, audit, calls };
}

test('organizer can issue an event-scoped viewer invite for an active roster participant without a Discord interaction', async () => {
  const { service, audit, calls } = makeService();
  const result = await service.issue({ actor: { identity: 'owner', role: 'administrator' }, eventId: 'event-1', participantId: 'player-1' });
  assert.deepEqual(calls, [{ feedEndpoint: 'https://feed.example/v1', eventCode: 'PILOT_1', participantId: 'player-1', lifetimeMs: 600_000 }]);
  assert.deepEqual(result, { eventCode: 'PILOT_1', participantName: 'Synthetic Player', code: 'synthetic-one-use-code-0123456789', expiresAt: 1_800_000_000_000 });
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, 'participant.viewer_invite.issue');
  assert.equal(JSON.stringify(audit[0]).includes(result.code), false);
});

test('participant cannot issue organizer viewer invites', async () => {
  const { service, calls, audit } = makeService();
  await assert.rejects(service.issue({ actor: { identity: 'player', role: 'participant' }, eventId: 'event-1', participantId: 'player-1' }), /administrator/);
  assert.equal(calls.length, 0);
  assert.equal(audit.length, 0);
});

test('viewer invites reject inactive events, non-roster identities, and disabled feeds', async () => {
  const inactive = makeService({ eventsRepository: { getEventDetails: () => ({ event: { eventId: 'event-1', eventCode: 'PILOT_1', status: 'draft' }, participants: [{ participantId: 'player-1', displayName: 'Player', eventRole: 'participant' }] }) } });
  await assert.rejects(inactive.service.issue({ actor: { identity: 'owner', role: 'administrator' }, eventId: 'event-1', participantId: 'player-1' }), /active event/);
  const nonMember = makeService();
  await assert.rejects(nonMember.service.issue({ actor: { identity: 'owner', role: 'administrator' }, eventId: 'event-1', participantId: 'missing' }), /active event participant/);
  const noFeed = makeService({ publicationRepository: { getFeedTarget: () => ({ endpoint: 'https://feed.example/v1', enabled: false }) } });
  await assert.rejects(noFeed.service.issue({ actor: { identity: 'owner', role: 'administrator' }, eventId: 'event-1', participantId: 'player-1' }), /feed is not enabled/);
});
