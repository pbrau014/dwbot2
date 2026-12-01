const BETA_QUESTION_CHOICE_ALLOWLIST = Object.freeze({
  event_shape: Object.freeze(['one_night_pilot']),
  schedule_pattern: Object.freeze(['single_date']),
  phase_profile: Object.freeze(['pilot_only']),
  side_prizes_enabled: Object.freeze(['no']),
  participant_viewer_sync_methods: Object.freeze(['signed_update']),
});

const BETA_HIDDEN_QUESTION_IDS = new Set(['streaming_enabled']);
const BETA_HIDDEN_SCREEN_IDS = new Set([
  'streaming', 'viewer-live-connection', 'viewer-direct-connection',
  'viewer-direct-port-forward-steps', 'viewer-tunnel-connection',
]);
const BETA_UNAVAILABLE_SCREEN_IDS = new Set([
  'season-structure', 'scoring-side-prizes', 'scoring-coefficients-grand', 'streaming',
]);

/** Returns false for preserved options that are outside the current pilot beta. */
export function isBetaQuestionOptionAvailable(questionId, option) {
  if (!option || option.hiddenByPolicy === true || option.availability === 'unavailable') return false;
  const allowed = BETA_QUESTION_CHOICE_ALLOWLIST[questionId];
  return !allowed || allowed.includes(option.id);
}

export function isBetaQuestionVisible(questionId) {
  return !BETA_HIDDEN_QUESTION_IDS.has(questionId);
}

export function isBetaQuestionScreenVisible(screenId) {
  return !BETA_HIDDEN_SCREEN_IDS.has(screenId);
}

export function isBetaQuestionScreenAvailable(screenId) {
  return !BETA_UNAVAILABLE_SCREEN_IDS.has(screenId);
}

/** The single-night pilot uses Discord commands for uploads and signed snapshots for the reader. */
export const PILOT_BETA_ROUTE = Object.freeze({
  participantUpload: 'discord_slash_command_attachment',
  participantUpdates: 'signed_file_or_text_import',
  replayForwardingChannel: 'unavailable',
  participantBrowserRelay: 'unavailable',
  liveReaderGateway: 'unavailable',
  directWindowsScriptExecution: 'unavailable',
});

export function projectBetaQuestionScreen(screen) {
  if (!screen || !isBetaQuestionScreenVisible(screen.id)) return null;
  const visibleQuestions = screen.questions.filter((question) => isBetaQuestionVisible(question.id));
  return visibleQuestions.length === screen.questions.length ? screen : Object.freeze({
    ...screen, questions: Object.freeze(visibleQuestions),
  });
}
