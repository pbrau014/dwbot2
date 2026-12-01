import { allowsPairedReplayUpload, buildEvidencePolicyInstructions, evidenceChecklistEntries, evidenceItemsForOccurrence, hasScreenshotEvidenceChoice } from './evidence-policy.js';
import { clearParticipantDraft, loadParticipantDraft, saveParticipantDraft } from './session-recovery.js';
import { clearPendingEvidence, loadPendingEvidence, savePendingEvidence } from './evidence-recovery.js';

const statusNode = document.querySelector('#status');
const access = document.querySelector('#access');
const dashboard = document.querySelector('#dashboard');
const readOnlyGatewayNotice = document.querySelector('#read-only-gateway-notice');
const form = document.querySelector('#access-form');
const refreshButton = document.querySelector('#refresh');
const connectFeedButton = document.querySelector('#connect-feed');
const signoutButton = document.querySelector('#signout');
const chooseReplayButton = document.querySelector('#choose-replay');
const battleLogSourcePathSelect = document.querySelector('#battle-log-source-path');
const replayFileInput = document.querySelector('#replay-file');
const pythonLogFileInput = document.querySelector('#python-log-file');
const saveEvidenceForRecovery = document.querySelector('#save-evidence-for-recovery');
const retrySavedEvidenceButton = document.querySelector('#retry-saved-evidence');
const clearSavedEvidenceButton = document.querySelector('#clear-saved-evidence');
const replayStatus = document.querySelector('#replay-upload-status');
const copyReplayInstructionsButton = document.querySelector('#copy-replay-instructions');
const copyReplayReceiptButton = document.querySelector('#copy-replay-receipt');
const replayInstructions = document.querySelector('#replay-instructions');
const rulesSlideshowToggle = document.querySelector('#rules-slideshow-toggle');
const rulesSlideshowFrame = document.querySelector('#rules-slideshow-frame');
rulesSlideshowToggle?.addEventListener('click', () => {
  const expanded = rulesSlideshowToggle.getAttribute('aria-expanded') !== 'true';
  rulesSlideshowToggle.setAttribute('aria-expanded', String(expanded));
  rulesSlideshowFrame?.classList.toggle('rules-slideshow-frame--expanded', expanded);
  rulesSlideshowToggle.textContent = expanded ? 'Show compact view' : 'Show larger';
});
const participantChatForm = document.querySelector('#participant-chat-form');
const participantChatMessage = document.querySelector('#participant-chat-message');
const participantChatSend = document.querySelector('#participant-chat-send');
const participantChatCancel = document.querySelector('#participant-chat-cancel');
const participantChatStatus = document.querySelector('#participant-chat-status');
const participantSupportForm = document.querySelector('#participant-support-form');
const participantSupportCategory = document.querySelector('#participant-support-category');
const participantSupportReference = document.querySelector('#participant-support-reference');
const participantSupportMessage = document.querySelector('#participant-support-message');
const participantSupportSend = document.querySelector('#participant-support-send');
const participantSupportCancel = document.querySelector('#participant-support-cancel');
const participantSupportStatus = document.querySelector('#participant-support-status');
const participantCorrectionForm = document.querySelector('#participant-correction-form');
const participantCorrectionSubmission = document.querySelector('#participant-correction-submission');
const participantCorrectionField = document.querySelector('#participant-correction-field');
const participantCorrectionValue = document.querySelector('#participant-correction-value');
const participantCorrectionReason = document.querySelector('#participant-correction-reason');
const participantCorrectionSend = document.querySelector('#participant-correction-send');
const participantCorrectionCancel = document.querySelector('#participant-correction-cancel');
const participantCorrectionStatus = document.querySelector('#participant-correction-status');
const participantRewardForm = document.querySelector('#participant-reward-form');
const participantRewardSubmission = document.querySelector('#participant-reward-submission');
const participantRewardCheck = document.querySelector('#participant-reward-check');
const participantRewardRequirements = document.querySelector('#participant-reward-requirements');
const participantLogCandidates = document.querySelector('#participant-log-candidates');
const participantRewardAcknowledge = document.querySelector('#participant-reward-acknowledge');
const participantManualMetricFields = document.querySelector('#participant-manual-metric-fields');
const participantRewardInputs = Object.freeze({
  credits: document.querySelector('#participant-reward-credits'),
  ship_xp: document.querySelector('#participant-reward-ship-xp'),
  freeXp: document.querySelector('#participant-reward-free-xp'),
  base_xp: document.querySelector('#participant-reward-base-xp'),
});
const participantRewardReason = document.querySelector('#participant-reward-reason');
const participantRewardSend = document.querySelector('#participant-reward-send');
const participantRewardCancel = document.querySelector('#participant-reward-cancel');
const participantRewardStatus = document.querySelector('#participant-reward-status');
const participantResultForm = document.querySelector('#participant-result-form');
const participantResultSubmission = document.querySelector('#participant-result-submission');
const participantResultCheck = document.querySelector('#participant-result-check');
const participantResultStatus = document.querySelector('#participant-result-status');
const participantResultDetails = document.querySelector('#participant-result-details');
const participantResultSummary = document.querySelector('#participant-result-summary');
const participantActiveScoring = document.querySelector('#participant-active-scoring');
const participantResultScore = document.querySelector('#participant-result-score');
const participantResultFields = document.querySelector('#participant-result-fields');
const launchToken = new URLSearchParams(location.hash.slice(1)).get('launch') || '';
const eventCodeInput = document.querySelector('#event-code');
const evidenceChecklistItems = document.querySelector('#evidence-checklist-items');
const evidenceChecklistScope = document.querySelector('#evidence-checklist-scope');
const evidenceChecklistLimit = document.querySelector('#evidence-checklist-limit');
const screenshotEvidenceCard = document.querySelector('#screenshot-evidence-card');
const screenshotEvidenceForm = document.querySelector('#screenshot-evidence-form');
const screenshotEvidenceKind = document.querySelector('#screenshot-evidence-kind');
const evidenceOccurrence = document.querySelector('#evidence-occurrence');
const screenshotEvidenceFile = document.querySelector('#screenshot-evidence-file');
const screenshotEvidenceAck = document.querySelector('#screenshot-evidence-private-ack');
const screenshotEvidenceSend = document.querySelector('#screenshot-evidence-send');
const screenshotEvidenceStatus = document.querySelector('#screenshot-evidence-status');
const signedUpdateImport = document.querySelector('#signed-update-import');
const signedUpdateFile = document.querySelector('#signed-update-file');
const signedUpdateText = document.querySelector('#signed-update-text');
const signedUpdateImportStatus = document.querySelector('#signed-update-import-status');
const eventProfileSelect = document.querySelector('#event-profile-select');
const eventProfileFile = document.querySelector('#event-profile-file');
const eventProfileTrust = document.querySelector('#event-profile-trust');
const eventProfileStatus = document.querySelector('#event-profile-status');
const selectEventProfileButton = document.querySelector('#select-event-profile');
const removeEventProfileButton = document.querySelector('#remove-event-profile');
const readerSaveButton = document.querySelector('#reader-save-settings');
const readerRestoreButton = document.querySelector('#reader-restore-last-good');
const readerRecoveryStatus = document.querySelector('#reader-recovery-status');
const discordNextStepsText = document.querySelector('#discord-next-steps-text');
const discordNextStepsStatus = document.querySelector('#discord-next-steps-status');
let liveGatewayAvailable = false;
document.querySelector('#copy-discord-next-steps')?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(discordNextStepsText.value);
    discordNextStepsStatus.textContent = 'Instructions copied. Open your tournament Discord server and follow the steps above.';
  } catch {
    discordNextStepsText.focus();
    discordNextStepsText.select();
    const copied = document.execCommand('copy');
    discordNextStepsStatus.textContent = copied
      ? 'Instructions copied. Open your tournament Discord server and follow the steps above.'
      : 'Instructions are selected. Copy them, then follow the steps in your tournament Discord server.';
  }
});
function setReadOnlyGatewayMode(enabled) {
  if (readOnlyGatewayNotice) readOnlyGatewayNotice.hidden = !enabled;
  for (const selector of ['.participant-chat-card', '.participant-support-card', '.participant-reward-card',
    '.participant-correction-card', '.participant-result-card', '.replay-upload-card', '#screenshot-evidence-card']) {
    const node = document.querySelector(selector);
    if (node) node.hidden = Boolean(enabled);
  }
}
fetch('/api/config', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((config) => {
  liveGatewayAvailable = config?.liveGatewayAvailable === true;
  if (config?.eventCode && eventCodeInput) eventCodeInput.value = config.eventCode;
  setReadOnlyGatewayMode(true);
  if (config?.signedUpdateAvailable && signedUpdateImport) signedUpdateImport.hidden = false;
  if (connectFeedButton) connectFeedButton.hidden = true;
  if (signoutButton) signoutButton.hidden = true;
  if (form) form.hidden = true;
  if (config?.hasInitialSnapshot) fetch('/api/snapshot', { cache: 'no-store' }).then((response) => {
    if (!response.ok) throw new Error('snapshot_unavailable');
    return response.json();
  }).then((body) => {
    if (body?.snapshot) render(body.snapshot, body.lastRefreshedAt, body.stale, body.source, body.staleReason);
    else status('Tournament data is unavailable. Reload this page or ask the organizer to check the feed.', true);
  }).catch(() => {
    status('Tournament data could not be loaded. Reload this page or ask the organizer to check the feed.', true);
  });
}).catch(() => {
  status('The participant viewer could not connect to its local service. Reload this page or reopen the viewer.', true);
});
async function loadEventProfiles(preferredCode = null) {
  try {
    const body = await api('/api/event-profiles');
    const profiles = Array.isArray(body.profiles) ? body.profiles : [];
    eventProfileSelect.replaceChildren(new Option(profiles.length ? 'Choose a saved tournament' : 'No tournaments added yet', ''));
    for (const item of profiles) eventProfileSelect.add(new Option(`${item.displayName} · ${item.eventCode}`, item.eventCode));
    const selected = preferredCode || body.activeEventCode || '';
    if (selected && profiles.some((item) => item.eventCode === selected)) eventProfileSelect.value = selected;
    selectEventProfileButton.disabled = !eventProfileSelect.value;
    removeEventProfileButton.disabled = !eventProfileSelect.value;
    if (eventCodeInput && eventProfileSelect.value) eventCodeInput.value = eventProfileSelect.value;
    const active = profiles.find((item) => item.eventCode === (eventProfileSelect.value || body.activeEventCode));
    if (signedUpdateImport) signedUpdateImport.hidden = !active?.signedUpdateAvailable;
    liveGatewayAvailable = active?.gatewayAvailable === true;
    if (connectFeedButton) {
      connectFeedButton.hidden = !liveGatewayAvailable || !eventProfileSelect.value;
      connectFeedButton.textContent = 'Connect to organizer';
    }
    if (form && signoutButton?.hidden !== false) form.hidden = true;
    await loadReaderBackupStatus();
    setReadOnlyGatewayMode(true);
    if (connectFeedButton) connectFeedButton.hidden = !liveGatewayAvailable || !eventProfileSelect.value;
    if (signoutButton) signoutButton.hidden = true;
    if (form) form.hidden = true;
    return body;
  } catch { eventProfileSelect.replaceChildren(new Option('Tournament list unavailable', '')); return null; }
}
async function loadReaderBackupStatus() {
  if (!readerSaveButton || !readerRestoreButton) return;
  try {
    const backup = await api('/api/reader-backup-status');
    readerSaveButton.disabled = !(backup.profileCount > 0);
    readerRestoreButton.disabled = backup.lastGoodExists !== true;
    readerRecoveryStatus.textContent = backup.lastGoodExists
      ? `Last saved viewer settings: ${safeDate(backup.lastGoodSavedAt)}. This local copy includes tournament profiles and the most recently saved signed update.`
      : 'Your saved tournament profiles and signed update are stored on this computer. A restore point will be available after the first tournament profile is added.';
  } catch {
    readerSaveButton.disabled = true;
    readerRestoreButton.disabled = true;
    readerRecoveryStatus.textContent = 'Could not check the saved viewer settings on this computer.';
  }
}
readerSaveButton?.addEventListener('click', async () => {
  readerSaveButton.disabled = true;
  try {
    const result = await api('/api/reader-save', { method: 'POST', body: '{}' });
    readerRecoveryStatus.textContent = `Viewer settings saved on this computer at ${safeDate(result.savedAt)}.`;
    await loadReaderBackupStatus();
  } catch {
    readerRecoveryStatus.textContent = 'Could not save the viewer settings. Your current view has not changed.';
  } finally { readerSaveButton.disabled = !eventProfileSelect?.value; }
});
readerRestoreButton?.addEventListener('click', async () => {
  if (!window.confirm('Restore the last saved tournament profiles and signed update on this computer? Current settings will be replaced.')) return;
  readerRestoreButton.disabled = true;
  try {
    const result = await api('/api/reader-restore-last-good', { method: 'POST', body: '{}' });
    await loadEventProfiles(result.activeEventCode);
    if (result.snapshot?.snapshot) {
      currentEvent = result.activeEventCode;
      access.hidden = false; dashboard.hidden = false;
      refreshButton.disabled = false;
      render(result.snapshot.snapshot, result.snapshot.lastRefreshedAt, true, result.snapshot.source, 'viewer_not_connected');
      status('Restored the last saved tournament viewer settings on this computer. The signed update may be out of date; check Discord for a newer update.');
    } else {
      currentEvent = '';
      dashboard.hidden = true;
      access.hidden = false;
    }
    readerRecoveryStatus.textContent = 'The last saved viewer settings were restored.';
    await loadReaderBackupStatus();
  } catch {
    readerRecoveryStatus.textContent = 'No valid saved viewer settings could be restored. Your current settings were not changed.';
  } finally { await loadReaderBackupStatus(); }
});
eventProfileSelect?.addEventListener('change', () => {
  selectEventProfileButton.disabled = !eventProfileSelect.value;
  removeEventProfileButton.disabled = !eventProfileSelect.value;
});
selectEventProfileButton?.addEventListener('click', async () => {
  if (!eventProfileSelect.value) return;
  selectEventProfileButton.disabled = true;
  try {
    resetParticipantSession();
    const body = await api('/api/select-event', { method: 'POST', body: JSON.stringify({ eventCode: eventProfileSelect.value }) });
    eventCodeInput.value = body.activeEventCode; document.querySelector('#viewer-code').value = '';
    liveGatewayAvailable = body.profile?.gatewayAvailable === true;
    if (connectFeedButton) connectFeedButton.hidden = !liveGatewayAvailable;
    if (form) form.hidden = true;
    currentEvent = ''; dashboard.hidden = true; access.hidden = false;
    if (body.snapshot?.snapshot) {
      currentEvent = body.activeEventCode; access.hidden = false; dashboard.hidden = false; refreshButton.disabled = false; signoutButton.hidden = true;
      render(body.snapshot.snapshot, body.snapshot.lastRefreshedAt, body.snapshot.stale, body.snapshot.source, body.snapshot.staleReason);
    }
    await loadEventProfiles(body.activeEventCode);
    eventProfileStatus.textContent = liveGatewayAvailable
      ? `Selected ${body.profile.displayName}. Connect with the one-use code sent privately by the Tournament Administrator.`
      : `Selected ${body.profile.displayName}. Load its signed update file or paste signed update text from Discord.`;
  } catch { eventProfileStatus.textContent = 'That tournament profile could not be selected.'; }
  finally { selectEventProfileButton.disabled = !eventProfileSelect.value; }
});
removeEventProfileButton?.addEventListener('click', async () => {
  const code = eventProfileSelect.value;
  if (!code) return;
  try {
    const body = await api(`/api/event-profiles/${encodeURIComponent(code)}`, { method: 'DELETE' });
    if (currentEvent === code) { currentEvent = ''; dashboard.hidden = true; access.hidden = false; refreshButton.disabled = true; signoutButton.hidden = true; }
    eventProfileStatus.textContent = `Removed ${code} from this computer.`;
    await loadEventProfiles(body.activeEventCode);
    eventCodeInput.value = body.activeEventCode || '';
  } catch { eventProfileStatus.textContent = 'The tournament profile could not be removed.'; }
});
document.querySelector('#import-event-profile')?.addEventListener('click', async () => {
  const file = eventProfileFile?.files?.[0];
  if (!file || file.size > 320 * 1024 || !eventProfileTrust?.checked) { eventProfileStatus.textContent = 'Choose a profile no larger than 320 KiB and confirm that it came from the tournament organizer.'; return; }
  try {
    const profile = JSON.parse(await file.text());
    const body = await api('/api/event-profiles', { method: 'POST', body: JSON.stringify({ profile, trustConfirmed: true }) });
    eventProfileTrust.checked = false; eventProfileFile.value = '';
    await loadEventProfiles(body.profile.eventCode);
    eventProfileStatus.textContent = `Added ${body.profile.displayName}. Select it, then load a signed update file or paste signed update text shared in Discord.`;
  } catch { eventProfileStatus.textContent = 'This profile is invalid, conflicts with a saved version, or could not be read.'; }
});
void loadEventProfiles();
let currentEvent = '';
let currentEvidencePolicy = null;
let lastReplayReceipt = null;
let selectedGameFiles = null;
let evidenceRecoveryEvent = '';
let participantChatEnabled = false;
let participantChatRequestId = null;
let participantChatRetryEnvelope = null;
let participantSupportEnabled = false;
let participantSupportRequestId = null;
let participantSupportRetryEnvelope = null;
let participantCorrectionEnabled = false;
let participantCorrectionRequestId = null;
let participantCorrectionRetryEnvelope = null;
let participantRewardEnabled = false;
let participantRequiredRewardMetrics = new Set();
let participantAllowedRewardMetrics = new Set();
let participantManualMetricDefinitions = [];
const participantDynamicMetricInputs = new Map();
let participantRewardRequestId = null;
let participantRewardRetryEnvelope = null;
let participantStatusEnabled = false;
let screenshotUploadId = null;
let replayUploadInProgress = false;
const evidenceInstructionsMarker = '\n\nCURRENT EVENT EVIDENCE CHECKLIST\n';
const participantDraftNotice = document.querySelector('#participant-draft-notice');
const participantDraftForms = [participantChatForm, participantSupportForm, participantCorrectionForm, participantRewardForm].filter(Boolean);
function participantDraftControls() {
  return participantDraftForms.flatMap((draftForm) => [...draftForm.querySelectorAll('input:not([type="file"]), textarea, select')]);
}

function persistParticipantDraft() {
  if (!currentEvent) return false;
  const fields = Object.fromEntries(participantDraftControls().filter((control) => control.id).map((control) => [
    control.id, control.type === 'checkbox' ? control.checked : control.value,
  ]));
  const saved = saveParticipantDraft(currentEvent, { fields, retries: {
    chat: participantChatRetryEnvelope, support: participantSupportRetryEnvelope,
    correction: participantCorrectionRetryEnvelope, reward: participantRewardRetryEnvelope,
  } });
  if (!saved && participantDraftNotice) participantDraftNotice.textContent = 'This browser could not save a recovery draft. Keep this tab open and copy any important text before refreshing.';
  return saved;
}

function restoreParticipantDraft() {
  const saved = loadParticipantDraft(currentEvent);
  if (!saved || !saved.fields || typeof saved.fields !== 'object') return;
  for (const control of participantDraftControls()) {
    if (!control.id || !Object.hasOwn(saved.fields, control.id)) continue;
    const value = saved.fields[control.id];
    if (control.type === 'checkbox' && typeof value === 'boolean') control.checked = value;
    else if (typeof value === 'string') control.value = value;
  }
  const retries = saved.retries && typeof saved.retries === 'object' ? saved.retries : {};
  const validRetry = (value) => value && typeof value === 'object' && typeof value.operationId === 'string' &&
    typeof value.idempotencyKey === 'string' && value.payload && typeof value.payload === 'object';
  participantChatRetryEnvelope = validRetry(retries.chat) ? retries.chat : null;
  participantSupportRetryEnvelope = validRetry(retries.support) ? retries.support : null;
  participantCorrectionRetryEnvelope = validRetry(retries.correction) ? retries.correction : null;
  participantRewardRetryEnvelope = validRetry(retries.reward) ? retries.reward : null;
  if (participantDraftNotice) participantDraftNotice.textContent = 'Draft text and unresolved requests were restored in this browser tab. Battle files are restored only if you opted in to browser recovery; otherwise, choose them again. Signing out clears saved drafts and evidence files.';
}

for (const draftForm of participantDraftForms) {
  draftForm.addEventListener('input', persistParticipantDraft);
  draftForm.addEventListener('change', persistParticipantDraft);
}

function status(message, stale = false) { statusNode.textContent = message; statusNode.classList.toggle('stale', stale); }
async function api(path, options = {}) {
  const response = await fetch(path, { cache: 'no-store', ...options, headers: {
    ...(options.method === 'POST' ? { 'content-type': 'application/json' } : {}),
    ...(options.headers || {}), 'x-dwbot-viewer-launch-token': launchToken,
  } });
  let body = {}; try { body = await response.json(); } catch {}
  if (!response.ok) throw new Error(body.error || 'viewer_request_failed');
  return body;
}
async function importSignedUpdate(source) {
  if (!launchToken) { signedUpdateImportStatus.textContent = 'The local viewer session is missing. Close and reopen this viewer package.'; return; }
  try {
    const body = await api('/api/import-signed-update', { method: 'POST', body: JSON.stringify(source) });
    currentEvent = body.snapshot.event.eventCode;
    document.querySelector('#viewer-code').value = '';
    access.hidden = false; dashboard.hidden = false; refreshButton.disabled = false; signoutButton.hidden = true;
    render(body.snapshot, body.lastRefreshedAt, body.stale, body.source, body.staleReason);
    status('Showing the signed tournament update shared by the Tournament Administrator. This is a read-only snapshot saved on this computer. Check Discord and import a newer signed update when one is posted.');
    signedUpdateImportStatus.textContent = `Verified update v${body.snapshot.sourceVersion} for ${currentEvent}, data as of ${safeDate(body.snapshot.dataAsOf)}.`;
  } catch {
    signedUpdateImportStatus.textContent = 'This update could not be verified for this event. Confirm that it came from the Tournament Administrator and that the package matches this tournament.';
  }
}
document.querySelector('#import-signed-update-file')?.addEventListener('click', async () => {
  const file = signedUpdateFile?.files?.[0];
  if (!file || file.size > 300 * 1024) { signedUpdateImportStatus.textContent = 'Choose a JSON update file no larger than 300 KiB.'; return; }
  try { const envelope = JSON.parse(await file.text()); await importSignedUpdate({ envelope }); }
  catch { signedUpdateImportStatus.textContent = 'The selected file is not valid JSON.'; }
});
document.querySelector('#import-signed-update-text')?.addEventListener('click', async () => {
  const compactText = signedUpdateText?.value?.trim() || '';
  if (!compactText || compactText.length > 1800) { signedUpdateImportStatus.textContent = 'Paste a compact DWBOT1 or DWBOT2 update of 1,800 characters or less, or load the signed JSON file.'; return; }
  await importSignedUpdate({ compactText });
});
function safeDate(value) { const date = new Date(value); return Number.isNaN(date.valueOf()) ? 'Time unavailable' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date); }
function staleSnapshotStatus(reason) {
  const messages = {
    feed_snapshot_rollback: 'The organizer’s gateway returned an older tournament snapshot. Your last verified view is still shown. Try Refresh again or contact the Tournament Administrator if this continues.',
    feed_snapshot_version_conflict: 'The organizer’s gateway changed tournament data without advancing its version. Your last verified view is still shown. Contact the Tournament Administrator.',
    feed_snapshot_integrity_invalid: 'The organizer’s gateway failed its data integrity check. Your last verified view is still shown. Try Refresh again or contact the Tournament Administrator.',
    feed_snapshot_invalid: 'The organizer’s gateway sent information that did not match this event. Your last verified view is still shown. Contact the Tournament Administrator.',
    viewer_not_connected: 'You are viewing the last verified tournament update saved on this computer. Connect to the organizer’s gateway or import a newer signed update shared in Discord.',
    feed_unavailable: 'The organizer’s gateway is unavailable. Your last verified view remains on this computer and may be out of date; try Refresh again or import a newer signed update.',
  };
  return messages[reason] || 'A new tournament update could not be verified. Your last saved scores are still shown; try Refresh again or contact the Tournament Administrator.';
}
function snapshotStatusMessage(stale, source, staleReason) {
  if (stale) return staleSnapshotStatus(staleReason);
  if (source === 'owner_local_gateway') return 'Showing the latest verified tournament data from the organizer’s read-only gateway. This view refreshes automatically while connected.';
  if (source === 'signed_package_snapshot') return 'Showing the signed starting snapshot included by the Tournament Administrator. Check Discord and import a newer signed update when one is posted.';
  return 'Tournament view is current with the latest signed update imported on this computer.';
}
function score(value) { return (value / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
function render(snapshot, lastRefreshedAt, stale, source = null, staleReason = null) {
  const event = snapshot.event;
  if (evidenceRecoveryEvent !== event.eventCode) {
    evidenceRecoveryEvent = event.eventCode;
    void restorePendingEvidence(event.eventCode);
  }
  const pages = new Set(snapshot.view.pageIds); const fields = new Set(snapshot.view.publicFieldIds);
  document.querySelectorAll('[data-view-page]').forEach((node) => { node.hidden = !pages.has(node.dataset.viewPage); });
  document.querySelectorAll('[data-view-pages]').forEach((node) => { node.hidden = !node.dataset.viewPages.split(/\s+/).some((page) => pages.has(page)); });
  document.querySelectorAll('[data-public-field]').forEach((node) => {
    const field = node.dataset.publicField;
    const requiredPage = field === 'published_battle_score' ? 'battle_scores' : field === 'published_round_score' ? 'round_scores' : ['overall_standing', 'total_score'].includes(field) ? 'standings' : null;
    node.hidden = !fields.has(field) || Boolean(requiredPage && !pages.has(requiredPage));
  });
  document.querySelector('#event-name').textContent = event.name || 'Tournament';
  document.querySelector('#event-meta').textContent = [event.eventCode, event.status, event.timezone].filter(Boolean).join(' · ');
  document.querySelector('#data-as-of').textContent = `Data as of ${safeDate(snapshot.dataAsOf)}`;
  document.querySelector('#last-refresh').textContent = `Last refreshed ${safeDate(lastRefreshedAt)}`;
  document.querySelector('#standing-count').textContent = `${snapshot.standings.length} players`;
  const standings = document.querySelector('#standings'); standings.replaceChildren();
  for (const row of snapshot.standings) {
    const tr = document.createElement('tr');
    const battleScores = row.battleScores.length ? row.battleScores.map((item) => score(item.scoreMicrounits)).join(' · ') : '—';
    const roundScores = Array.isArray(row.roundScores) && row.roundScores.length
      ? row.roundScores.map((item) => `Round ${item.roundNumber}: ${score(item.scoreMicrounits)}`).join(' · ')
      : '—';
    for (const value of [row.rank ?? '—', row.displayName ?? '—', row.team ?? '—', row.scoreTotalMicrounits === null ? '—' : score(row.scoreTotalMicrounits), battleScores, roundScores]) {
      const td = document.createElement('td'); td.textContent = String(value); tr.append(td);
    }
    standings.append(tr);
  }
  const schedule = document.querySelector('#schedule'); schedule.replaceChildren();
  for (const item of snapshot.schedule) {
    const li = document.createElement('li'); const time = document.createElement('time');
    time.textContent = [item.startsAt ? safeDate(item.startsAt) : '', item.status || ''].filter(Boolean).join(' · ');
    const title = document.createElement('strong'); title.textContent = item.title || 'Scheduled event';
    li.append(time, title); if (item.description) { const description = document.createElement('div'); description.className = 'muted'; description.textContent = item.description; li.append(description); } schedule.append(li);
  }
  document.querySelector('#no-schedule').hidden = snapshot.schedule.length !== 0;
  const awards = Array.isArray(snapshot.awards) ? snapshot.awards : [];
  const awardList = document.querySelector('#public-awards'); awardList.replaceChildren();
  for (const award of awards) {
    const li = document.createElement('li'); const title = document.createElement('strong'); title.textContent = award.awardName;
    const details = document.createElement('div'); details.className = 'muted';
    details.textContent = [award.description, award.phase, award.scoringNight, award.scope?.replaceAll('_', ' '), award.status ? `Status: ${award.status}` : ''].filter(Boolean).join(' · ');
    li.append(title, details); awardList.append(li);
  }
  document.querySelector('#no-public-awards').hidden = awards.length !== 0;
  const evidence = snapshot.view.evidenceRequirements || null;
  currentEvidencePolicy = evidence;
  evidenceOccurrence.replaceChildren();
  if (evidence?.scope === 'tournament_wide') evidenceOccurrence.add(new Option('Tournament-wide checklist', 'tournament_wide'));
  else if (evidence?.scope === 'per_occurrence_override') {
    evidenceOccurrence.add(new Option('Choose a scheduled game', ''));
    for (const occurrence of evidence.occurrences || []) evidenceOccurrence.add(new Option(`Round ${occurrence.roundNumber} · Game ${occurrence.gameNumber}`, occurrence.gameId));
  }
  evidenceOccurrence.required = evidence?.scope === 'per_occurrence_override';
  updateEvidencePolicyPresentation();
  access.hidden = false; dashboard.hidden = false; refreshButton.disabled = false;
  signoutButton.hidden = source !== 'owner_local_gateway';
  copyReplayInstructionsButton.disabled = !evidence;
  if (liveGatewayAvailable) void loadParticipantChatCapabilities();
  replayInstructions.value = `DWBOT battle evidence submission\nEvent: ${event.eventCode}\n\nNORMAL METHOD\n1. Select “Find allowed battle files and send.” In the folder picker, choose your World of Warships installation folder. The folder location depends on your installation.\n2. The viewer checks the selected event checklist and finds the newest allowed .wowsreplay from replays\\ and/or the newest available python.log from the installation root or profile folder. Required files must be included; Optional files may be skipped; Not collected files are not sent. The viewer does not watch folders or retain the selected computer path.\n3. Either allowed file can be sent on its own, or both can be sent together. A python.log without a replay is retained privately but cannot be matched automatically to a battle; no score values are promoted from that unmatched log.\n4. The secure relay sends selected files to the private Discord intake. Do not post python.log in public tournament chat. You receive a submission reference; check status here or use the private support route in the event rules.\n\nMANUAL VALUES AND SCREENSHOTS\nWhen selected for your event, enter Credits, Ship XP, Free XP, and Base XP separately. These are not interchangeable. The Credits and XP screen shows Credits, Ship XP, and Free XP; Team Score shows Base XP. Provide screenshots when the event checklist requires them. Screenshots are supporting evidence for administrator review.\n\nMODIFIER CALCULATIONS\nIf DWBOT presents a value calculated by removing a modifier from logged components, it must be identified as calculated from available information, not the actual value directly displayed by the game.\n\nWHAT IS SENT\nThe entire selected python.log is sent when allowed and may contain unrelated game-client details. Submit only when comfortable sharing it with tournament administrators. Files are sent to the configured private intake and retained under the event policy.\n\nVIEWER ACCESS\nIf you need a new one-use viewer code, ask the Tournament Administrator or use /dwbot-view in Discord with event_code: ${event.eventCode}. No participant Developer Portal setup or bot token is required.`;
  updateEvidencePolicyPresentation();
  status(snapshotStatusMessage(stale, source, staleReason), stale || source === 'signed_package_snapshot');
}
connectFeedButton?.addEventListener('click', () => {
  if (!liveGatewayAvailable || !eventProfileSelect?.value) return;
  form.hidden = false;
  access.hidden = false;
  access.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelector('#viewer-code')?.focus();
});
function updateEvidencePolicyPresentation() {
  const policy = currentEvidencePolicy;
  const items = evidenceItemsForOccurrence(policy, evidenceOccurrence.value);
  const validPolicy = Boolean(policy && ['tournament_wide', 'per_occurrence_override'].includes(policy.scope));
  evidenceChecklistItems.replaceChildren();
  for (const item of evidenceChecklistEntries(items)) {
    const li = document.createElement('li');
    li.textContent = `${item.label} — ${item.status}`;
    evidenceChecklistItems.append(li);
  }
  const hasOccurrence = validPolicy && (policy.scope !== 'per_occurrence_override' || Boolean(items));
  evidenceChecklistScope.textContent = !validPolicy
    ? 'No event-specific evidence checklist is published for this viewer.'
    : policy.scope === 'tournament_wide'
      ? 'Applies across this tournament.'
      : hasOccurrence ? 'Applies to the selected scheduled game.' : 'Choose the scheduled game occurrence to see its evidence requirements.';
  const anyScreenshotChoice = !validPolicy ? false : policy.scope === 'per_occurrence_override'
    ? (policy.occurrences || []).some((item) => hasScreenshotEvidenceChoice(item.items))
    : hasScreenshotEvidenceChoice(policy?.items);
  screenshotEvidenceCard.hidden = !anyScreenshotChoice;
  updateScreenshotCategoryOptions();
  const replayAllowed = allowsPairedReplayUpload(items);
  chooseReplayButton.disabled = replayUploadInProgress || !replayAllowed;
  evidenceChecklistLimit.hidden = false;
  evidenceChecklistLimit.textContent = !validPolicy
    ? 'No evidence policy is available. Contact the Tournament Administrator before submitting evidence.'
    : !hasOccurrence
      ? 'Select a scheduled game to see its checklist. No evidence can be sent until an occurrence is selected.'
      : replayAllowed
      ? 'Allowed replay and python.log files may be sent separately or together. Required files must be included; Optional files may be skipped. At least one allowed file is needed for this upload. Screenshots use the separate control.'
      : 'Neither replay nor python.log is collected for this selection. Use the separate screenshot control if the checklist allows a screenshot.';
  const instructionBase = replayInstructions.value.split(evidenceInstructionsMarker)[0];
  replayInstructions.value = `${instructionBase}${evidenceInstructionsMarker}${buildEvidencePolicyInstructions(policy, evidenceOccurrence.value)}`;
}
function updateScreenshotCategoryOptions(){
  if(!currentEvidencePolicy||!['tournament_wide','per_occurrence_override'].includes(currentEvidencePolicy.scope)){
    for(const option of screenshotEvidenceKind.options)option.disabled=true;
    screenshotEvidenceSend.disabled=true;
    return;
  }
  const occurrence=currentEvidencePolicy.scope==='per_occurrence_override'
    ? (currentEvidencePolicy.occurrences||[]).find(item=>item.gameId===evidenceOccurrence.value)
    : null;
  const items=currentEvidencePolicy.scope==='tournament_wide'?currentEvidencePolicy.items:(occurrence?.items||[]);
  const byId=new Map(items.map(item=>[item.id,item]));
  for(const option of screenshotEvidenceKind.options){const item=byId.get(option.value);option.disabled=!item||item.status==='not_collected';option.textContent=({personal_score:'Personal Score',team_score:'Team Score (Base XP)',detailed_report:'Detailed Report',credits_xp:'Credits and XP (Credits, Ship XP, Free XP)'})[option.value]+(item?' — '+({required:'Required',optional:'Optional',not_collected:'Not collected'})[item.status]:' — unavailable');}
  const screenshotAllowed=items.some(item=>['personal_score','team_score','detailed_report','credits_xp'].includes(item.id)&&['required','optional'].includes(item.status));
  screenshotEvidenceSend.disabled=!screenshotAllowed||(currentEvidencePolicy.scope==='per_occurrence_override'&&!occurrence);
}
async function loadParticipantChatCapabilities() {
  participantChatEnabled = false; participantChatSend.disabled = true;
  participantSupportEnabled = false; participantSupportSend.disabled = true;
  participantCorrectionEnabled = false; participantCorrectionSend.disabled = true;
  participantRewardEnabled = false; participantRewardSend.disabled = true;
  participantRewardCheck.disabled = true; participantRequiredRewardMetrics = new Set(); participantAllowedRewardMetrics = new Set();
  for (const [metric, input] of Object.entries(participantRewardInputs)) {
    input.required = false; input.disabled = true; input.hidden = true; input.value = '';
    const label = document.querySelector(`label[for="${input.id}"]`); if (label) label.hidden = true;
  }
  participantStatusEnabled = false; participantResultCheck.disabled = true;
  participantChatStatus.textContent = 'Checking participant chat availability…';
  participantSupportStatus.textContent = 'Checking private support availability…';
  participantCorrectionStatus.textContent = 'Checking correction availability…';
  participantRewardStatus.textContent = 'Checking manual value entry availability…';
  participantResultStatus.textContent = 'Checking private submission status availability…';
  try {
    const result = await api('/api/participant-operations/capabilities');
    if (result.readOnlyGateway === true) {
      for (const status of [participantChatStatus, participantSupportStatus, participantCorrectionStatus, participantRewardStatus, participantResultStatus]) {
        if (status) status.textContent = 'This live tournament connection is display-only. Use the event’s Discord server for participant actions.';
      }
      return;
    }
    participantChatEnabled = result.operations.includes('send-tournament-chat');
    participantSupportEnabled = result.operations.includes('submit-support-request');
    participantCorrectionEnabled = result.operations.includes('correct-own-submission-field');
    participantRewardEnabled = result.operations.includes('submit-manual-reward-values');
    participantStatusEnabled = result.operations.includes('get-my-submission-status');
    participantChatSend.disabled = !participantChatEnabled;
    participantChatStatus.textContent = participantChatEnabled
      ? 'Participant chat is available. Messages are sent to the public tournament-chat channel.'
      : 'Participant chat relay is not configured for this event. Use the normal Discord app.';
    participantSupportSend.disabled = !participantSupportEnabled;
    participantSupportStatus.textContent = participantSupportEnabled
      ? 'Private support requests are available. Only tournament administrators can read them.'
      : 'Private support relay is not configured for this event. Use the support route in the event rules.';
    participantCorrectionSend.disabled = !participantCorrectionEnabled;
    participantRewardSend.disabled = !participantRewardEnabled;
    participantRewardCheck.disabled = !participantStatusEnabled;
    participantResultCheck.disabled = !participantStatusEnabled;
    participantCorrectionStatus.textContent = participantCorrectionEnabled
      ? 'Correction requests are available for your own completed, reconciled submissions.'
      : 'Correction relay is not configured for this event. Use the private support route.';
    participantRewardStatus.textContent = participantRewardEnabled
      ? 'Manual value entry is available. Claims are saved separately and remain unverified until reviewed under the event rules.'
      : 'Manual value entry is not available. Use the event’s private support route.';
    participantResultStatus.textContent = participantStatusEnabled
      ? 'Private status lookup is available. It reads your latest owner-local submission result when requested.'
      : 'Private status lookup is not configured for this event. Use the published standings or private support route.';
  } catch {
    participantRewardCheck.disabled = true;
    participantChatStatus.textContent = 'Participant chat relay is unavailable. Use the normal Discord app.';
    participantSupportStatus.textContent = 'Private support relay is unavailable. Use the support route in the event rules.';
    participantCorrectionStatus.textContent = 'Correction relay is unavailable. Use the private support route in the event rules.';
    participantRewardStatus.textContent = 'Manual value entry is unavailable. Use the event’s private support route.';
    participantResultStatus.textContent = 'Private status lookup is unavailable. Use the published standings or private support route.';
  }
}
async function waitForParticipantOperation(requestId, expiresAt) {
  while (Date.now() < expiresAt) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const result = await api('/api/participant-operations/' + encodeURIComponent(requestId));
    if (result.status === 'completed' || result.status === 'cancelled') return result;
    if (result.status === 'declined') return result;
    if (!['waiting_for_owner', 'processing'].includes(result.status)) throw new Error('participant_operation_status_invalid');
  }
  throw new Error('participant_operation_expired');
}
participantChatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = participantChatMessage.value.trim();
  if (!participantChatEnabled) return;
  if (!message || message.length > 500 || /[\u0000-\u001f\u007f]/.test(message) || /<@|@(?:everyone|here)\b/i.test(message)) {
    participantChatStatus.textContent = 'Enter one line of up to 500 characters. Mentions are not allowed.';
    return;
  }
  if (participantChatRetryEnvelope && participantChatRetryEnvelope.payload.message !== message) {
    participantChatStatus.textContent = 'The previous message result is unresolved. Retry the exact same message first, or check tournament chat before starting another one.';
    return;
  }
  participantChatSend.disabled = true;
  participantChatStatus.textContent = 'Sending your message request to the event owner’s DWBOT…';
  try {
    const envelope = participantChatRetryEnvelope || { operationId: 'send-tournament-chat', schemaVersion: 1, idempotencyKey: crypto.randomUUID(), payload: { message } };
    participantChatRetryEnvelope = envelope;
    persistParticipantDraft();
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    participantChatRequestId = receipt.requestId; participantChatCancel.hidden = false;
    participantChatStatus.textContent = 'Waiting for the event owner’s DWBOT to confirm the Discord post…';
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status === 'completed') {
      participantChatMessage.value = '';
      participantChatRetryEnvelope = null;
      persistParticipantDraft();
      participantChatStatus.textContent = 'DWBOT confirmed your message was posted to tournament chat.';
    } else if (completed.status === 'cancelled') {
      participantChatRetryEnvelope = null;
      persistParticipantDraft();
      participantChatStatus.textContent = 'The pending message was cancelled before the owner’s DWBOT began processing it.';
    } else {
      participantChatRetryEnvelope = null;
      persistParticipantDraft();
      participantChatStatus.textContent = 'DWBOT did not post the message. Use the normal Discord app or contact the Tournament Administrator.';
    }
  } catch (error) {
    participantChatStatus.textContent = error.message === 'participant_operation_expired'
      ? 'The owner confirmation timed out. Check tournament chat before retrying, or use the normal Discord app.'
      : 'The message could not be confirmed. Check tournament chat before retrying, or use the normal Discord app.';
  } finally {
    participantChatRequestId = null; participantChatCancel.hidden = true;
    participantChatSend.disabled = !participantChatEnabled;
  }
});
participantChatCancel.addEventListener('click', async () => {
  if (!participantChatRequestId) return;
  participantChatCancel.disabled = true;
  try {
    const result = await api('/api/participant-operations/' + encodeURIComponent(participantChatRequestId) + '/cancel', { method: 'POST', body: '{}' });
    if (result.cancelled) { participantChatRetryEnvelope = null; persistParticipantDraft(); }
    participantChatStatus.textContent = result.cancelled
      ? 'Cancellation confirmed. DWBOT will not post this pending message.'
      : 'DWBOT has already begun processing. Cancellation cannot be guaranteed; wait for the receipt or check tournament chat before retrying.';
  } catch {
    participantChatStatus.textContent = 'Cancellation could not be confirmed. Wait for the receipt and check tournament chat before retrying.';
  } finally { participantChatCancel.disabled = false; }
});
participantSupportForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const category = participantSupportCategory.value;
  const reference = participantSupportReference.value.trim();
  const message = participantSupportMessage.value.trim();
  if (!participantSupportEnabled) return;
  if (!['submission', 'score', 'schedule', 'rules', 'technical', 'other'].includes(category) || reference.length > 100 ||
      !message || message.length > 800 || /[\u0000-\u001f\u007f]/.test(reference + message) || /<@|@(?:everyone|here)\b/i.test(reference + message)) {
    participantSupportStatus.textContent = 'Check the category, optional reference, and message. Mentions are not allowed.';
    return;
  }
  const payload = { category, reference, message };
  if (participantSupportRetryEnvelope && JSON.stringify(participantSupportRetryEnvelope.payload) !== JSON.stringify(payload)) {
    participantSupportStatus.textContent = 'The previous request has an unresolved result. Retry the same request first, or contact the administrator through the event rules.';
    return;
  }
  participantSupportSend.disabled = true;
  participantSupportStatus.textContent = 'Sending your private request to the event owner’s DWBOT…';
  try {
    const envelope = participantSupportRetryEnvelope || { operationId: 'submit-support-request', schemaVersion: 1,
      idempotencyKey: crypto.randomUUID(), payload };
    participantSupportRetryEnvelope = envelope;
    persistParticipantDraft();
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    participantSupportRequestId = receipt.requestId; participantSupportCancel.hidden = false;
    participantSupportStatus.textContent = 'Waiting for the event owner’s DWBOT to confirm private Discord delivery…';
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status === 'completed') {
      participantSupportMessage.value = ''; participantSupportReference.value = ''; participantSupportRetryEnvelope = null; persistParticipantDraft();
      participantSupportStatus.textContent = 'Your private request was delivered to the tournament administrators.';
    } else if (completed.status === 'cancelled') {
      participantSupportRetryEnvelope = null;
      persistParticipantDraft();
      participantSupportStatus.textContent = 'The pending request was cancelled before the owner’s DWBOT began processing it.';
    } else {
      participantSupportRetryEnvelope = null;
      persistParticipantDraft();
      participantSupportStatus.textContent = 'DWBOT could not deliver the request. Use the support route in the event rules.';
    }
  } catch {
    participantSupportStatus.textContent = 'Delivery could not be confirmed. Check with the tournament administrators before retrying.';
  } finally {
    participantSupportRequestId = null; participantSupportCancel.hidden = true;
    participantSupportSend.disabled = !participantSupportEnabled;
  }
});
participantSupportCancel.addEventListener('click', async () => {
  if (!participantSupportRequestId) return;
  participantSupportCancel.disabled = true;
  try {
    const result = await api('/api/participant-operations/' + encodeURIComponent(participantSupportRequestId) + '/cancel', { method: 'POST', body: '{}' });
    if (result.cancelled) { participantSupportRetryEnvelope = null; persistParticipantDraft(); }
    participantSupportStatus.textContent = result.cancelled
      ? 'Cancellation confirmed. DWBOT will not send this pending request.'
      : 'DWBOT has already begun processing. Cancellation cannot be guaranteed; wait for the delivery receipt before retrying.';
  } catch {
    participantSupportStatus.textContent = 'Cancellation could not be confirmed. Wait for the receipt and contact the administrators through the event rules if needed.';
  } finally { participantSupportCancel.disabled = false; }
});
function renderActiveScoring(activeScoring) {
  participantActiveScoring.textContent = activeScoring
    ? `Scheduled scoring night ${activeScoring.scoringNightKey}: ${activeScoring.metricLabel} · ${activeScoring.formulaFamily.replaceAll('_',' ')} · scoring version ${activeScoring.formulaVersion}. This is the configured formula; your score is shown separately below.`
    : 'The organizer has not assigned this submission to a confirmed scoring night yet. Contact the Tournament Administrator if you believe this is incorrect.';
}
function renderParticipantStatus(value) {
  const submissionStates = {
    received: 'Received', queued: 'Queued for processing', processing: 'Processing', review_required: 'Waiting for review',
    completed: 'Completed', failed: 'Processing failed', cancelled: 'Cancelled',
  };
  const resultStates = {
    not_ready: 'Result is not ready yet', incomplete: 'Result is incomplete', conflicted: 'Result has conflicting fields',
    review_required: 'Result needs review', complete: 'Result is complete', corrected: 'Result includes a recorded correction',
  };
  participantResultDetails.hidden = false;
  participantResultSummary.textContent = `Submission ${submissionStates[value.submissionStatus] || 'Status unavailable'} · ${resultStates[value.resultStatus] || 'Result status unavailable'} · received ${safeDate(value.receivedAt)}`;
  renderActiveScoring(value.activeScoring);
  if (value.score?.status === 'current' && Number.isSafeInteger(value.score.totalMicrounits)) {
    participantResultScore.textContent = `Current stored score: ${score(value.score.totalMicrounits)} · calculated ${safeDate(value.score.calculatedAt)}`;
  } else if (value.score?.status === 'needs_review') {
    participantResultScore.textContent = `Score is awaiting review. The last stored calculation was ${safeDate(value.score.calculatedAt)} and is not shown as current.`;
  } else {
    participantResultScore.textContent = 'No current score calculation is available yet.';
  }
  const labels = { result: 'Battle result', player: 'Player', map: 'Map', mode: 'Mode', battleStart: 'Battle start', credits: 'Credits', freeXp: 'Free XP', damage: 'Damage', xp: 'XP', kills: 'Kills' };
  participantResultFields.replaceChildren();
  for (const field of Array.isArray(value.fields) ? value.fields : []) {
    if (!labels[field.fieldName]) continue;
    const row = document.createElement('p');
    const name = document.createElement('strong'); name.textContent = `${labels[field.fieldName]}: `;
    const displayed = field.value === null || field.value === undefined ? 'Not available' : String(field.value);
    const state = field.reviewState === 'human_reviewed' ? 'Corrected' : field.reviewState === 'populated' ? 'Selected' : `Needs review (${field.reviewState})`;
    const valueNode = document.createElement('span'); valueNode.textContent = `${displayed} · ${state}`;
    row.append(name, valueNode); participantResultFields.append(row);
  }
}
function setManualRewardPolicy(requiredMetrics, allowedMetrics, definitions = [], pythonLogCandidates = []) {
  participantRequiredRewardMetrics = new Set(requiredMetrics);
  participantAllowedRewardMetrics = new Set(allowedMetrics);
  participantManualMetricDefinitions = Array.isArray(definitions) ? definitions : [];
  participantManualMetricFields.replaceChildren(); participantDynamicMetricInputs.clear();
  const labels = { credits: 'Credits', ship_xp: 'Ship XP', freeXp: 'Free XP', base_xp: 'Base XP' };
  for (const definition of participantManualMetricDefinitions) labels[definition.id] = definition.label;
  participantLogCandidates.replaceChildren();
  const logCandidateLabels = { credits: 'Credits', ship_xp: 'Ship XP', freeXp: 'Free XP' };
  const visibleCandidates = Array.isArray(pythonLogCandidates) ? pythonLogCandidates.filter((candidate) =>
    logCandidateLabels[candidate?.fieldCode] && participantAllowedRewardMetrics.has(candidate.fieldCode)) : [];
  if (!visibleCandidates.length) {
    const empty = document.createElement('li'); empty.textContent = 'No host-allowed Credits, Ship XP, or Free XP candidate is available from python.log. Enter each required value from its stated game screen.';
    participantLogCandidates.append(empty);
  }
  for (const candidate of visibleCandidates) {
    const row = document.createElement('li');
    const mapped = candidate.status === 'mapped' && Number.isSafeInteger(candidate.value) && candidate.value >= 0;
    row.textContent = mapped
      ? `${logCandidateLabels[candidate.fieldCode]}: ${candidate.value.toLocaleString()} · log candidate; check before use`
      : `${logCandidateLabels[candidate.fieldCode]}: no usable mapped value (${candidate.status}) · enter manually if required`;
    participantLogCandidates.append(row);
    const input = participantRewardInputs[candidate.fieldCode];
    if (mapped && input && participantAllowedRewardMetrics.has(candidate.fieldCode) && !input.value) input.value = String(candidate.value);
  }
  participantRewardAcknowledge.checked = false;
  participantRewardAcknowledge.disabled = false;
  for (const [metric, input] of Object.entries(participantRewardInputs)) {
    const allowed = participantAllowedRewardMetrics.has(metric);
    input.disabled = !allowed; input.hidden = !allowed;
    input.required = participantRequiredRewardMetrics.has(metric);
    const label = document.querySelector(`label[for="${input.id}"]`); if (label) label.hidden = !allowed;
  }
  for (const definition of participantManualMetricDefinitions) {
    if (Object.hasOwn(participantRewardInputs, definition.id)) continue;
    const group = document.createElement('fieldset'); group.className = 'manual-metric-field';
    const legend = document.createElement('legend'); legend.textContent = `${definition.label} (${definition.unit.replaceAll('_',' ')})`; group.append(legend);
    const required = participantRequiredRewardMetrics.has(definition.id);
    const makeInput = (suffix, labelText, min, step) => {
      const label = document.createElement('label');
      const input = document.createElement('input'); input.type = 'number'; input.min = String(min); input.step = String(step); input.inputMode = step === 1 ? 'numeric' : 'decimal';
      input.required = required; input.dataset.metricCode = definition.id; input.dataset.valuePart = suffix;
      label.textContent = labelText; label.append(input); group.append(label); return input;
    };
    if (definition.valueShape === 'pair') {
      const earned = makeInput('earned','Earned points',0,1); const total = makeInput('total','Total points',0,1);
      participantDynamicMetricInputs.set(definition.id,{definition,inputs:[earned,total]});
    } else {
      const min = definition.valueShape === 'signed_integer' ? -1000000000 : 0;
      const step = definition.valueShape === 'decimal' ? 0.01 : 1;
      const input = makeInput('value',definition.valueShape === 'decimal' ? 'Value' : 'Count or value',min,step);
      participantDynamicMetricInputs.set(definition.id,{definition,inputs:[input]});
    }
    participantManualMetricFields.append(group);
  }
  const requiredNames = [...participantRequiredRewardMetrics].map((metric) => labels[metric] || metric.replaceAll('_',' '));
  const unavailableNames = [...Object.keys(participantRewardInputs), ...participantManualMetricDefinitions.map((item)=>item.id)]
    .filter((metric) => !participantAllowedRewardMetrics.has(metric)).map((metric) => labels[metric] || metric.replaceAll('_',' '));
  const requiredText = requiredNames.length ? `Required values still missing: ${requiredNames.join(', ')}.` : 'No required manual value is missing.';
  const unavailableText = unavailableNames.length ? ` Not collected for this event: ${unavailableNames.join(', ')}.` : '';
  participantRewardRequirements.textContent = `${requiredText}${unavailableText} Optional allowed values may also be reported. Ship XP is separate from Base XP and Free XP, and is supplemental only; it never substitutes for a score field.`;
}
participantRewardSubmission.addEventListener('input', () => {
  participantActiveScoring.textContent = 'Check this submission to load its confirmed scoring night and formula.';
  participantRequiredRewardMetrics = new Set();
  participantAllowedRewardMetrics = new Set();
  participantManualMetricDefinitions = [];
  participantManualMetricFields.replaceChildren(); participantDynamicMetricInputs.clear();
  participantLogCandidates.replaceChildren();
  const pendingCandidates = document.createElement('li'); pendingCandidates.textContent = 'Check your submission to see whether the log contains usable values.';
  participantLogCandidates.append(pendingCandidates);
  participantRewardAcknowledge.checked = false; participantRewardAcknowledge.disabled = true;
  for (const [metric, input] of Object.entries(participantRewardInputs)) {
    input.required = false; input.disabled = true; input.hidden = true; input.value = '';
    const label = document.querySelector(`label[for="${input.id}"]`); if (label) label.hidden = true;
  }
  participantRewardRequirements.textContent = 'Check this submission to load the host-required values that remain missing.';
});
participantResultSubmission.addEventListener('input', () => {
  participantResultDetails.hidden = true;
  participantResultSummary.textContent = ''; participantResultScore.textContent = ''; participantResultFields.replaceChildren();
  participantActiveScoring.textContent = 'Check this submission to load its confirmed scoring night and formula.';
});
participantRewardCheck.addEventListener('click', async () => {
  const submissionId = participantRewardSubmission.value.trim();
  if (!participantStatusEnabled || !/^[A-Za-z0-9_-]{1,80}$/.test(submissionId)) {
    participantRewardStatus.textContent = 'Enter the submission reference from your DWBOT replay receipt.';
    return;
  }
  participantRewardCheck.disabled = true;
  participantRewardStatus.textContent = 'Checking your current result against the host’s required score fields…';
  try {
    const envelope = { operationId: 'get-my-submission-status', schemaVersion: 1, idempotencyKey: crypto.randomUUID(), payload: { submissionId } };
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status !== 'completed' || !completed.result) throw new Error('claim_requirements_unavailable');
    renderActiveScoring(completed.result.activeScoring);
    setManualRewardPolicy(completed.result.requiredManualMetrics || [], completed.result.allowedManualMetrics || [], completed.result.manualMetricDefinitions || [], completed.result.pythonLogCandidates || []);
    participantRewardStatus.textContent = 'Host-required entries and available log candidates are loaded. Review the candidates, confirm the form, and enter any required values still missing; submitted values remain unverified claims for administrator review.';
  } catch {
    participantActiveScoring.textContent = 'The scoring night could not be confirmed for this submission. Contact the Tournament Administrator.';
    participantRewardRequirements.textContent = 'The current host requirements could not be checked. Contact the Tournament Administrator before submitting values.';
    participantRewardStatus.textContent = 'Requirements could not be confirmed for this submission.';
  } finally { participantRewardCheck.disabled = !participantStatusEnabled; }
});
participantResultForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submissionId = participantResultSubmission.value.trim();
  if (!participantStatusEnabled || !/^[A-Za-z0-9_-]{1,80}$/.test(submissionId)) {
    participantResultStatus.textContent = 'Enter the submission reference from your DWBOT replay receipt.';
    return;
  }
  participantResultCheck.disabled = true; participantResultDetails.hidden = true;
  participantActiveScoring.textContent = 'Checking the confirmed scoring night and formula…';
  participantResultStatus.textContent = 'Requesting your current status privately from the event owner’s DWBOT…';
  try {
    const envelope = { operationId: 'get-my-submission-status', schemaVersion: 1, idempotencyKey: crypto.randomUUID(), payload: { submissionId } };
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status === 'completed' && completed.result) {
      renderParticipantStatus(completed.result);
      participantResultStatus.textContent = 'Your private submission status is current as returned by the event owner’s DWBOT.';
    } else if (completed.status === 'declined' && completed.result?.reasonCode === 'not_authorized') {
      participantResultStatus.textContent = 'That submission could not be found in your active event results. Check the reference or use private support.';
    } else {
      participantResultStatus.textContent = 'DWBOT could not retrieve this submission status. Use the published standings or private support route.';
    }
  } catch (error) {
    participantResultStatus.textContent = error.message === 'participant_operation_expired'
      ? 'The owner’s DWBOT did not respond before the lookup expired. Try again or use private support.'
      : 'The private lookup could not be confirmed. Try again or use private support.';
  } finally { participantResultCheck.disabled = !participantStatusEnabled; }
});
participantRewardForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submissionId = participantRewardSubmission.value.trim();
  const reason = participantRewardReason.value.trim();
  const values = {};
  for (const [metric, input] of Object.entries(participantRewardInputs)) {
    if (!participantAllowedRewardMetrics.has(metric)) continue;
    const raw = input.value.trim();
    if (!raw) continue;
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
      participantRewardStatus.textContent = 'Enter a non-negative whole number for each value, or leave that value blank.';
      return;
    }
    values[metric] = Number(raw);
  }
  for (const [metric, entry] of participantDynamicMetricInputs) {
    if (!participantAllowedRewardMetrics.has(metric)) continue;
    const raw = entry.inputs.map((input) => input.value.trim());
    if (entry.definition.valueShape === 'pair') {
      if (raw.every((part) => !part)) continue;
      if (raw.some((part) => !/^\d+$/.test(part)) || raw.some((part) => !Number.isSafeInteger(Number(part)))) {
        participantRewardStatus.textContent = `Enter both whole-number components for ${entry.definition.label}.`;
        return;
      }
      const value = { earned: Number(raw[0]), total: Number(raw[1]) };
      if (value.earned > value.total) { participantRewardStatus.textContent = `${entry.definition.label}: earned points cannot exceed total points.`; return; }
      values[metric] = value;
      continue;
    }
    if (!raw[0]) continue;
    const pattern = entry.definition.valueShape === 'signed_integer' ? /^-?\d+$/ : entry.definition.valueShape === 'decimal' ? /^\d+(?:\.\d+)?$/ : /^\d+$/;
    const number = Number(raw[0]);
    if (!pattern.test(raw[0]) || !Number.isFinite(number) || (entry.definition.valueShape !== 'signed_integer' && number < 0) ||
        (entry.definition.valueShape !== 'decimal' && !Number.isSafeInteger(number))) {
      participantRewardStatus.textContent = `Enter a valid ${entry.definition.valueShape === 'decimal' ? 'decimal' : 'whole-number'} value for ${entry.definition.label}.`;
      return;
    }
    values[metric] = number;
  }
  if (!participantRewardEnabled || participantRewardAcknowledge.disabled || !participantRewardAcknowledge.checked || !/^[A-Za-z0-9_-]{1,100}$/.test(submissionId) || Object.keys(values).length === 0 ||
      !reason || reason.length > 500 || /[\u0000-\u001f\u007f]/.test(reason) || /<@|@(?:everyone|here)\b/i.test(reason)) {
    participantRewardStatus.textContent = !participantRewardAcknowledge.checked
      ? 'Review the displayed candidates and required fields, then confirm before sending values.'
      : 'Enter your submission reference, at least one value, and a short explanation. Mentions are not allowed.';
    return;
  }
  if ([...participantRequiredRewardMetrics].some((metric) => !Object.hasOwn(values, metric))) {
    participantRewardStatus.textContent = 'Enter every value marked as required by the host before sending.';
    return;
  }
  const payload = { submissionId, values, reason, sourceReviewAcknowledged: true };
  if (participantRewardRetryEnvelope && JSON.stringify(participantRewardRetryEnvelope.payload) !== JSON.stringify(payload)) {
    participantRewardStatus.textContent = 'The previous result is unresolved. Retry the exact same values first, or use private support.';
    return;
  }
  participantRewardSend.disabled = true;
  participantRewardStatus.textContent = 'Sending your values to the event owner’s DWBOT…';
  try {
    const envelope = participantRewardRetryEnvelope || { operationId: 'submit-manual-reward-values', schemaVersion: 1,
      idempotencyKey: crypto.randomUUID(), payload };
    participantRewardRetryEnvelope = envelope;
    persistParticipantDraft();
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    participantRewardRequestId = receipt.requestId; participantRewardCancel.hidden = false;
    participantRewardStatus.textContent = 'Waiting for the owner’s DWBOT to save your participant-entered claims…';
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status === 'completed' && completed.result?.claimsRecorded === true && completed.result.valuesRemainUnverified === true) {
      participantRewardRetryEnvelope = null;
      for (const input of Object.values(participantRewardInputs)) input.value = '';
      for (const entry of participantDynamicMetricInputs.values()) for (const input of entry.inputs) input.value = '';
      participantRewardReason.value = '';
      participantRewardAcknowledge.checked = false;
      persistParticipantDraft();
      participantRewardStatus.textContent = 'Saved as unverified participant-entered claims. Required screenshots, if any, remain separate and still need submission.';
    } else if (completed.status === 'cancelled') {
      participantRewardRetryEnvelope = null;
      persistParticipantDraft();
      participantRewardStatus.textContent = 'The pending request was cancelled before DWBOT saved the claims.';
    } else {
      participantRewardRetryEnvelope = null;
      persistParticipantDraft();
      participantRewardStatus.textContent = completed.result?.reasonCode === 'not_authorized'
        ? 'That submission reference is not available to your participant account.'
        : 'DWBOT could not save these values. Check the submission reference or use private support.';
    }
  } catch (error) {
    participantRewardStatus.textContent = error.message === 'participant_operation_expired'
      ? 'The owner confirmation timed out. Retry the same values or contact the Tournament Administrator.'
      : 'The claims could not be confirmed. Retry the same values or contact the Tournament Administrator.';
  } finally {
    participantRewardRequestId = null; participantRewardCancel.hidden = true;
    participantRewardSend.disabled = !participantRewardEnabled;
  }
});
participantRewardCancel.addEventListener('click', async () => {
  if (!participantRewardRequestId) return;
  participantRewardCancel.disabled = true;
  try {
    const result = await api('/api/participant-operations/' + encodeURIComponent(participantRewardRequestId) + '/cancel', { method: 'POST', body: '{}' });
    if (result.cancelled) { participantRewardRetryEnvelope = null; persistParticipantDraft(); }
    participantRewardStatus.textContent = result.cancelled
      ? 'Cancellation confirmed. DWBOT will not save this pending claim request.'
      : 'DWBOT has already begun processing. Cancellation cannot be guaranteed; wait for the receipt before retrying.';
  } catch { participantRewardStatus.textContent = 'Cancellation could not be confirmed. Wait for the receipt before retrying.'; }
  finally { participantRewardCancel.disabled = false; }
});
participantCorrectionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submissionId = participantCorrectionSubmission.value.trim();
  const fieldName = participantCorrectionField.value;
  const rawValue = participantCorrectionValue.value.trim();
  const reason = participantCorrectionReason.value.trim();
  if (!participantCorrectionEnabled) return;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(submissionId) || reason.length < 1 || reason.length > 500 ||
      /[\u0000-\u001f\u007f]/.test(reason) || /<@|@(?:everyone|here)\b/i.test(reason)) {
    participantCorrectionStatus.textContent = 'Enter your submission reference and a short reason. Mentions are not allowed.';
    return;
  }
  const numericFields = new Set(['credits', 'freeXp', 'damage', 'xp', 'kills']);
  let correctedValue = rawValue;
  if (numericFields.has(fieldName)) {
    if (!/^\d+$/.test(rawValue) || !Number.isSafeInteger(Number(rawValue))) {
      participantCorrectionStatus.textContent = 'Enter a whole-number value for credits, free XP, damage, XP, or kills.';
      return;
    }
    correctedValue = Number(rawValue);
  } else if (!rawValue || rawValue.length > 500 || /[\u0000-\u001f\u007f]/.test(rawValue) || /<@|@(?:everyone|here)\b/i.test(rawValue)) {
    participantCorrectionStatus.textContent = 'Enter a valid field value without control characters or mentions.';
    return;
  }
  const payload = { submissionId, fieldName, correctedValue, reason };
  if (participantCorrectionRetryEnvelope && JSON.stringify(participantCorrectionRetryEnvelope.payload) !== JSON.stringify(payload)) {
    participantCorrectionStatus.textContent = 'The previous result is unresolved. Retry the exact same correction first, or use private support.';
    return;
  }
  participantCorrectionSend.disabled = true;
  participantCorrectionStatus.textContent = 'Sending your correction request to the event owner’s DWBOT…';
  try {
    const envelope = participantCorrectionRetryEnvelope || {
      operationId: 'correct-own-submission-field', schemaVersion: 1, idempotencyKey: crypto.randomUUID(), payload,
    };
    participantCorrectionRetryEnvelope = envelope;
    persistParticipantDraft();
    const receipt = await api('/api/participant-operations', { method: 'POST', body: JSON.stringify(envelope) });
    participantCorrectionRequestId = receipt.requestId; participantCorrectionCancel.hidden = false;
    participantCorrectionStatus.textContent = 'Waiting for the owner’s DWBOT to verify and record the correction…';
    const completed = await waitForParticipantOperation(receipt.requestId, receipt.expiresAt);
    if (completed.status === 'completed' && completed.result?.correctionRecorded === true) {
      participantCorrectionRetryEnvelope = null;
      participantCorrectionSubmission.value = ''; participantCorrectionValue.value = ''; participantCorrectionReason.value = '';
      persistParticipantDraft();
      participantCorrectionStatus.textContent = 'DWBOT recorded your correction and kept the original evidence. Published standings may need administrator scoring review and refresh before they reflect the change.';
    } else if (completed.status === 'cancelled') {
      participantCorrectionRetryEnvelope = null;
      persistParticipantDraft();
      participantCorrectionStatus.textContent = 'The pending correction was cancelled before the owner’s DWBOT began processing it.';
    } else {
      participantCorrectionRetryEnvelope = null;
      persistParticipantDraft();
      participantCorrectionStatus.textContent = 'DWBOT could not apply the correction. The submission may not be yours or may not have a completed reconciled result. Contact the Tournament Administrator through private support.';
    }
  } catch (error) {
    participantCorrectionStatus.textContent = error.message === 'participant_operation_expired'
      ? 'The owner confirmation timed out. Retry the same correction or contact the Tournament Administrator through private support.'
      : 'The correction could not be confirmed. Retry the same correction or contact the Tournament Administrator through private support.';
  } finally {
    participantCorrectionRequestId = null; participantCorrectionCancel.hidden = true;
    participantCorrectionSend.disabled = !participantCorrectionEnabled;
  }
});
participantCorrectionCancel.addEventListener('click', async () => {
  if (!participantCorrectionRequestId) return;
  participantCorrectionCancel.disabled = true;
  try {
    const result = await api('/api/participant-operations/' + encodeURIComponent(participantCorrectionRequestId) + '/cancel', { method: 'POST', body: '{}' });
    if (result.cancelled) { participantCorrectionRetryEnvelope = null; persistParticipantDraft(); }
    participantCorrectionStatus.textContent = result.cancelled
      ? 'Cancellation confirmed. DWBOT will not record this pending correction.'
      : 'DWBOT has already begun processing. Cancellation cannot be guaranteed; wait for the receipt before retrying.';
  } catch {
    participantCorrectionStatus.textContent = 'Cancellation could not be confirmed. Wait for the receipt before retrying.';
  } finally { participantCorrectionCancel.disabled = false; }
});
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); return true; }
  catch {
    replayInstructions.value = value; replayInstructions.hidden = false;
    replayInstructions.focus(); replayInstructions.select();
    return document.execCommand('copy');
  }
}
copyReplayInstructionsButton.addEventListener('click', async () => {
  const copied = await copyText(replayInstructions.value);
  replayStatus.textContent = copied ? 'Battle evidence instructions copied. The allowed files are sent with the button above.' : 'Select and copy the instructions shown below.';
});
copyReplayReceiptButton.addEventListener('click', async () => {
  if (!lastReplayReceipt) return;
  const receiptText = `DWBOT replay submission receipt\nEvent: ${currentEvent}\nSubmission: ${lastReplayReceipt.submissionId}\nStatus: Sent to DWBOT for local processing\nFile: ${lastReplayReceipt.filename}\nReceived: ${safeDate(lastReplayReceipt.receivedAt)}\n\nThe event owner’s DWBOT installation will verify player identity and process the replay. Check the published tournament standings for approved results.`;
  const copied = await copyText(receiptText);
  replayStatus.textContent = copied ? 'Submission receipt copied.' : 'Select and copy the receipt text shown below.';
});
function activeBattleEvidenceItems() { return evidenceItemsForOccurrence(currentEvidencePolicy, evidenceOccurrence.value); }
function battleEvidenceStatuses(items) {
  return Object.fromEntries(['replay', 'python_log'].map((id) => [id, items?.find((item) => item?.id === id)?.status || 'not_collected']));
}
function chooseOneFile(input) {
  return new Promise((resolve) => {
    input.value = '';
    input.addEventListener('change', () => resolve(input.files?.[0] || null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}
async function selectFilesManually(items) {
  const statuses = battleEvidenceStatuses(items);
  let replay = null; let log = null;
  if (['required', 'optional'].includes(statuses.replay)) {
    replay = await chooseOneFile(replayFileInput);
    if (!replay && statuses.replay === 'required') throw new Error('required_replay_missing');
  }
  if (['required', 'optional'].includes(statuses.python_log)) {
    log = await chooseOneFile(pythonLogFileInput);
    if (!log && statuses.python_log === 'required') throw new Error('required_python_log_missing');
  }
  return { replay, log, logSourcePath: battleLogSourcePathSelect.value };
}
async function sendReplayAndLog(replayFile, logFile, sourcePath = 'profile/python.log', retry = null) {
  if (replayUploadInProgress) return;
  const items = activeBattleEvidenceItems();
  const statuses = battleEvidenceStatuses(items);
  if (replayFile && !['required', 'optional'].includes(statuses.replay)) { replayStatus.textContent = 'The selected event checklist does not collect a replay file.'; updateEvidencePolicyPresentation(); return; }
  if (logFile && !['required', 'optional'].includes(statuses.python_log)) { replayStatus.textContent = 'The selected event checklist does not collect python.log.'; updateEvidencePolicyPresentation(); return; }
  if (!replayFile && statuses.replay === 'required') { replayStatus.textContent = 'The event checklist requires a replay file.'; updateEvidencePolicyPresentation(); return; }
  if (!logFile && statuses.python_log === 'required') { replayStatus.textContent = 'The event checklist requires python.log.'; updateEvidencePolicyPresentation(); return; }
  if (!replayFile && !logFile) { replayStatus.textContent = 'Choose at least one allowed file. Required files must be included.'; updateEvidencePolicyPresentation(); return; }
  if (logFile && !['python.log', 'profile/python.log'].includes(sourcePath)) { replayStatus.textContent = 'Choose the correct python.log location before sending.'; updateEvidencePolicyPresentation(); return; }
  if (replayFile && (!replayFile.name.toLowerCase().endsWith('.wowsreplay') || replayFile.size < 5 || replayFile.size > 64 * 1024 * 1024)) {
    replayStatus.textContent = 'Choose a valid .wowsreplay file within the 64 MiB upload limit.'; updateEvidencePolicyPresentation(); return;
  }
  if (logFile && (logFile.name.toLowerCase() !== 'python.log' || logFile.size < 1 || logFile.size > 16 * 1024 * 1024)) {
    replayStatus.textContent = 'Choose the World of Warships profile\\python.log file within the 16 MiB upload limit.'; updateEvidencePolicyPresentation(); return;
  }
  const gameId=currentEvidencePolicy?.scope==='per_occurrence_override'?evidenceOccurrence.value:null;
  if(currentEvidencePolicy?.scope==='per_occurrence_override'&&!gameId){replayStatus.textContent='Choose a scheduled game occurrence first.';updateEvidencePolicyPresentation();return;}
  if (retry?.gameId && retry.gameId !== gameId) { replayStatus.textContent = 'The saved files belong to a different scheduled game. Choose the matching game occurrence before retrying.'; updateEvidencePolicyPresentation(); return; }
  const submissionId = retry?.submissionId || crypto.randomUUID();
  replayUploadInProgress = true;
  chooseReplayButton.disabled = true;
  if (retrySavedEvidenceButton) retrySavedEvidenceButton.disabled = true;
  if (clearSavedEvidenceButton) clearSavedEvidenceButton.disabled = true;
  if (saveEvidenceForRecovery?.checked) {
    const stored = await savePendingEvidence(currentEvent, { replay: replayFile, log: logFile, logSourcePath: sourcePath, submissionId, gameId });
    if (!stored) participantDraftNotice.textContent = 'This browser could not keep the selected files for recovery. The upload will still be attempted; keep the originals available if you may need to retry.';
    else {
      selectedGameFiles = { replay: replayFile, log: logFile, logSourcePath: sourcePath, submissionId, gameId };
      showSavedEvidenceControls(true);
    }
  }
  chooseReplayButton.disabled = true; copyReplayReceiptButton.hidden = true;
  replayStatus.textContent = `Sending ${[replayFile?.name, logFile ? 'python.log' : null].filter(Boolean).join(' and ')} to the private DWBOT intake…`;
  try {
    const replayBytes = replayFile ? new Uint8Array(await replayFile.arrayBuffer()) : new Uint8Array();
    const logBytes = logFile ? new Uint8Array(await logFile.arrayBuffer()) : new Uint8Array();
    const header = new TextEncoder().encode(JSON.stringify({
      replayFilename: replayFile?.name ?? null, replayLength: replayBytes.length,
      battleLogFilename: logFile ? 'python.log' : null, battleLogLength: logBytes.length,
      battleLogSourcePath: logFile ? sourcePath : null,
      battleLogLastModified: logFile ? (Number.isSafeInteger(logFile.lastModified) ? logFile.lastModified : 0) : null,
      ...(gameId?{gameId}:{}),
    }));
    if (header.length > 4096) throw new Error('invalid_submission_package');
    const packageBytes = new Uint8Array(12 + header.length + replayBytes.length + logBytes.length);
    packageBytes.set(new TextEncoder().encode('DWBEVID2'), 0);
    new DataView(packageBytes.buffer).setUint32(8, header.length, false);
    packageBytes.set(header, 12);
    packageBytes.set(replayBytes, 12 + header.length);
    packageBytes.set(logBytes, 12 + header.length + replayBytes.length);
    const response = await fetch('/api/replay-submissions', {
      method: 'POST', cache: 'no-store', body: packageBytes,
      headers: { 'content-type': 'application/vnd.dwbot.replay-package', 'x-dwbot-viewer-launch-token': launchToken,
        'x-dwbot-idempotency-key': submissionId, ...(gameId?{'x-dwbot-occurrence-id':gameId}:{}) },
    });
    let body = {}; try { body = await response.json(); } catch {}
    if (!response.ok) throw new Error(body.error || 'replay_upload_failed');
    const cleared = await clearPendingEvidence(currentEvent);
    showSavedEvidenceControls(!cleared && saveEvidenceForRecovery?.checked);
    if (cleared) selectedGameFiles = null;
    else if (saveEvidenceForRecovery?.checked && participantDraftNotice) participantDraftNotice.textContent = 'The upload was accepted, but this browser could not delete its saved copy. Use Delete saved files; retrying uses the same request ID.';
    lastReplayReceipt = { ...body, filename: replayFile?.name || 'python.log' };
    participantResultSubmission.value = body.submissionId;
    replayStatus.textContent = `${[replayFile?.name, logFile ? 'python.log' : null].filter(Boolean).join(' and ')} sent to the private intake as separate evidence. A log without a replay cannot be matched automatically; enter required values manually. Follow the checklist for screenshot requirements.`;
    copyReplayReceiptButton.hidden = false;
  } catch (error) {
    replayStatus.textContent = error.message === 'replay_upload_unavailable'
      ? 'Replay upload is not available for this event. Contact the tournament administrator using the support route in the event rules.'
      : 'Replay could not be submitted. Check your connection and viewer session, then try again or use the support route in the event rules.';
  } finally {
    replayUploadInProgress = false;
    if (retrySavedEvidenceButton) retrySavedEvidenceButton.disabled = false;
    if (clearSavedEvidenceButton) clearSavedEvidenceButton.disabled = false;
    updateEvidencePolicyPresentation();
  }
}
function showSavedEvidenceControls(available) {
  if (retrySavedEvidenceButton) retrySavedEvidenceButton.hidden = !available;
  if (clearSavedEvidenceButton) clearSavedEvidenceButton.hidden = !available;
}
async function restorePendingEvidence(eventCode) {
  const saved = await loadPendingEvidence(eventCode);
  if (!saved || currentEvent !== eventCode) return;
  selectedGameFiles = { replay: saved.replay || null, log: saved.log || null, logSourcePath: saved.logSourcePath };
  selectedGameFiles.submissionId = saved.submissionId;
  selectedGameFiles.gameId = saved.gameId;
  if (saved.gameId && [...evidenceOccurrence.options].some((option) => option.value === saved.gameId)) evidenceOccurrence.value = saved.gameId;
  if (saveEvidenceForRecovery) saveEvidenceForRecovery.checked = true;
  showSavedEvidenceControls(true);
  if (participantDraftNotice) participantDraftNotice.textContent = 'Unsent battle files saved in this browser profile were restored. Review the event checklist, then choose Retry saved files to send them. They expire after 24 hours.';
}
retrySavedEvidenceButton?.addEventListener('click', () => {
  if (!selectedGameFiles || !currentEvent) return;
  void sendReplayAndLog(selectedGameFiles.replay, selectedGameFiles.log, selectedGameFiles.logSourcePath, selectedGameFiles);
});
clearSavedEvidenceButton?.addEventListener('click', async () => {
  if (replayUploadInProgress) return;
  const cleared = currentEvent ? await clearPendingEvidence(currentEvent) : false;
  if (!cleared) { if (participantDraftNotice) participantDraftNotice.textContent = 'This browser could not delete the saved files. Clear this browser’s site data or try again.'; return; }
  selectedGameFiles = null;
  showSavedEvidenceControls(false);
  if (participantDraftNotice) participantDraftNotice.textContent = 'Saved battle files were deleted from this browser profile.';
});
async function selectGameFilesFromFolder() {
  if (typeof window.showDirectoryPicker !== 'function') return null;
  const root = await window.showDirectoryPicker({ mode: 'read' });
  const items = activeBattleEvidenceItems(); const statuses = battleEvidenceStatuses(items);
  let replays = null;
  if (['required', 'optional'].includes(statuses.replay)) {
    try { replays = await root.getDirectoryHandle('replays'); }
    catch (error) { if (error.name !== 'NotFoundError') throw error; }
  }
  const logCandidates = [];
  if (['required', 'optional'].includes(statuses.python_log)) for (const candidate of [
    { path: 'python.log', read: () => root.getFileHandle('python.log') },
    { path: 'profile/python.log', read: async () => (await root.getDirectoryHandle('profile')).getFileHandle('python.log') },
  ]) {
    try { logCandidates.push({ path: candidate.path, file: await (await candidate.read()).getFile() }); }
    catch (error) { if (error.name !== 'NotFoundError') throw error; }
  }
  if (!logCandidates.length && statuses.python_log === 'required') throw new Error('python_log_not_found');
  logCandidates.sort((a, b) => b.file.lastModified - a.file.lastModified || (a.path === b.path ? 0 : a.path === 'python.log' ? -1 : 1));
  const selectedLog = logCandidates[0] || null;
  const replayFiles = [];
  if (replays) for await (const [name, handle] of replays.entries()) {
    if (handle.kind === 'file' && name.toLowerCase().endsWith('.wowsreplay')) {
      const file = await handle.getFile();
      replayFiles.push(file);
    }
  }
  replayFiles.sort((a, b) => b.lastModified - a.lastModified || a.name.localeCompare(b.name));
  if (!replayFiles.length && statuses.replay === 'required') throw new Error('replay_not_found');
  if (!replayFiles.length && !selectedLog) throw new Error('no_allowed_battle_file_found');
  return { replay: replayFiles[0] || null, log: selectedLog?.file || null, logSourcePath: selectedLog?.path || battleLogSourcePathSelect.value };
}
chooseReplayButton.addEventListener('click', async () => {
  const items = activeBattleEvidenceItems();
  if (!allowsPairedReplayUpload(items)) return;
  chooseReplayButton.disabled = true;
  try {
    const files = await selectGameFilesFromFolder();
    const selection = files || await selectFilesManually(items);
    if (selection.log) battleLogSourcePathSelect.value = selection.logSourcePath;
    await sendReplayAndLog(selection.replay, selection.log, selection.logSourcePath);
  } catch (error) {
    replayStatus.textContent = error.name === 'AbortError' ? 'Folder selection cancelled.' :
      error.message === 'replay_not_found' ? 'No .wowsreplay file was found in the selected replays folder.' :
      error.message === 'python_log_not_found' ? 'No python.log was found in the installation root or profile folder.' :
      error.message === 'required_replay_missing' ? 'The checklist requires a replay, but none was selected.' :
      error.message === 'required_python_log_missing' ? 'The checklist requires python.log, but none was selected.' :
      'Could not collect the allowed evidence files. Choose your World of Warships installation folder and try again.';
    updateEvidencePolicyPresentation();
  }
});
screenshotEvidenceFile.addEventListener('change', () => { screenshotUploadId = null; });
screenshotEvidenceKind.addEventListener('change', () => { screenshotUploadId = null; });
evidenceOccurrence.addEventListener('change', () => { screenshotUploadId = null; updateEvidencePolicyPresentation(); });
screenshotEvidenceForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = screenshotEvidenceFile.files?.[0];
  const kind = screenshotEvidenceKind.value;
  const gameId=currentEvidencePolicy?.scope==='per_occurrence_override'?evidenceOccurrence.value:null;
  const effectiveItems=currentEvidencePolicy?.scope==='per_occurrence_override'?(currentEvidencePolicy.occurrences||[]).find(item=>item.gameId===gameId)?.items:currentEvidencePolicy?.items;
  const effectiveStatus=effectiveItems?.find(item=>item.id===kind)?.status;
  if (!currentEvent || !file || !screenshotEvidenceAck.checked || (currentEvidencePolicy?.scope==='per_occurrence_override'&&!gameId) || !['required','optional'].includes(effectiveStatus)) { screenshotEvidenceStatus.textContent = 'Choose an enabled occurrence and screenshot category, then acknowledge the private evidence notice.'; return; }
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size < 1 || file.size > 20 * 1024 * 1024) {
    screenshotEvidenceStatus.textContent = 'Choose a PNG or JPEG screenshot no larger than 20 MiB.'; return;
  }
  screenshotEvidenceSend.disabled = true;
  screenshotEvidenceStatus.textContent = 'Validating and sending the original screenshot to the private tournament intake…';
  try {
    screenshotUploadId ||= crypto.randomUUID();
    const response = await fetch('/api/screenshot-evidence', { method: 'POST', cache: 'no-store', body: file,
      headers: { 'content-type': 'application/octet-stream', 'x-dwbot-viewer-launch-token': launchToken,
        'x-dwbot-screenshot-kind': kind, 'x-dwbot-filename': encodeURIComponent(file.name),
        ...(gameId?{'x-dwbot-occurrence-id':gameId}:{}),
        'x-dwbot-media-type': file.type, 'x-dwbot-private-evidence-ack': 'true', 'x-dwbot-idempotency-key': screenshotUploadId } });
    let body = {}; try { body = await response.json(); } catch {}
    if (!response.ok) throw new Error(body.error || 'screenshot_upload_failed');
    if (body.status !== 'forwarded' || body.uploadId !== screenshotUploadId || !/^[a-f0-9]{64}$/.test(body.sha256 || '')) throw new Error('screenshot_upload_receipt_invalid');
    screenshotEvidenceStatus.textContent = `${file.name} was sent to the private intake as ${kind.replaceAll('_', ' ')} evidence. It will be stored on the event owner’s computer for administrator review.`;
    screenshotEvidenceFile.value = ''; screenshotEvidenceAck.checked = false; screenshotUploadId = null;
  } catch (error) {
    screenshotEvidenceStatus.textContent = error.message === 'screenshot_not_allowed' || error.message === 'screenshot_upload_unavailable'
      ? 'This screenshot category is not enabled for the current event checklist. Contact the Tournament Administrator.'
      : error.message === 'request_too_large' ? 'The screenshot is larger than the 20 MiB upload limit.'
        : 'The screenshot could not be submitted. Check your connection and viewer session, then retry or contact the Tournament Administrator privately.';
  } finally { screenshotEvidenceSend.disabled = false; }
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const eventCode = document.querySelector('#event-code').value.trim().toUpperCase();
  const code = document.querySelector('#viewer-code').value.trim();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(eventCode) || !/^[A-Za-z0-9_-]{20,64}$/.test(code) || !launchToken) { status('Enter a valid event code and one-use viewer code.'); return; }
  status('Checking your one-use code…');
  try {
    const body = await api('/api/exchange', { method: 'POST', body: JSON.stringify({ eventCode, code }) });
    currentEvent = body.eventCode; document.querySelector('#viewer-code').value = '';
    restoreParticipantDraft();
    form.hidden = true;
    connectFeedButton.hidden = true;
    if (liveGatewayAvailable) void loadParticipantChatCapabilities();
    if (body.snapshot) render(body.snapshot, body.lastRefreshedAt, body.stale, body.source, body.staleReason);
    else { access.hidden = false; dashboard.hidden = false; refreshButton.disabled = false; signoutButton.hidden = false; status('Code accepted. Select Refresh to load the tournament view.'); }
  } catch { status('That code is invalid, expired, or the owner’s read-only gateway is unavailable. Request a fresh private code from the Tournament Administrator, or use the existing /dwbot-view command through your normal Discord app.'); }
});
let participantSnapshotRefreshInFlight = false;
async function refreshParticipantSnapshot({ background = false } = {}) {
  if (participantSnapshotRefreshInFlight || !currentEvent || dashboard.hidden) return;
  const focused = document.activeElement;
  if (background && focused instanceof Element && focused.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]')) return;
  participantSnapshotRefreshInFlight = true;
  if (!background) {
    refreshButton.disabled = true;
    status(liveGatewayAvailable && !signoutButton.hidden ? 'Refreshing the live tournament view…' : 'Loading the latest update saved on this computer…');
  }
  try {
    const body = await api('/api/snapshot', { signal: AbortSignal.timeout(15_000) });
    render(body.snapshot, body.lastRefreshedAt, body.stale, body.source, body.staleReason);
  } catch (error) {
    if (error?.message === 'viewer_session_expired') {
      resetParticipantSession();
      status('Your live viewer session expired. Ask the Tournament Administrator for a fresh one-use code.');
    } else if (background && liveGatewayAvailable && !signoutButton.hidden) {
      status('The owner connection is unavailable. Your last verified view is still shown; DWBOT will retry automatically.', true);
    } else if (error?.message === 'feed_snapshot_unavailable') {
      status('Live refresh is unavailable. Import the signed file or text shared in Discord to update this viewer.', true);
    } else {
      status('No signed tournament update is saved on this computer yet. Choose a tournament profile, then import the update shared in Discord.');
      if (!liveGatewayAvailable || signoutButton.hidden) refreshButton.disabled = true;
    }
  } finally {
    participantSnapshotRefreshInFlight = false;
    if (currentEvent && !dashboard.hidden) refreshButton.disabled = false;
  }
}
refreshButton.addEventListener('click', () => { void refreshParticipantSnapshot(); });
setInterval(() => {
  if (liveGatewayAvailable && currentEvent && !dashboard.hidden && !signoutButton.hidden && !document.hidden && navigator.onLine) {
    void refreshParticipantSnapshot({ background: true });
  }
}, 30_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && liveGatewayAvailable && currentEvent && !dashboard.hidden && !signoutButton.hidden) {
    void refreshParticipantSnapshot({ background: true });
  }
});
window.addEventListener('online', () => {
  if (liveGatewayAvailable && currentEvent && !dashboard.hidden && !signoutButton.hidden) {
    void refreshParticipantSnapshot({ background: true });
  }
});
function resetParticipantSession() {
  currentEvent = ''; dashboard.hidden = true; access.hidden = false; refreshButton.disabled = true; signoutButton.hidden = true;
  form.hidden = true;
  connectFeedButton.hidden = !liveGatewayAvailable || !eventProfileSelect?.value;
  chooseReplayButton.disabled = true; copyReplayInstructionsButton.disabled = true; copyReplayReceiptButton.hidden = true; lastReplayReceipt = null;
  participantChatEnabled = false; participantChatSend.disabled = true; participantChatMessage.value = '';
  participantChatCancel.hidden = true; participantChatCancel.disabled = false; participantChatRequestId = null;
  participantChatRetryEnvelope = null;
  participantSupportEnabled = false; participantSupportSend.disabled = true; participantSupportMessage.value = ''; participantSupportReference.value = '';
  participantSupportCancel.hidden = true; participantSupportCancel.disabled = false; participantSupportRequestId = null; participantSupportRetryEnvelope = null;
  participantCorrectionEnabled = false; participantCorrectionSend.disabled = true;
  participantCorrectionSubmission.value = ''; participantCorrectionValue.value = ''; participantCorrectionReason.value = '';
  participantCorrectionCancel.hidden = true; participantCorrectionCancel.disabled = false;
  participantCorrectionRequestId = null; participantCorrectionRetryEnvelope = null;
  participantRewardEnabled = false; participantRewardSend.disabled = true;
  participantRewardSubmission.value = ''; participantAllowedRewardMetrics = new Set(); participantRequiredRewardMetrics = new Set();
  for (const [metric, input] of Object.entries(participantRewardInputs)) { input.value = ''; input.required = false; input.disabled = true; input.hidden = true; const label = document.querySelector(`label[for="${input.id}"]`); if (label) label.hidden = true; }
  participantRewardAcknowledge.checked = false; participantRewardAcknowledge.disabled = true; participantLogCandidates.replaceChildren();
  participantRewardReason.value = ''; participantRewardCancel.hidden = true; participantRewardCancel.disabled = false;
  participantRewardRequestId = null; participantRewardRetryEnvelope = null;
  participantStatusEnabled = false; participantResultCheck.disabled = true; participantResultSubmission.value = '';
  participantResultDetails.hidden = true; participantResultSummary.textContent = ''; participantActiveScoring.textContent = ''; participantResultScore.textContent = ''; participantResultFields.replaceChildren();
  participantResultStatus.textContent = 'Sign in to check your submission.';
}
signoutButton.addEventListener('click', async () => {
  let evidenceCleared = true;
  if (currentEvent) { clearParticipantDraft(currentEvent); evidenceCleared = await clearPendingEvidence(currentEvent); }
  selectedGameFiles = null; showSavedEvidenceControls(false);
  try { await api('/api/logout', { method: 'POST', body: '{}' }); } catch {}
  resetParticipantSession();
  status(evidenceCleared
    ? 'Signed out. Your viewer session, private submission result, and saved evidence files were cleared. A public event snapshot may still be displayed when you select that tournament.'
    : 'Signed out, but this browser could not delete saved evidence files. Clear this browser’s site data or reopen the event and use Delete saved files.');
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const editingText = target instanceof Element && target.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]');
  if (event.key === 'Escape' && !editingText && target instanceof Element) {
    const section = target.closest('details[open]');
    if (section) {
      event.preventDefault();
      section.open = false;
      section.querySelector(':scope > summary')?.focus();
    }
    return;
  }
  if (!event.repeat && event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 's') {
    const save = document.querySelector('#reader-save-settings');
    if (save && !save.disabled && save.getClientRects().length) {
      event.preventDefault();
      save.click();
    }
  }
});
