const WINDOWS_MS = Object.freeze({ '1_hour': 60 * 60 * 1000, '24_hours': 24 * 60 * 60 * 1000, '48_hours': 48 * 60 * 60 * 1000, '7_days': 7 * 24 * 60 * 60 * 1000, '14_days': 14 * 24 * 60 * 60 * 1000 });
const UTC_MILLIS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function normalizedUtc(value, label) {
  if (typeof value !== 'string' || !UTC_MILLIS.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new Error(label + ' must be normalized UTC.');
  }
  return value;
}

/** Derive a case deadline from the selected host policy and its defined clock anchor. */
export function calculateAppealDeadline({ choiceId, resultPostedAt, lastGameEndedAt } = {}) {
  if (choiceId === 'no_fixed_window') return null;
  if (choiceId === 'one_hour_after_last_game') {
    const endedAt = normalizedUtc(lastGameEndedAt, 'The last game end time');
    return new Date(Date.parse(endedAt) + 60 * 60 * 1000).toISOString();
  }
  const duration = WINDOWS_MS[choiceId];
  if (!duration) throw new Error('A supported host-selected appeal window is required.');
  const postedAt = normalizedUtc(resultPostedAt, 'The result publication time');
  const deadline = new Date(Date.parse(postedAt) + duration);
  if (!Number.isFinite(deadline.getTime())) throw new Error('The appeal deadline is outside the supported time range.');
  return deadline.toISOString();
}
