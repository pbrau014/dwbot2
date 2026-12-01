import { getParticipantScoringSummary } from './participant-scoring-summary.js';
import { PARTICIPANT_SCHEDULE_PAGE_SIZE, PARTICIPANT_STANDINGS_PAGE_SIZE, PARTICIPANT_VIEW_MAX_PAGE } from '../discord/participant-view-limits.js';

const EVENT_CODE = /^[A-Z0-9_-]{1,40}$/;
const IDENTIFIER = /^[A-Za-z0-9_-]{1,100}$/;
const DISCORD_USER_ID = /^\d{17,24}$/;
const SUBMISSION_STATUSES = new Set(['received', 'queued', 'processing', 'review_required', 'completed', 'failed', 'cancelled']);
const RESULT_STATUSES = new Set(['not_ready', 'incomplete', 'conflicted', 'review_required', 'complete', 'corrected']);
const SCORE_STATUSES = new Set(['current', 'needs_review', 'not_calculated']);
const READABLE_EVENT_STATUSES = new Set(['scheduled', 'active', 'paused', 'closed', 'archived']);

function findParticipantEvent(eventsRepository, discordUserId, eventCode) {
  if (typeof eventsRepository.findParticipantEventByCode === 'function') {
    return eventsRepository.findParticipantEventByCode({ discordUserId, eventCode });
  }
  const event = eventsRepository.findActiveEventByCode({ eventCode });
  if (!event) return null;
  const member = eventsRepository.findActiveEventParticipant({ discordUserId, eventId: event.eventId });
  return member ? { ...event, participantId: member.participantId } : null;
}

function validOptionalUtc(value) {
  return value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value);
}

