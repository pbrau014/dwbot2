import test from 'node:test';
import assert from 'node:assert/strict';
import { openSavedTournament, savedTournamentOpenMessage } from '../src/ui/saved-tournament-navigation.js';

const eventId = 'synthetic-event-older';

test('does not switch the Admin view when saved event loading fails', async () => {
  let committed = false;
  await assert.rejects(openSavedTournament({
    eventId,
    loadEvents: async () => { throw new Error('request_timed_out'); },
    commit: () => { committed = true; },
  }), /request_timed_out/);
  assert.equal(committed, false);
  assert.match(savedTournamentOpenMessage(new Error('request_timed_out')), /saved setup was not changed/i);
});

test('does not switch the Admin view when a stale saved tournament is no longer accessible', async () => {
  let committed = false;
  await assert.rejects(openSavedTournament({
    eventId,
    loadEvents: async () => [{ eventId: 'another-event' }],
    commit: () => { committed = true; },
  }), /saved_tournament_unavailable/);
  assert.equal(committed, false);
  assert.match(savedTournamentOpenMessage(new Error('saved_tournament_unavailable')), /reload the saved tournament list/i);
});

test('switches the Admin view only after the selected saved tournament is confirmed', async () => {
  const order = [];
  await openSavedTournament({
    eventId,
    loadEvents: async (requestedId) => {
      order.push(`loaded:${requestedId}`);
      return [{ eventId: 'older-event' }, { eventId }];
    },
    commit: () => { order.push('committed'); },
  });
  assert.deepEqual(order, [`loaded:${eventId}`, 'committed']);
});
