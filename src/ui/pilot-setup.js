import { FOUR_NIGHT_BETA_FORMAT, SINGLE_NIGHT_PILOT_FORMAT } from '../domain/four-night-beta.js';

export function createPilotRuntimeNotice() {
  const usageNote=document.createElement('section');
  usageNote.className='notice';
  usageNote.setAttribute('role','note');
  const usageHeading=document.createElement('strong');
  usageHeading.textContent='Keep DWBOT running throughout the event';
  const usageCopy=document.createElement('p');
  usageCopy.textContent='Leave DWBOT open so participants can use all live features.';
  const settings=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='Startup and uninstall';
  const instructions=document.createElement('p');
  instructions.textContent='AutoStart is off by default. Enable it during installation or open DWBOT after signing in. To uninstall, open Settings > Apps > Installed apps and choose whether to keep tournament data.';
  settings.append(summary,instructions);
  usageNote.append(usageHeading,usageCopy,settings);
  return usageNote;
}

const setupPhases = [
  ['configuration', 'Tournament settings', 'name'],
  ['discord', 'Discord connection', 'token'],
  ['review', 'Review and acceptance', 'review'],
  ['activation', 'Activation', 'start'],
];

export function createPilotProgress(parent, openField) {
  const progress = document.createElement('ol');
  progress.className = 'pilot-progress';
  progress.setAttribute('aria-label', 'Tournament setup stages');
  for (const [phase, label, target] of setupPhases) {
    const item = document.createElement('li');
    item.dataset.phase = phase;
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'button secondary';
    link.textContent = label;
    link.addEventListener('click', () => openField(link.dataset.target || target));
    const state = document.createElement('span');
    state.id = `pilot-stage-${phase}`;
    link.setAttribute('aria-describedby', state.id);
    item.append(link, state);
    progress.append(item);
  }
  const status = document.createElement('p');
  status.id = 'pilot-progress-summary';
  status.setAttribute('role', 'status');
  parent.append(progress, status);
}

export function paintPilotProgress(root, { issues, accepted, workspaceReady, backupReady, busy, saveError }) {
  const issuePhase = (field) => root.querySelector(`#pilot-${CSS.escape(field)}`)?.closest('[data-workflow-phase]')?.dataset.workflowPhase || 'configuration';
  const settingsIssue = issues.find(({ field }) => issuePhase(field) === 'configuration');
  const discordIssue = issues.find(({ field }) => issuePhase(field) === 'discord');
  const reviewIssue = issues.find(({ field }) => issuePhase(field) === 'review');
  const configState = !accepted && settingsIssue ? 'Needs attention' : 'Ready';
  const discordState = accepted ? (workspaceReady ? 'Ready' : 'Pending') : discordIssue ? 'Needs attention' : 'Access confirmed';
  const reviewState = accepted ? 'Accepted' : settingsIssue || discordIssue || saveError ? 'Pending' : reviewIssue ? 'Needs attention' : 'Ready to review';
  const activationState = !backupReady ? 'Local backup pending' : accepted && workspaceReady ? 'Ready to retry' : 'Pending';
  const next = accepted && !backupReady ? ['Check local backup', 'backup', 'activation']
    : accepted ? ['Retry activation', 'start', 'activation']
    : saveError ? ['Resolve save error', 'save-retry', 'configuration']
    : settingsIssue ? [settingsIssue.label, settingsIssue.field, 'configuration']
    : discordIssue ? [discordIssue.label, discordIssue.field, 'discord']
    : !backupReady ? ['Check local backup', 'backup', 'activation']
    : reviewIssue ? [reviewIssue.label, reviewIssue.field, 'review']
    : ['Review and start', 'review', 'review'];

  for (const [index, [phase, , target]] of setupPhases.entries()) {
    const item = root.querySelector(`[data-phase="${phase}"]`);
    item.querySelector('span').textContent = [configState, discordState, reviewState, activationState][index];
    item.querySelector('button').dataset.target = [settingsIssue?.field, discordIssue?.field || 'server', reviewIssue?.field, backupReady ? 'start' : 'backup'][index] || target;
    if (phase === next[2]) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  }
  const status = root.querySelector('#pilot-progress-summary');
  const summary = busy ? 'Working…' : `Next step — ${next[0]}`;
  if (status.textContent !== summary) status.textContent = summary;
  const action = root.querySelector('#pilot-next-action');
  action.textContent = next[0];
  action.dataset.target = next[1];
  action.disabled = busy;
}

export async function mountPilotSetup(options) {
  const {root,request,initialState}=options;
  async function open(state,format) {
    const path=format===FOUR_NIGHT_BETA_FORMAT?'four-night':'one-night';
    history.replaceState(null,'','/organizer/'+path);
    document.body.dataset.tournament=path;
    const module=format===FOUR_NIGHT_BETA_FORMAT
      ? await import('./four-night-organizer.js') : await import('./single-night-organizer.js');
    await module.mountOrganizer({...options,initialState:state,chooseFormat:choose,
      createNext:async()=>{
        const next=await request('/api/setup/pilot/new',{method:'POST',body:'{}'});
        await choose(next);
      }});
  }
  async function choose(initial) {
    const state=initial ?? await request('/api/setup/pilot');
    history.replaceState(null,'','/');
    document.body.dataset.tournament='choose';
    const heading=document.createElement('h1');
    heading.textContent='One-night or four-night tournament?';
    const usageNote=createPilotRuntimeNotice();
    root.replaceChildren(heading);
    const form=document.createElement('form');
    const choices=document.createElement('fieldset');
    heading.id='format-question';
    choices.setAttribute('aria-labelledby',heading.id);
    form.append(choices);
    root.append(form);
    root.append(usageNote);
    for(const [format,label] of [[SINGLE_NIGHT_PILOT_FORMAT,'One night'],[FOUR_NIGHT_BETA_FORMAT,'Four nights']]) {
      const row=document.createElement('label');
      row.className='pilot-check';
      const input=document.createElement('input');
      input.type='radio';input.name='format';input.value=format;input.required=true;
      input.checked=format===(state.draft?.format || SINGLE_NIGHT_PILOT_FORMAT);
      row.append(input,document.createTextNode(label));choices.append(row);
    }
    const next=document.createElement('button');
    next.className='button primary';next.textContent='Continue to setup';form.append(next);
    form.onsubmit=async event=>{
      event.preventDefault();
      if(next.disabled)return;
      const format=new FormData(form).get('format');
      next.disabled=true;choices.disabled=true;
      try {
        const saved=await request('/api/setup/pilot',{method:'POST',body:JSON.stringify({revision:state.revision,draft:{...state.draft,format}})});
        await open(saved,format);
      } catch {
        const status=document.createElement('p');
        status.setAttribute('role','alert');
        status.textContent='Could not confirm whether this setup choice was saved. Reload saved setup and status before trying again.';
        root.append(status);
        const reload=document.createElement('button');
        reload.type='button';reload.className='button secondary';reload.textContent='Reload saved setup and status';
        reload.onclick=()=>location.reload();
        status.append(reload);
      }
    };
  }
  const state=initialState ?? await request('/api/setup/pilot');
  if(state.event || state.accepted || state.draft?.format)
    await open(state,state.draft?.format || SINGLE_NIGHT_PILOT_FORMAT);
  else await choose(state);
}