export function createDiscordParticipantStatusService({ eventsRepository, submissionsRepository, eventGamesRepository = null, projectionService, participantAppealCasesRepository = null } = {}) {
  if (!eventsRepository || typeof eventsRepository.findActiveEventByCode !== 'function' ||
      typeof eventsRepository.findActiveEventParticipant !== 'function' ||
      typeof submissionsRepository?.getParticipantStatus !== 'function') {
    throw new Error('Discord participant status repositories are required.');
  }

  function getMySubmissionStatus({ discordUserId, eventCode, submissionId } = {}) {
    const suppliedSubmissionId = submissionId === undefined || submissionId === null || submissionId === '' ? null : submissionId;
    if (!DISCORD_USER_ID.test(discordUserId || '') || typeof eventCode !== 'string' ||
        !EVENT_CODE.test(eventCode.trim().toUpperCase()) || (suppliedSubmissionId !== null && !IDENTIFIER.test(suppliedSubmissionId))) return null;
    const normalizedEventCode = eventCode.trim().toUpperCase();
    const event = findParticipantEvent(eventsRepository, discordUserId, normalizedEventCode);
    if (!event) return null;
    if (!IDENTIFIER.test(event.participantId || '')) return null;
    let selectedSubmissionId = suppliedSubmissionId;
    if (selectedSubmissionId === null) {
      if (typeof submissionsRepository.listParticipantSubmissionIds !== 'function') return null;
      selectedSubmissionId = submissionsRepository.listParticipantSubmissionIds({
        eventCode: event.eventCode, eventId: event.eventId, participantId: event.participantId, limit: 1,
      })?.[0];
      if (!IDENTIFIER.test(selectedSubmissionId || '')) return null;
    }
    const status = submissionsRepository.getParticipantStatus({
      eventCode: event.eventCode, eventId: event.eventId, participantId: event.participantId, submissionId: selectedSubmissionId,
    });
    if (!status || !SUBMISSION_STATUSES.has(status.submissionStatus) || !RESULT_STATUSES.has(status.resultStatus)) return null;
    const scoreStatus = status.score?.status;
    if (!SCORE_STATUSES.has(scoreStatus)) return null;
    const score = scoreStatus === 'current' && Number.isSafeInteger(status.score.totalMicrounits)
      ? Object.freeze({ totalMicrounits: status.score.totalMicrounits, calculatedAt: status.score.calculatedAt })
      : null;
    if (scoreStatus === 'current' && score === null) return null;
    const result = { submissionId: selectedSubmissionId, submissionStatus: status.submissionStatus, resultStatus: status.resultStatus,
      scoreStatus, score, scoreCalculatedAt: status.score.calculatedAt || null };
    if (eventGamesRepository) result.activeScoring = getParticipantScoringSummary({ eventGamesRepository, eventId: event.eventId,
      participantId: event.participantId, submissionId: selectedSubmissionId });
    return Object.freeze(result);
  }

  function getMySubmissions({ discordUserId, eventCode } = {}) {
    if (!DISCORD_USER_ID.test(discordUserId || '') || typeof eventCode !== 'string' || !EVENT_CODE.test(eventCode.trim().toUpperCase()) ||
        typeof submissionsRepository.listParticipantSubmissionIds !== 'function') return null;
    const normalizedEventCode = eventCode.trim().toUpperCase();
    const event = findParticipantEvent(eventsRepository, discordUserId, normalizedEventCode);
    if (!event) return null;
    if (!IDENTIFIER.test(event.participantId || '')) return null;
    const submissionIds = submissionsRepository.listParticipantSubmissionIds({
      eventCode: event.eventCode, eventId: event.eventId, participantId: event.participantId, limit: 10,
    });
    if (!Array.isArray(submissionIds) || submissionIds.length > 10) return null;
    const results = [];
    for (const submissionId of submissionIds) {
      if (!IDENTIFIER.test(submissionId || '')) return null;
      const status = submissionsRepository.getParticipantStatus({ eventCode: event.eventCode, eventId: event.eventId,
        participantId: event.participantId, submissionId });
      if (!status || !SUBMISSION_STATUSES.has(status.submissionStatus) || !RESULT_STATUSES.has(status.resultStatus) ||
          !SCORE_STATUSES.has(status.score?.status) || typeof status.receivedAt !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(status.receivedAt) ||
          Number.isNaN(Date.parse(status.receivedAt)) || new Date(status.receivedAt).toISOString() !== status.receivedAt) continue;
      const scoreStatus = status.score.status;
      const totalMicrounits = scoreStatus === 'current' && Number.isSafeInteger(status.score.totalMicrounits)
        ? status.score.totalMicrounits : null;
      if (scoreStatus === 'current' && totalMicrounits === null) return null;
      results.push(Object.freeze({ submissionId, submissionStatus: status.submissionStatus, receivedAt: status.receivedAt,
        resultStatus: status.resultStatus, scoreStatus, totalMicrounits }));
    }
    return Object.freeze(results);
  }

  function getMyEvents({ discordUserId } = {}) {
    if (!DISCORD_USER_ID.test(discordUserId || '') || typeof eventsRepository.listParticipantEventsByDiscordUserId !== 'function') return null;
    const events = eventsRepository.listParticipantEventsByDiscordUserId({ discordUserId, limit: 10 });
    if (!Array.isArray(events) || events.length > 10) return null;
    const result = [];
    for (const event of events) {
      if (!event || !READABLE_EVENT_STATUSES.has(event.status) || !EVENT_CODE.test(event.eventCode || '') ||
          !IDENTIFIER.test(event.participantId || '') || !validOptionalUtc(event.startsAt ?? null) || !validOptionalUtc(event.endsAt ?? null)) return null;
      result.push(Object.freeze({ eventCode: event.eventCode, name: typeof event.name === 'string' ? event.name.slice(0, 100) : null,
        status: event.status, timezone: typeof event.timezone === 'string' ? event.timezone.slice(0, 80) : null,
        startsAt: event.startsAt || null, endsAt: event.endsAt || null }));
    }
    return Object.freeze(result);
  }

  function getMyAppeals({ discordUserId, eventCode } = {}) {
    if (!DISCORD_USER_ID.test(discordUserId || '') || typeof eventCode !== 'string' ||
        !EVENT_CODE.test(eventCode.trim().toUpperCase()) || typeof participantAppealCasesRepository?.listForParticipant !== 'function') return null;
    const event = findParticipantEvent(eventsRepository, discordUserId, eventCode.trim().toUpperCase());
    if (!event || !IDENTIFIER.test(event.eventId || '') || !IDENTIFIER.test(event.participantId || '') ||
        !EVENT_CODE.test(event.eventCode || '')) return null;
    const result = participantAppealCasesRepository.listForParticipant({ eventId: event.eventId, participantId: event.participantId, limit: 10 });
    if (!result || !Array.isArray(result.items) || result.items.length > 10 || typeof result.hasMore !== 'boolean') return null;
    const items = [];
    for (const item of result.items) {
      if (!item || !/^apl_[A-Fa-f0-9]{32}$/.test(item.appealId || '') || !STATUS.has(item.status) ||
          typeof item.reference !== 'string' || item.reference.length > 100 || !validOptionalUtc(item.receivedAt) ||
          !validOptionalUtc(item.deadlineAt ?? null) || !validOptionalUtc(item.decidedAt ?? null) ||
          (item.decisionReason != null && (typeof item.decisionReason !== 'string' || item.decisionReason.length > 800))) return null;
      items.push(Object.freeze({ appealId: item.appealId, reference: item.reference, status: item.status,
        receivedAt: item.receivedAt, deadlineAt: item.deadlineAt || null, decidedAt: item.decidedAt || null,
        decisionReason: item.decisionReason || null }));
    }
    return Object.freeze(items);
  }

  function getStandings({ discordUserId, eventCode, page = 1 } = {}) {
    if (!Number.isSafeInteger(page) || page < 1 || page > PARTICIPANT_VIEW_MAX_PAGE) return null;
    const snapshot = getApprovedEventProjection({ discordUserId, eventCode });
    if (!snapshot || !Array.isArray(snapshot.standings)) return null;
    const pageSize = PARTICIPANT_STANDINGS_PAGE_SIZE;
    const pageCount = Math.max(1, Math.ceil(snapshot.standings.length / pageSize));
    return Object.freeze({ eventCode: snapshot.event.eventCode, dataAsOf: new Date(snapshot.dataAsOf).toISOString(), page, pageCount,
      standings: Object.freeze(snapshot.standings.slice((page - 1) * pageSize, page * pageSize).map((row) => Object.freeze({
        rank: Number.isSafeInteger(row.rank) && row.rank > 0 ? row.rank : null,
        displayName: typeof row.displayName === 'string' ? row.displayName.slice(0, 80) : null,
        team: typeof row.team === 'string' ? row.team.slice(0, 80) : null,
        scoreTotalMicrounits: Number.isSafeInteger(row.scoreTotalMicrounits) && row.scoreTotalMicrounits >= 0 ? row.scoreTotalMicrounits : null,
      }))) });
  }

  function getApprovedEventProjection({ discordUserId, eventCode } = {}) {
    if (!DISCORD_USER_ID.test(discordUserId || '') || typeof eventCode !== 'string' ||
        !EVENT_CODE.test(eventCode.trim().toUpperCase()) || typeof projectionService?.buildPreview !== 'function') return null;
    const normalizedEventCode = eventCode.trim().toUpperCase();
    const event = findParticipantEvent(eventsRepository, discordUserId, normalizedEventCode);
    if (!event) return null;
    if (!IDENTIFIER.test(event.participantId || '')) return null;
    const snapshot = projectionService.buildPreview({ eventId: event.eventId });
    if (!snapshot || snapshot.event?.eventCode !== event.eventCode || typeof snapshot.dataAsOf !== 'string' ||
        Number.isNaN(Date.parse(snapshot.dataAsOf)) || new Date(snapshot.dataAsOf).toISOString() !== snapshot.dataAsOf) return null;
    return snapshot;
  }

  function getEventStatus({ discordUserId, eventCode } = {}) {
    const snapshot = getApprovedEventProjection({ discordUserId, eventCode });
    if (!snapshot) return null;
    const event = snapshot.event;
    return Object.freeze({ eventCode: event.eventCode, dataAsOf: snapshot.dataAsOf,
      name: typeof event.name === 'string' ? event.name.slice(0, 100) : null,
      status: typeof event.status === 'string' ? event.status.slice(0, 40) : null,
      timezone: typeof event.timezone === 'string' ? event.timezone.slice(0, 80) : null,
      startsAt: typeof event.startsAt === 'string' ? event.startsAt : null,
      endsAt: typeof event.endsAt === 'string' ? event.endsAt : null });
  }

  function getSchedule({ discordUserId, eventCode, page = 1 } = {}) {
    if (!Number.isSafeInteger(page) || page < 1 || page > PARTICIPANT_VIEW_MAX_PAGE) return null;
    const snapshot = getApprovedEventProjection({ discordUserId, eventCode });
    if (!snapshot || !Array.isArray(snapshot.schedule)) return null;
    const pageCount = Math.max(1, Math.ceil(snapshot.schedule.length / PARTICIPANT_SCHEDULE_PAGE_SIZE));
    const entries = snapshot.schedule.slice((page - 1) * PARTICIPANT_SCHEDULE_PAGE_SIZE, page * PARTICIPANT_SCHEDULE_PAGE_SIZE).map((item) => Object.freeze({
      title: typeof item.title === 'string' ? item.title.slice(0, 100) : null,
      startsAt: typeof item.startsAt === 'string' ? item.startsAt : null,
      endsAt: typeof item.endsAt === 'string' ? item.endsAt : null,
      timezone: typeof item.timezone === 'string' ? item.timezone.slice(0, 80) : null,
      status: typeof item.status === 'string' ? item.status.slice(0, 40) : null,
    }));
    const rawOccurrences = snapshot.view?.evidenceRequirements?.occurrences;
    const occurrences = Array.isArray(rawOccurrences) ? rawOccurrences.slice(0, 100).flatMap((item) => {
      if (!item || !IDENTIFIER.test(item.gameId || '') || !Number.isSafeInteger(item.roundNumber) || item.roundNumber < 1 ||
          !Number.isSafeInteger(item.gameNumber) || item.gameNumber < 1) return [];
      return [Object.freeze({ gameId: item.gameId, roundNumber: item.roundNumber, gameNumber: item.gameNumber })];
    }) : Object.freeze([]);
    return Object.freeze({ eventCode: snapshot.event.eventCode, dataAsOf: snapshot.dataAsOf, page, pageCount,
      entries: Object.freeze(entries), occurrences: Object.freeze(occurrences) });
  }

  return Object.freeze({ getMyEvents, getMyAppeals, getMySubmissionStatus, getMySubmissions, getStandings, getEventStatus, getSchedule });
}

const STATUS = new Set(['received','under_review','upheld','denied','withdrawn','invalid']);
