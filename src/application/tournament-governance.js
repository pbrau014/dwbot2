import { randomBytes, randomUUID } from 'node:crypto';
import { tournamentDate } from '../context/tournament-clock.js';

const kinds = new Set(['override','disqualify','drop_round','tie_note','anonymize']);
const failure = (status, code) => Object.assign(new Error(code), { status, code });

export function createTournamentGovernance(opened) {
  const { db } = opened;
  const revision = id => db.prepare('SELECT COALESCE(MAX(revision),0) AS n FROM tournament_decisions WHERE event_id=?').get(id).n;
  function read(eventId) {
    if (!db.prepare('SELECT 1 FROM events WHERE event_id=?').get(eventId)) throw failure(404,'event_not_found');
    return {
      revision: revision(eventId),
      participants: db.prepare(`SELECT p.participant_id AS id,p.display_name AS name FROM event_participants ep JOIN participants p USING(participant_id)
        WHERE ep.event_id=? AND ep.event_role IN ('captain','participant') ORDER BY name,id`).all(eventId),
      rounds: db.prepare('SELECT DISTINCT round_number AS number FROM event_games WHERE event_id=? ORDER BY number').all(eventId),
      scores: opened.repositories.publicTournamentProjection.getJudgeScoreTargets(eventId),
      decisions: db.prepare('SELECT revision,kind,subject,score_microunits AS score,public_note AS publicNote FROM current_tournament_decisions WHERE event_id=? ORDER BY revision DESC').all(eventId),
    };
  }
  function apply(eventId, input, actor) {
    if (actor?.role !== 'administrator') throw failure(403,'not_authorized');
    const {kind,subject,enabled,score,reason,publicNote,expectedRevision} = input || {};
    if (!kinds.has(kind) || typeof subject !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(subject) ||
        typeof enabled !== 'boolean' || !Number.isSafeInteger(expectedRevision) || typeof reason !== 'string' ||
        !reason.trim() || reason.length>500 || typeof publicNote !== 'string' || publicNote.length>200 ||
        (kind==='override' && enabled && (!Number.isSafeInteger(score) || score<0)) ||
        (kind==='tie_note' && enabled && !publicNote.trim()) || (kind==='anonymize' && (!enabled || input.confirmIdentityRemoval !== true))) throw failure(400,'invalid_governance_decision');
    db.exec('BEGIN IMMEDIATE');
    try {
      const event=db.prepare('SELECT status FROM events WHERE event_id=?').get(eventId);
      if (!event) throw failure(404,'event_not_found');
      if (event.status==='archived' && kind!=='anonymize') throw failure(409,'event_archived');
      if (revision(eventId)!==expectedRevision) throw failure(409,'governance_revision_conflict');
      const prior=db.prepare('SELECT * FROM current_tournament_decisions WHERE event_id=? AND kind=? AND subject=?').get(eventId,kind,subject);
      if (!enabled && !prior) throw failure(409,'decision_not_active');
      const target=kind==='override' ? db.prepare('SELECT score_total_microunits AS original FROM score_results WHERE event_id=? AND score_result_id=?').get(eventId,subject) :
        kind==='drop_round' ? db.prepare('SELECT 1 FROM event_games WHERE event_id=? AND CAST(round_number AS TEXT)=?').get(eventId,subject) :
        db.prepare("SELECT p.deletion_state FROM event_participants ep JOIN participants p USING(participant_id) WHERE ep.event_id=? AND ep.participant_id=? AND ep.event_role IN ('captain','participant')").get(eventId,subject);
      if (!target) throw failure(404,'governance_target_not_found');
      if (kind==='override' && enabled && !opened.repositories.publicTournamentProjection.getJudgeScoreTargets(eventId).some(s=>s.id===subject)) throw failure(409,'score_superseded');
      const now=tournamentDate().toISOString();
      if (kind==='anonymize') {
        if(target.deletion_state!=='active') throw failure(409,'identity_already_removed');
        const alias=randomUUID();
        db.prepare("UPDATE participants SET discord_user_id=?,display_name=?,deletion_state='anonymized',consent_notice_version=NULL,consented_at=NULL,updated_at=? WHERE participant_id=?")
          .run('anonymous:'+alias,'Anonymous '+alias.slice(0,8),now,subject);
        for(const link of db.prepare('SELECT game_account_link_id FROM participant_game_accounts WHERE participant_id=?').all(subject)){
          const anonymousId=BigInt('0x'+randomBytes(9).toString('hex'))+1n;
          db.prepare("UPDATE participant_game_accounts SET account_db_id=?,evidence_reference='Anonymized',revoked_at=COALESCE(revoked_at,?),revocation_reason='Anonymized' WHERE game_account_link_id=?")
            .run(String(anonymousId),now,link.game_account_link_id);
        }
        db.prepare('UPDATE replay_identity_reviews SET replay_account_db_id=NULL,replay_player_name=NULL WHERE participant_id=?').run(subject);
        db.prepare('UPDATE events SET updated_at=? WHERE event_id<>? AND event_id IN (SELECT event_id FROM event_participants WHERE participant_id=?)').run(now,eventId,subject);
      }
      const next=expectedRevision+1;
      db.prepare('INSERT INTO tournament_decisions VALUES(?,?,?,?,?,?,?,?)').run(eventId,next,kind,subject,Number(enabled),kind==='override' && enabled ? score : null,publicNote.trim(),now);
      opened.repositories.adminAudit.insertInTransaction({actor,action:'tournament.'+kind,targetType:'event',targetId:eventId,occurredAt:now,
        before:{revision:expectedRevision,enabled:Boolean(prior),score:prior?.score_microunits??target.original??null},
        after:{revision:next,subject,enabled,score:kind==='override' && enabled?score:null,reason:reason.trim()}});
      db.prepare('UPDATE events SET updated_at=? WHERE event_id=?').run(now,eventId);
      db.exec('COMMIT');
      return {revision:next};
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  return {read,apply};
}
