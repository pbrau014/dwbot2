const LABELS = Object.freeze({
  personal_score: 'Personal Score screenshot',
  team_score: 'Team Score screenshot (includes Base XP)',
  detailed_report: 'Detailed Report screenshot',
  credits_xp: 'Credits and XP screenshot (Credits, Ship XP, Free XP)',
  replay: '.wowsreplay file',
  python_log: 'python.log',
});
const STATUS_LABELS = Object.freeze({ required: 'Required', optional: 'Optional', not_collected: 'Not collected' });
const SCREENSHOT_IDS = new Set(['personal_score', 'team_score', 'detailed_report', 'credits_xp']);

export function evidenceItemsForOccurrence(policy, occurrenceId = '') {
  if (!policy || !['tournament_wide', 'per_occurrence_override'].includes(policy.scope)) return null;
  if (policy.scope === 'tournament_wide') return Array.isArray(policy.items) ? policy.items : null;
  if (typeof occurrenceId !== 'string' || !occurrenceId) return null;
  const occurrence = Array.isArray(policy.occurrences)
    ? policy.occurrences.find((item) => item?.gameId === occurrenceId)
    : null;
  return Array.isArray(occurrence?.items) ? occurrence.items : null;
}

export function allowsBattleEvidenceUpload(items) {
  return Array.isArray(items) && ['replay', 'python_log'].some((id) => ['required', 'optional'].includes(items.find((item) => item?.id === id)?.status));
}

export const allowsPairedReplayUpload = allowsBattleEvidenceUpload;

export function evidenceChecklistEntries(items) {
  if (!Array.isArray(items)) return Object.freeze([]);
  return Object.freeze(items.filter((item) => Object.hasOwn(LABELS, item?.id)).map((item) => Object.freeze({
    id: item.id,
    label: LABELS[item.id],
    status: STATUS_LABELS[item.status] || 'Not specified',
  })));
}

export function buildEvidencePolicyInstructions(policy, occurrenceId = '') {
  if (!policy || !['tournament_wide', 'per_occurrence_override'].includes(policy.scope)) {
    return 'No event-specific evidence checklist is available. Contact the Tournament Administrator before submitting a result.';
  }
  const items = evidenceItemsForOccurrence(policy, occurrenceId);
  if (!items) return 'Select the scheduled game occurrence to see its Required, Optional, and Not collected evidence choices. Do not submit files for an occurrence until its checklist is selected.';
  const title = policy.scope === 'tournament_wide' ? 'Tournament-wide evidence checklist' : 'Evidence checklist for the selected game';
  const entries = evidenceChecklistEntries(items).map((item) => `- ${item.label}: ${item.status}`);
  const replayAllowed = ['required', 'optional'].includes(items.find((item) => item?.id === 'replay')?.status);
  const logAllowed = ['required', 'optional'].includes(items.find((item) => item?.id === 'python_log')?.status);
  const replayRequired = items.find((item) => item?.id === 'replay')?.status === 'required';
  const logRequired = items.find((item) => item?.id === 'python_log')?.status === 'required';
  const evidenceNote = allowsBattleEvidenceUpload(items)
    ? `Submit each allowed item independently. ${replayAllowed ? `Replay: ${replayRequired ? 'required' : 'optional'}. ` : 'Replay is not collected. '}${logAllowed ? `python.log: ${logRequired ? 'required' : 'optional'}.` : 'python.log is not collected.'} A log without a replay is retained as evidence; DWBOT cannot automatically match its entries to a battle without a verified replay anchor, so enter required values manually.`
    : 'Neither replay nor python.log is collected for this selection.';
  return `${title}\n${entries.length ? entries.join('\n') : '- No evidence choices were published.'}\n\n${evidenceNote}\nScreenshots, when collected, are sent separately to the private intake and are not processed by OCR.`;
}

export function hasScreenshotEvidenceChoice(items) {
  return Array.isArray(items) && items.some((item) => SCREENSHOT_IDS.has(item?.id) && ['required', 'optional'].includes(item.status));
}
