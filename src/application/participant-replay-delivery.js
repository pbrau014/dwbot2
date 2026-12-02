import { createHash } from 'node:crypto';
import { decodeReplaySubmissionPackage, DEFAULT_MAX_BATTLE_LOG_BYTES } from '../domain/replay-submission-package.js';

const MAX_REPLAY_BYTES = 64 * 1024 * 1024;
const MAX_PACKAGE_BYTES = MAX_REPLAY_BYTES + DEFAULT_MAX_BATTLE_LOG_BYTES + 8192;

export function createReplayEvidenceAuthorizer({ projection, eventGames }) {
  return function authorizeEvidence({ eventId, eventCode, gameId, hasReplay, hasBattleLog }) {
    const snapshot = projection.buildPreview({ eventId });
    if (snapshot.event?.eventCode !== eventCode) return false;
    const policy = snapshot.view?.evidenceRequirements;
    if (!policy || (!hasReplay && !hasBattleLog)) return false;
    let items;
    if (policy.scope === 'per_occurrence_override' && typeof gameId === 'string') {
      const occurrence = eventGames.getOccurrenceEvidencePolicy({ gameId });
      if (occurrence?.eventId !== eventId || !['open', 'closed'].includes(occurrence.gameStatus)) return false;
      items = occurrence.items;
    } else if (policy.scope === 'tournament_wide' && gameId === null) {
      items = policy.items;
    }
    if (!Array.isArray(items)) return false;
    return [['replay', hasReplay], ['python_log', hasBattleLog]].every(([id, present]) => {
      const status = items.find((item) => item.id === id)?.status;
      return present ? status === 'required' || status === 'optional' : status !== 'required';
    });
  };
}

export function createParticipantReplayDelivery({ repository, replayRelay, authorizeEvidence, clock = Date.now }) {
  if (!repository?.claim || !repository?.saveReceipt || !replayRelay?.forwardReplay || typeof authorizeEvidence !== 'function') {
    throw new TypeError('Replay delivery needs receipt storage, a private relay, and an evidence policy.');
  }

  const activeUploads = new Set();
  async function deliver({ eventId, eventCode, participantId, submissionId, gameId, readReplayPackage }) {
    let bytes;
    let evidence;
    try {
      bytes = await readReplayPackage(MAX_PACKAGE_BYTES);
      evidence = decodeReplaySubmissionPackage({ bytes });
    } catch (error) {
      if (error?.status === 401) return { status: 401, body: { error: 'viewer_session_required' } };
      if (error?.status === 403) return { status: 403, body: { error: 'replay_submission_not_authorized' } };
      if (error?.status === 413) return { status: 413, body: { error: 'request_too_large' } };
      if (error?.status === 415) return { status: 415, body: { error: 'unsupported_content_type' } };
      return { status: 400, body: { error: 'invalid_replay_package' } };
    }
    if (evidence.gameId !== gameId) return { status: 400, body: { error: 'occurrence_mismatch' } };
    const key = { eventId, participantId, submissionId, requestSha256: createHash('sha256').update(bytes).digest('hex') };
    if (!await authorizeEvidence({ eventId, eventCode, participantId, gameId, hasReplay: Boolean(evidence.replay), hasBattleLog: Boolean(evidence.battleLog) })) {
      return { status: 403, body: { error: 'replay_submission_not_authorized' } };
    }
    const claim = repository.claim({ ...key, createdAt: new Date(clock()).toISOString() });
    if (claim.state === 'confirmed') return { status: 202, body: { ...claim.receipt, duplicate: true } };
    if (claim.state === 'conflict') return { status: 409, body: { error: 'submission_id_conflict' } };
    if (claim.state === 'pending') {
      try {
        const receipt = await replayRelay.reconcileReplay?.({ eventCode, participantId, submissionId, gameId, createdAt: claim.createdAt, ...evidence });
        if (receipt) {
          repository.saveReceipt({ ...key, receipt });
          return { status: 202, body: { ...receipt, duplicate: true } };
        }
      } catch { /* Keep ambiguous deliveries held when reconciliation is unavailable. */ }
      return { status: 409, body: { error: 'replay_delivery_unconfirmed' } };
    }
    try {
      const receipt = await replayRelay.forwardReplay({ eventCode, participantId, submissionId, ...evidence });
      repository.saveReceipt({ ...key, receipt });
      return { status: 202, body: receipt };
    } catch {
      // Discord may have accepted the request before the response or receipt write failed.
      return { status: 409, body: { error: 'replay_delivery_unconfirmed' } };
    }
  }

  return async function acceptReplaySubmission(request) {
    const participantKey = JSON.stringify([request.eventId, request.participantId]);
    if (activeUploads.size >= 2 || activeUploads.has(participantKey)) {
      return { status: 429, body: { error: 'replay_upload_rate_limited' } };
    }
    activeUploads.add(participantKey);
    try {
      return await deliver(request);
    } finally {
      activeUploads.delete(participantKey);
    }
  };
}
