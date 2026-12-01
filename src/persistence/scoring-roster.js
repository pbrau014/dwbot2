// Sample slots are organizer-generated placeholders, identified by both roster
// metadata and their event-scoped local identity.
export function fourNightScoringRosterPredicate(roster, participant) {
  return `NOT (
    COALESCE(${roster}.roster_assignment, '')='Sample slot'
    AND ${participant}.discord_user_id LIKE ('pilot:' || ${roster}.event_id || ':%')
    AND EXISTS (
      SELECT 1 FROM pilot_setup ps WHERE ps.event_id=${roster}.event_id
        AND json_extract(ps.accepted_json, '$.format')='four_night_beta'
    )
  )`;
}
