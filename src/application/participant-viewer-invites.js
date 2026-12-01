const ID = /^[A-Za-z0-9_-]{1,100}$/;
const RECIPIENT_ROLES = new Set(['participant', 'captain']);

export function createParticipantViewerInviteService({ eventsRepository, publicationRepository, createViewerCode, auditRepository, clock = () => Date.now() } = {}) {
  if (typeof eventsRepository?.getEventDetails !== 'function' || typeof publicationRepository?.getFeedTarget !== 'function') {
    throw new Error('Local event and participant-feed repositories are required.');
  }
  if (typeof createViewerCode !== 'function' || typeof auditRepository?.append !== 'function') {
    throw new Error('Protected viewer-code issuance and audit adapters are required.');
  }
  const recent = new Map();

  async function issue({ actor, eventId, participantId } = {}) {
    if (actor?.role !== 'administrator' || typeof actor.identity !== 'string' || !actor.identity.trim()) {
      throw new Error('Organizer-issued viewer invitations require an administrator.');
    }
    if (!ID.test(eventId || '') || !ID.test(participantId || '')) throw new Error('Event or participant identity is invalid.');
    const details = eventsRepository.getEventDetails({ eventId });
    if (!details || details.event?.status !== 'active') throw new Error('Viewer invitations require an active event.');
    const participant = details.participants.find((item) => item.participantId === participantId && RECIPIENT_ROLES.has(item.eventRole));
    if (!participant) throw new Error('An active event participant was not found.');
    const feed = publicationRepository.getFeedTarget({ eventId });
    if (!feed?.enabled || typeof feed.endpoint !== 'string') throw new Error('The participant feed is not enabled for this event.');

    const key = eventId + ':' + participantId;
    const cutoff = clock() - 15 * 60 * 1000;
    const prior = (recent.get(key) || []).filter((time) => time > cutoff);
    if (prior.length >= 3) throw new Error('A viewer invitation was issued too many times for this participant.');
    const issued = await createViewerCode({ feedEndpoint: feed.endpoint, eventCode: details.event.eventCode, participantId, lifetimeMs: 10 * 60 * 1000 });
    if (!issued || issued.eventCode !== details.event.eventCode || typeof issued.code !== 'string' || !/^[A-Za-z0-9_-]{20,64}$/.test(issued.code) ||
        !Number.isSafeInteger(issued.expiresAt) || issued.expiresAt <= clock()) {
      throw new Error('The feed returned an invalid viewer invitation.');
    }
    const createdAt = new Date(clock()).toISOString();
    auditRepository.append({
      actor, action: 'participant.viewer_invite.issue', targetType: 'event_roster', targetId: participantId,
      occurredAt: createdAt, after: { eventId, eventCode: details.event.eventCode, expiresAt: issued.expiresAt, delivery: 'organizer_private_message' },
    });
    prior.push(clock()); recent.set(key, prior);
    return Object.freeze({ eventCode: details.event.eventCode, participantName: participant.displayName, code: issued.code, expiresAt: issued.expiresAt });
  }

  return Object.freeze({ issue });
}
