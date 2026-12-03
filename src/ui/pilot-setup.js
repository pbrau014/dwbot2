import { FOUR_NIGHT_BETA_FORMAT, SINGLE_NIGHT_PILOT_FORMAT } from '../domain/four-night-beta.js';

export function createPilotRuntimeNotice() {
  const usageNote=document.createElement('section');
  usageNote.className='notice';
  usageNote.setAttribute('role','note');
  const usageHeading=document.createElement('strong');
  usageHeading.textContent='Keep DWBOT running throughout the event';
  const usageCopy=document.createElement('p');
  usageCopy.textContent='Keep DWBOT running throughout the event so participants can use all live features. AutoStart is off by default; enable it during setup if you want it to launch automatically. If AutoStart stays off, open DWBOT after signing in. Uninstall through Settings > Apps > Installed apps; choose whether to keep tournament data.';
  usageNote.append(usageHeading,usageCopy);
  return usageNote;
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
    root.append(usageNote);
    root.append(form);
    for(const [format,label] of [[SINGLE_NIGHT_PILOT_FORMAT,'One night'],[FOUR_NIGHT_BETA_FORMAT,'Four nights']]) {
      const row=document.createElement('label');
      row.className='pilot-check';
      const input=document.createElement('input');
      input.type='radio';input.name='format';input.value=format;input.required=true;
      input.checked=format===(state.draft?.format || SINGLE_NIGHT_PILOT_FORMAT);
      row.append(input,document.createTextNode(label));choices.append(row);
    }
    const next=document.createElement('button');
    next.className='button secondary';next.textContent='Continue';form.append(next);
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
        status.textContent='Could not confirm whether this setup choice was saved. Use “Reload saved setup and status” before trying again.';
        root.append(status);
      }
    };
  }
  const state=initialState ?? await request('/api/setup/pilot');
  if(state.event || state.accepted || state.draft?.format)
    await open(state,state.draft?.format || SINGLE_NIGHT_PILOT_FORMAT);
  else await choose(state);
}
