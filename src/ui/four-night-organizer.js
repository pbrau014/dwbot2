import { createFourNightSchedule } from '../domain/four-night-beta.js';
import { CHANNELS, EVIDENCE, EXTRA_QUESTIONS, KNOWN_MAPS, MODES, READER_QUESTIONS,
  pilotDetailDefault, utcFromLocal, discordTarget, getPilotIssues, localDateTime, pilotOptionAvailable, resolveFourNightSetup, starterRoster } from '../domain/pilot-setup.js';
import { readOrganizerPanelState, writeOrganizerPanelState } from './organizer-panel-state.js';
import { createPilotRuntimeNotice } from './pilot-setup.js';
import { createPilotProgress, paintPilotProgress } from './pilot-setup.js';

const captions = {schedule:'Schedule and games',teams:'Teams and registration',battle:'Battle rules and Training Room',
  scoring:'Scoring',evidence:'Evidence and appeals',discord:'Discord and participant information',review:'Review and start'};
const labels = {registration_method:'Registration',ban_categories:'Ship bans',ship_eligibility:'Eligible ships',allowed_mods:'Mod rules',
  lineup_visibility:'Lineup timing',optional_manual_screenshot_metrics:'Manual metrics',required_score_fields:'Additional score fields',
  evidence_appeal_window:'Appeal deadline',participant_python_log_retention:'Score evidence retention',no_show_restart_faults:'Restart instructions',
  participant_view_pages:'Participant pages',participant_public_fields:'Public information',signed_update_formats:'Update formats',
  signed_update_publish_location:'Sharing location'};
const errorCopy = {
  pilot_revision_changed:'Setup changed in another window. Load its saved review before starting.',
  pilot_discord_access:'Check GhostFace’s access to the selected server.',
  pilot_discord_workspace_conflict:'This installation has a workspace in another server. Select the existing server.',
  pilot_workspace_pending:'Discord setup is pending. Check the organizer, roles, and category, then retry.',
  pilot_activation_pending:'Tournament activation is pending. Check the connection and local backup, then retry.',
  pilot_incomplete:'Complete the highlighted choices before starting.',
  discord_server_name_ambiguous:'More than one server has that name. Enter the server ID.',
  discord_server_name_not_found:'GhostFace cannot find that server. Enter its ID or connect it in Discord.',
};
function node(tag,text,parent) {
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(parent)parent.append(el);
  return el;
}
function button(parent,label,action) {
  const el=node('button',label,parent);
  el.type='button';el.className='button secondary';el.addEventListener('click',action);
  return el;
}

export async function mountOrganizer({ root, request, openAdministration, initialState, chooseFormat, createNext, openApplicationSettings }) {
  const post=(url,body)=>request(url,{method:'POST',body:JSON.stringify(body)});
  let state=initialState;
  let draft=state.draft;

  let expanded=readOrganizerPanelState('dwbot-four-night-organizer-sections',Object.keys(captions));
  let timer, saving, dirty=false, busy=false, saveError=false, foreignRevision=false, accessReady=false;
  let connection='', grantUrl='', startError='', credentialStatus='', serverName='', serverRoles=[];
  function confirmPendingSave(event) {
    if (!dirty && !saving && !saveError) return;
    event.preventDefault();
    event.returnValue = '';
  }
  async function credentials() {
    const result=await request('/api/setup/credentials').catch(()=>null);
    credentialStatus=result?.credentials?.find(c=>c.name==='discord-bot-token')?.status||'unavailable';
  }
  await credentials();

  function openField(id) {
    const target=root.querySelector('#pilot-'+CSS.escape(id));
    const field=target && !target.disabled ? target : root.querySelector('#pilot-review');
    for(let parent=field;parent&&parent!==root;parent=parent.parentElement) if(parent.tagName==='DETAILS') parent.open=true;
    const control=field.matches('section, input, select, textarea, button, summary') ? field : field.querySelector('input, select, textarea, button, summary');
    (control||field).focus();
    field.scrollIntoView({block:'center'});
  }
  function status(text) { const e=root.querySelector('#pilot-save-state'); if(e)e.textContent=text; }
  function mark(structural=false) {
    dirty=true;saveError=false;
    if(structural) render(true);
    else paintSummary();
    status('Saving');
    clearTimeout(timer);
    timer=setTimeout(()=>{void save().catch(()=>{});},500);
  }
  async function save() {
    clearTimeout(timer);
    if(saving) await saving;
    if(!dirty) return;
    const sent=structuredClone(draft);
    const run=post('/api/setup/pilot',{revision:state.revision,draft:sent});
    saving=run;
    dirty=false;status('Saving');
    try {
      state=await run;
      saveError=false;
      if(!dirty) paintSummary();
      status(dirty?'Saving':'Saved');
    } catch(error) {
      dirty=true; saveError=true; foreignRevision=error.message==='pilot_revision_changed';
      status('Couldn’t save · Retry');
      paintSummary();
      throw error;
    } finally { if(saving===run) saving=null; }
  }
  async function flush() {
    do { await save(); } while(dirty||saving);
  }
  async function saveAllAnswers() {
    const defaults=createPilotSetupDefaults();
    for(const key of Object.values(EXTRA_QUESTIONS).flat()) {
      if(!Object.hasOwn(draft.extra,key)&&defaults[key]!==undefined) draft.extra[key]=structuredClone(defaults[key]);
    }
    dirty=true; saveError=false; status('Saving');
    try { await flush(); status('All answers saved'); }
    catch { status('Couldn’t save · Retry'); }
  }
  function control(parent,id,label,value,change,opts={}) {
    const wrap=node('label','',parent);
    wrap.className=opts.type==='checkbox'?'pilot-check':'pilot-field';
    if(opts.type!=='checkbox') {
      const caption=node('span',label,wrap);
      if(opts.required===true) node('span','Required',caption).className='required-label';
    }
    const el=node(opts.options?'select':opts.type==='textarea'?'textarea':'input','',wrap);
    if(id)el.id='pilot-'+id;
    if(opts.required===true)el.required=true;
    if(typeof opts.placeholder==='string')el.placeholder=opts.placeholder;
    if(opts.options) {
      for(const option of opts.options) {
        const [v,title]=Array.isArray(option)?option:[option,option];
        const o=node('option',title,el);o.value=v;
      }
      if(![...el.options].some(o=>o.value===String(value))) {const o=node('option',String(value),el);o.value=value;}
    } else if(el.tagName==='INPUT') el.type=opts.type||'text';
    for(const key of ['min','max','step','maxLength','list']) if(opts[key]!==undefined)el.setAttribute(key,opts[key]);
    if(opts.type==='checkbox') {el.checked=Boolean(value);node('span',label,wrap);}
    else el.value=value??'';
    if(change) el.addEventListener(opts.type==='checkbox'||opts.options?'change':'input',()=>{
      change(opts.type==='checkbox'?el.checked:opts.type==='number'?(el.value===''?null:el.valueAsNumber):el.value);
    });
    return el;
  }
  function field(parent,key,label,opts={}) {
    const element=control(parent,key,label,draft[key],value=>{draft[key]=value;mark(opts.structural);},opts);
    if(['timezone','publish','reader'].includes(key)) {
      const defaults=draft.applicationDefaults;
      const note=node('p','',element.parentElement.parentElement);note.className='help';
      const update=()=>note.textContent=typeof defaults?.[key]==='undefined'
        ? 'This saved tournament predates application defaults; its current value is preserved.'
        : draft[key]===defaults[key] ? 'Using the application default. This tournament can override it.'
          : 'Tournament override. Application defaults apply to future tournaments.';
      update();element.addEventListener('input',update);element.addEventListener('change',update);
    }
    return element;
  }
  function radio(parent,key,label,options) {
    const fieldset=node('fieldset','',parent);fieldset.id='pilot-'+key;node('legend',label,fieldset);
    for(const [value,title] of options) {
      const wrap=node('label','',fieldset);wrap.className='pilot-check';
      const input=node('input','',wrap);input.type='radio';input.name='pilot-'+key;input.id='pilot-choice-'+key+'-'+value;input.checked=draft[key]===value;
      node('span',title,wrap);
      input.addEventListener('change',()=>{
        if(key==='metric') {
          draft.metricSettings[draft.metric]={pool:draft.pool,multiplier:draft.multiplier,tierPower:draft.tierPower};
          Object.assign(draft,draft.metricSettings[value]);
        }
        draft[key]=value;mark(true);
      });
    }
    return fieldset;
  }
  const integer=(min,max)=>({type:'number',min,max,step:1});
  function detail(parent,key,summary=captions[key]) {
    const box=node('details','',parent);box.open=expanded.has(key);box.dataset.section=key;
    if(key==='discord') box.dataset.workflowPhase='discord';
    node('summary',summary,box);
    box.addEventListener('toggle',()=>{
      if(box.open)expanded.add(key); else expanded.delete(key);
      writeOrganizerPanelState('dwbot-four-night-organizer-sections',expanded);
    });
    const body=node('div','',box); body.className='pilot-group';return body;
  }
  function extra(parent,key) {
    if(READER_QUESTIONS.has(key)&&!draft.reader || key==='lineup_visibility'&&!draft.training || key==='ban_categories'&&!draft.bans) return;
    const q=state.catalog.screens.flatMap(s=>s.questions).find(q=>q.id===key);
    if(!q)return;
    const defaults=createPilotSetupDefaults();
    let raw=Object.hasOwn(draft.extra,key)?draft.extra[key]:defaults[key];
    if(q.answerType==='text') {
      if(q.description)node('p',q.description,parent).className='help';
      const missingRequiredAnswer=q.required&&(typeof raw!=='string'||!raw.trim());
      if(missingRequiredAnswer) { raw='text'; draft.extra[key]=raw; }
      control(parent,key,q.prompt||labels[key]||'Details',raw??'',v=>{draft.extra[key]=v;mark();},{type:'textarea',maxLength:q.maxLength||1500,required:q.required});
      if(missingRequiredAnswer) mark();
      return;
    }
    const group=node('fieldset','',parent);group.id='pilot-'+key;node('legend',labels[key],group);
    const selected=q.answerType==='multi'?(raw||[]):raw?[raw]:[];
    const options=q.options.filter(o=>pilotOptionAvailable(key,o) &&
      (key!=='ban_categories'||o.id!=='no_additional_bans') && (key!=='required_score_fields'||!['damage','kills'].includes(o.id)));
    for(const option of options) {
      const wrap=node('label','',group);wrap.className='pilot-check';
      const active=selected.find(x=>x.choiceId===option.id);
      const el=node('input','',wrap); el.type=q.answerType==='multi'?'checkbox':'radio';el.name='pilot-'+key;el.id='pilot-option-'+key+'-'+option.id;el.checked=Boolean(active);
      node('span',option.label,wrap);
      el.addEventListener('change',()=>{
        const value={choiceId:option.id,...(option.requiresDetail?{detail:pilotDetailDefault(key,option.id)}:{})};
        draft.extra[key]=q.answerType==='multi'?(el.checked?[...selected,value]:selected.filter(v=>v.choiceId!==option.id)):value;
        mark(true);
      });
      if(active && option.requiresDetail)control(group,null,'Details',active.detail??pilotDetailDefault(key,option.id),v=>{
        const value={...active,detail:v};
        const current=Object.hasOwn(draft.extra,key)?draft.extra[key]:raw;
        draft.extra[key]=q.answerType==='multi'?current.map(item=>item.choiceId===option.id?value:item):value;mark();
      },{maxLength:1000});
    }
  }
  function createPilotSetupDefaults() {
    return state.controls || {};
  }
  function localTime(iso,zone) { return iso?localDateTime(iso,zone).replace('T',' ')+' '+zone:'Choose a start time'; }
  function gameSummary() {return 'Game 1 · '+draft.map+' · '+draft.mode+' · '+draft.teamSize+'v'+draft.teamSize+' · '+draft.duration+' min · '+(draft.metric==='kills'?'Kills':'Damage');}
  function renderEvent(parent,event) {
    node('h1',event.name,parent);
    node('p',event.status==='active'?'Tournament active':'Tournament '+event.status,parent);
    const administrationStatus=node('p','',parent);administrationStatus.setAttribute('role','status');
    const administration=button(parent,'Open tournament administration',async()=>{
      administration.disabled=true;
      administrationStatus.textContent='';
      try { await openAdministration(event.eventId,event.name||'Four-night Beta'); }
      catch { administrationStatus.textContent='Administration could not open. Reload the event and try again.'; }
      finally { administration.disabled=false; }
    });
    administration.className='button primary';
    if(createNext) {
      const saved=node('details','',parent);node('summary','Set up another tournament',saved);
      const status=node('p','',saved);status.setAttribute('role','status');
      const next=button(saved,'Choose a tournament format',async()=>{
        next.disabled=true;
        try { await createNext(); }
        catch { status.textContent='Could not open another setup. Retry from this page.';next.disabled=false; }
      });
    }
    const delivery=event.delivery || {};
    node('p',delivery.discord?'Discord update '+delivery.discord.version+' · '+delivery.discord.state:'Discord publication pending',parent);
    node('p',delivery.signed?'Signed update '+delivery.signed.version+' exported · '+localTime(delivery.signed.exportedAt,event.timezone):'Signed export pending',parent);
    node('p','Each participant can confirm import in their reader.',parent);
    const game=event.game;
    if(event.nights) {
      const next=event.nights.find(n=>n.status==='planned');
      const open=event.nights.find(n=>n.status==='open');
      if(open || next)node('h2',(open?'Reporting open':'Next match')+' · Night '+(open||next).round+' · '+(open||next).metric,parent);
      for(const night of event.nights) {
        const section=detail(parent,'run-night-'+night.round,'Night '+night.round+' · '+night.metric+' · '+night.status);
        node('p',localTime(night.startsAt,event.timezone)+(night.room?' · '+night.room:''),section);
        const action=(label,url,body)=>{
          const control=button(section,label,async()=>{
            control.disabled=true;
            try {
              await post(url,typeof body==='function'?body():body);
              state=await request('/api/setup/pilot');
              draft=state.draft;
              render();
            } catch {
              node('p','Check the game status and outstanding reviews in Administration.',section);
              control.disabled=false;
            }
          });
        };
        if(event.status==='active') {
          if(night.status==='planned' || night.status==='void' && !event.nights.some(n=>n.round===night.round && n.gameId!==night.gameId && n.status!=='void')) {
            const time=control(section,null,'New start · '+event.timezone,localDateTime(night.startsAt,event.timezone),null,{type:'datetime-local'});
            action(night.status==='void'?'Schedule replacement':'Postpone match','/api/games/'+night.gameId+'/schedule',()=>({operation:night.status==='void'?'replace':'postpone',startsAt:utcFromLocal(time.value,event.timezone)}));
          }
          if(['planned','open','closed'].includes(night.status)) {
            const corrections=detail(section,'change-'+night.gameId,'Match corrections');
            button(corrections,'Void this game',async()=>{
              if(!window.confirm('Void this game and preserve its history? A replacement must be scheduled to score this night.'))return;
              try {await post('/api/games/'+night.gameId+'/status',{nextStatus:'void',reason:'Organizer voided the nightly game for replacement.'});state=await request('/api/setup/pilot');draft=state.draft;render();}
              catch {node('p','Could not void this game. Refresh its status.',corrections);}
            });
          }
          if(night.status==='open') action('Close game','/api/games/'+night.gameId+'/status',{nextStatus:'closed',reason:'Organizer closed the nightly game.'});
          if(night.status==='closed') {
            const endpoint='/api/events/'+event.eventId+'/rounds/'+night.round;
            const summary=node('div','',section);
            summary.setAttribute('aria-live','polite');
            node('p',night.savedAwards.length?night.savedAwards.length+' awards saved':'Awards pending',summary);
            button(section,'Review nightly awards',async()=>{
              summary.replaceChildren();
              try {
                const preview=await post(endpoint+'/scoring-preview',{});
                if(!preview.ready) {
                  for(const blocker of preview.blockers||[])node('p',blocker.code.replaceAll('_',' '),summary);
                  return;
                }
                for(const result of preview.calculation.results) {
                  const saved=night.savedAwards.find(a=>a.participantId===result.participantId);
                  const name=saved?.name || state.participants?.find(p=>p.id===result.participantId)?.name || result.participantId;
                  node('p',name+' · '+(saved?saved.units/1000000+' → ':'')+result.score+' doubloons',summary);
                }
                const apply=button(summary,'Save nightly awards',async()=>{
                  apply.disabled=true;
                  try {await post(endpoint+'/calculate',{});state=await request('/api/setup/pilot');draft=state.draft;render();}
                  catch {apply.disabled=false;node('p','Review the current inputs and retry.',summary);}
                });
              } catch {node('p','Unable to load the nightly review. Retry or check Administration.',summary);}
            });
          }
          if(!open && next===night) action('Open night '+night.round,'/api/games/'+night.gameId+'/status',{nextStatus:'open',reason:'Organizer opened the next night.'});
        }
      }
    } else if(game) {
      node('h2',game.status==='open'?'Game 1 reporting open':'Game 1 · '+game.status,parent);
      node('p',game.map+' · '+game.mode+' · '+localTime(game.startsAt,event.timezone),parent);
    }
    if(!event.nights && event.roomInstructions) node('p',event.roomInstructions,parent);
    const rosterSummary=node('details','',parent);node('summary','Saved roster',rosterSummary);
    const roster=node('ul','',rosterSummary);
    for(const player of event.roster||[])node('li',[player.name,player.team,player.linkage].filter(Boolean).join(' · '),roster);
  }
  function paintSummary() {
    if(!draft||state.complete)return;
    const game=root.querySelector('#pilot-game-summary'); if(game)game.textContent=gameSummary();
    const summaryValues={schedule:draft.date+' '+draft.time,teams:'Blue '+draft.teamSize+' · Gold '+draft.teamSize+' · '+draft.roster.filter(p=>p.sample).length+' sample slots',
      battle:draft.training?(draft.room||'Training Room'):'Standard game setup',scoring:'Damage · Kills · Race · Grand YOLO',
      evidence:({required:'Local log required',optional:'Local log optional',not_collected:'Local log not collected'})[draft.evidence.python_log],
      discord:(serverName||draft.discord.server||'Choose a server')+(accessReady?' · Access confirmed':'')};
    for(const [id,value] of Object.entries(summaryValues)) {
      const s=root.querySelector('[data-section="'+id+'"] > summary');
      if(s)s.textContent=captions[id]+' · '+value;
    }
    const list=root.querySelector('#pilot-attention');
    const currentTime=new Date().toISOString();
    const schedule=resolveFourNightSetup(draft,currentTime);
    const locally=[...getPilotIssues(draft,currentTime),...schedule.issues];
    const issues=[...(dirty||saving?locally:state.issues||locally)];
    if(!state.accepted && credentialStatus!=='verified') issues.unshift({field:'token',label:'Verify the Discord bot token'});
    else if(!state.accepted && draft.discord.server && !accessReady) issues.push({field:'access',label:'Check Discord access'});
    paintPilotProgress(root,{issues,accepted:state.accepted,workspaceReady:state.workspaceReady,
      backupReady:state.backup==='ready',busy,saveError});
    if(!list)return;
    list.replaceChildren();
    list.hidden=issues.length===0;
    if(issues.length) {
      node('h2','Needs attention',list);
      for(const issue of new Map(issues.map(i=>[i.field,i])).values()) button(list,issue.label,()=>openField(issue.field));
    }
    const startNow=root.querySelector('#pilot-start-now');
    if(startNow) startNow.hidden=!locally.some(i=>i.field==='time');
    const newTime=root.querySelector('#pilot-new-time');
    if(newTime) newTime.hidden=!locally.some(i=>i.field==='time');
    const timeHelp=root.querySelector('#pilot-time-help');
    if(timeHelp)timeHelp.textContent=locally.find(i=>i.field==='time')?.label||'';
    const accessActions=root.querySelector('#pilot-discord-actions');
    accessActions.hidden=credentialStatus!=='verified'||!draft.discord.server.trim()||state.accepted;
    const access=root.querySelector('#pilot-access');
    access.className=accessReady?'button secondary':'button primary';
    access.disabled=busy;
    const approval=root.querySelector('#pilot-approval');
    if(approval) approval.hidden=!grantUrl||accessReady;
    const connect=root.querySelector('#pilot-connect');
    if(connect) connect.hidden=accessReady||Boolean(grantUrl);
    const discoveredRoles=root.querySelector('#pilot-discovered-roles');
    if(discoveredRoles) discoveredRoles.hidden=!accessReady;
    const preview=root.querySelector('#pilot-review-summary');
    if(preview)preview.textContent=draft.name+' · '+draft.date+' '+draft.time+' '+draft.timezone+' · '+gameSummary()+
      (!dirty&&!saving&&state.gameStart?' · Match at '+localTime(state.gameStart,draft.timezone):'');
    const reviewNights=root.querySelector('#pilot-review-nights');
    if(reviewNights) {
      reviewNights.replaceChildren();
      const labels=['Damage','Kills','Race','Grand YOLO'];
      for(const night of schedule.nights) {
        const time=night.startsAt?localTime(night.startsAt,draft.timezone):'Choose a start time';
        node('li','Night '+night.roundNumber+' · '+labels[night.roundNumber-1]+' · '+time+
          (night.scoreKind==='grand'?' · Fixed Grand YOLO formula':' · Pool '+night.pool)+' · Required evidence: '+Object.entries(night.evidence).filter(([,v])=>v==='required').map(([k])=>EVIDENCE.find(([id])=>id===k)?.[1]||k).join(', ')+(draft.training?' · '+night.room+' · '+night.roomInstructions:''),reviewNights);
      }
      node('li','Total calculation pools: '+schedule.nights.filter(n=>n.scoreKind!=='grand').reduce((total,n)=>total+n.pool,0)+'. Side prizes are separate.',reviewNights);
      node('li','Race and finale: organizer confirms elapsed seconds. Tied awards use original registration order.',reviewNights);
    }
    const start=root.querySelector('#pilot-start');
    if(start)start.disabled=busy||!state.accepted&&(issues.length>0||saveError||foreignRevision||!accessReady);
    const retry=root.querySelector('#pilot-save-retry');if(retry)retry.hidden=!saveError;
    const editions=root.querySelector('#pilot-rules');
    if(editions&&!dirty) {
      editions.replaceChildren();
      for(const [key,title] of [['participantEdition','Participant rules'],['administratorEdition','Administrator rules']]) {
        const edition=state.artifacts?.rulePackage?.[key];
        if(!edition)continue;
        const details=node('details','',editions);node('summary',title,details);
        for(const section of edition.sections||[]) {
          if(['scoring-governance-fixed','metric_collection_policy','unresolved_items','rule_summary_reviewed',
            'discord_channel_role_plan','includes_race','side_prizes_enabled','viewer_hosting_details'].includes(section.questionId))continue;
          node('p',section.ruleStatement||section.text,details);
        }
      }
    }
  }
  async function liveAccess(action) {
    if(busy||credentialStatus!=='verified'||!draft.discord.server.trim())return;
    busy=true;connection=action==='prepare'?'Preparing Discord connection…':'Checking Discord access…';render();
    try {
      await flush();
      const target=discordTarget(draft);
      const result=await post('/api/setup/discord-authorization',{action,guildId:target.guildId,guildName:target.guildName,existingChannelId:'',includeDetails:action==='check'});
      if(action==='prepare') {grantUrl=result.url;connection='Open Discord, approve access, then return here.';}
      else {
        accessReady=result.ready===true;
        serverName=result.serverName||''; serverRoles=Array.isArray(result.roles)?result.roles:[];
        connection=accessReady?'Server access confirmed.': 'Connect GhostFace in Discord, then check again.';
      }
    } catch(error) { accessReady=false;connection=errorCopy[error.message]||'Discord access could not be checked. Verify the token and server.';}
    finally {busy=false;render();}
  }
  async function start() {
    if(busy)return;
    busy=true;startError='';render();
    try {
      await flush();
      if(!state.accepted && (state.issues.length||!accessReady)) return;
      const applied=await post('/api/setup/pilot/start',{revision:state.revision,reviewKey:state.reviewKey,retry:state.accepted});
      state=applied;draft=state.draft;
    } catch(error) {
      startError=errorCopy[error.message]||'Start could not be completed. Retry from this page.';
      if(!saveError) {
        const latest=await request('/api/setup/pilot').catch(()=>null);
        if(latest?.revision===state.revision) {state=latest;draft=state.draft;}
        else if(latest) foreignRevision=true;
      }
    } finally {busy=false;render();}
  }
  function render(restoreFocus=false) {
    const prior=document.activeElement;
    const focus=restoreFocus&&root.contains(prior)?prior.id:null;
    root.replaceChildren();
    if(state.event&&(state.complete||!draft)) {renderEvent(root,state.event);return;}
    node('h1','Four-night Beta setup',root);
    const head=node('div','',root);head.className='pilot-actions';
    const next=button(head,'Review and start',()=>openField(next.dataset.target));
    next.id='pilot-next-action';next.className='button primary';
    const saveText=node('span',saveError?'Couldn’t save · Retry':dirty?'Saving':'Saved',head); saveText.id='pilot-save-state';saveText.setAttribute('role','status');
    const saveAll=button(head,'Save all answers',saveAllAnswers);saveAll.id='pilot-save-all';saveAll.setAttribute('aria-keyshortcuts','Control+S');saveAll.title='Save all answers (Ctrl+S)';
    const retry=button(head,foreignRevision?'Load saved review':'Retry save',async()=>{if(foreignRevision){state=await request('/api/setup/pilot');draft=state.draft;dirty=false;foreignRevision=false;saveError=false;render();}else await save().catch(()=>{});});
    retry.id='pilot-save-retry';retry.hidden=!saveError;
    if(!state.accepted) button(head,'Change format',async()=>{
      try { await flush(); await chooseFormat(); }
      catch { status('Could not change format. Check the connection and retry.'); return; }
      document.removeEventListener('visibilitychange',refreshAccess);
      window.removeEventListener('beforeunload',confirmPendingSave);
    });
    const goToApplicationSettings=async()=>{
      try { await flush(); await openApplicationSettings(); }
      catch { status('Could not open application settings. Check the connection and retry.'); return; }
      document.removeEventListener('visibilitychange',refreshAccess);
      window.removeEventListener('beforeunload',confirmPendingSave);
    };
    if(openApplicationSettings) button(head,'Application settings',goToApplicationSettings);
    createPilotProgress(root,openField);
    const form=node('div','',root);
    const attention=node('aside','',form);attention.id='pilot-attention';
    const top=node('div','',form);top.className='pilot-grid';
    field(top,'name','Tournament name',{maxLength:160,required:true});field(top,'date','Date',{type:'date',required:true});
    field(top,'time','Start time',{type:'time',required:true});
    const timezones = [...new Set(['UTC', draft.timezone, ...Intl.supportedValuesOf('timeZone')])].filter(Boolean);
    control(top,'timezone','Time zone',draft.timezone,v=>{draft.timezone=v;mark();},{options:timezones,required:true});

    const timeHelp=node('p','',form);timeHelp.id='pilot-time-help';
    button(form,'Use current time',()=>{try {const t=localDateTime(new Date().toISOString(),draft.timezone);[draft.date,draft.time]=t.split('T');mark(true);}catch{openField('timezone');}}).id='pilot-start-now';
    button(form,'Choose new time',()=>openField('time')).id='pilot-new-time';
    const game=button(form,gameSummary(),()=>openField('map'));game.id='pilot-game-summary';
    const sched=detail(form,'schedule');
    field(sched,'windowMinutes','Event length (min)',integer(20,1440));
    const gameRow=node('div','',sched);gameRow.className='pilot-grid';
    field(gameRow,'map','Map',{options:KNOWN_MAPS});

    field(gameRow,'mode','Battle mode',{options:MODES});
    field(gameRow,'duration','Duration (min)',integer(1,60));
    field(gameRow,'gameOffset','Start after event (min)',integer(0,1440));
    {
      const nightLabels=['Damage','Kills','Race','Grand YOLO'];
      const nights=createFourNightSchedule(draft,draft.nights);
      for(const [index,night] of nights.entries()) {
        const section=detail(form,'night-'+night.roundNumber,'Night '+night.roundNumber+' · '+nightLabels[index]);
        const edit=(key,value)=>{
          const overrides=structuredClone(draft.nights ?? [{},{},{},{}]);
          overrides[index][key]=value;
          draft.nights=overrides;
          mark();
        };
        const coefficientPanel=detail(section,'coefficients-'+night.roundNumber,'Scoring coefficients');
        const titles={multiplier:'Award multiplier',tierPower:'Tier adjustment',tierWeight:'Tier weight',damageWeight:'Damage weight',killsWeight:'Kills weight',timeWeight:'Time weight'};
        for(const [key,value] of Object.entries(night.coefficients)) {
          control(coefficientPanel,'night-'+night.roundNumber+'-'+key,titles[key],value,newValue=>{
            edit('coefficients',{...draft.nights?.[index]?.coefficients,[key]:newValue});
          },{type:'number',min:0.1,max:5,step:0.1});
        }
        const evidencePanel=detail(section,'night-evidence-'+night.roundNumber,'Evidence requirements');
        for(const [id,label] of EVIDENCE) {
          control(evidencePanel,'night-'+night.roundNumber+'-'+id,label,draft.nights?.[index]?.evidence?.[id] || '',value=>{
            const evidence={...draft.nights?.[index]?.evidence};
            if(value)evidence[id]=value;else delete evidence[id];
            edit('evidence',evidence);
          },{options:[['','Tournament setting'],['required','Required'],['optional','Optional'],['not_collected','Do not collect']]});
        }
        for(const [key,label,type] of [['date','Date','date'],['time','Start time','time'],
          ['room','Room name','text'],['roomInstructions','Room instructions','textarea'],['pool','Prize pool','number']]) {
          if(key==='pool' && night.scoreKind==='grand')continue;
          if(!draft.training && (key==='room'||key==='roomInstructions'))continue;
          control(section,'night-'+night.roundNumber+'-'+key,label,night[key],value=>edit(key,value),{type});
        }
      }
    }
    const teams=detail(form,'teams');
    control(teams,'teamSize','Players per team',draft.teamSize,v=>{draft.teamSize=v;
      if(Number.isInteger(v)&&v>=1&&v<=12) {
        draft.roster=starterRoster(v).map(slot=>draft.roster.find(p=>p.slot===slot.slot)||slot);
        mark(true);
      }else mark();
    },integer(1,12));
    field(teams,'reserves','Reserve places',integer(0,24));field(teams,'checkIn','Check-in lead (min)',integer(0,120));extra(teams,'registration_method');
    const roster=node('div','',teams);roster.id='pilot-roster';node('h3','Roster',roster);
    for(const slot of draft.roster) {
      const row=node('div','',roster);row.className='pilot-grid pilot-roster-row';
      const linked=state.participants?.find(p=>p.id===slot.participantId);
      node('span',slot.team+' · '+(slot.sample?'Sample slot':linked?.linked?'Linked':'Discord unlinked'),row);
      const name=control(row,null,'Player name',slot.name,v=>{slot.name=v;slot.sample=false;mark();},{maxLength:120});
      name.disabled=Boolean(linked);
      control(row,null,'Saved participant',slot.participantId,v=>{
        slot.participantId=v;const p=state.participants.find(p=>p.id===v);if(p){slot.name=p.name;slot.sample=false;}mark(true);
      },{options:[['','Local slot'],...(state.participants||[]).map(p=>[p.id,p.name+(p.linked?' · Linked':' · Discord unlinked')])]});
      control(row,null,'Captain',slot.captain,v=>{if(v)for(const p of draft.roster)if(p.team===slot.team)p.captain=false;slot.captain=v;mark(true);},{type:'checkbox'});
    }
    const battle=detail(form,'battle');
    field(battle,'training','Use Training Room',{type:'checkbox',structural:true});
    if(draft.training) {field(battle,'room','Room name',{maxLength:100});field(battle,'roomInstructions','Joining instructions',{type:'textarea',maxLength:1000});extra(battle,'lineup_visibility');}
    field(battle,'bans','Apply additional ship bans',{type:'checkbox',structural:true});
    for(const key of EXTRA_QUESTIONS.battle.filter(k=>k!=='lineup_visibility'))extra(battle,key);
    const score=detail(form,'scoring');
    node('p','Damage · Kills · Race · Grand YOLO',score);
    field(score,'pool','Calculation pool (points)',integer(1,1000000));
    field(score,'multiplier','Score multiplier',{type:'number',min:0.1,max:5,step:0.1});
    field(score,'tierPower','Tier adjustment',{type:'number',min:0.1,max:5,step:0.1});
    for(const [i,label] of ['Destroyer','Cruiser','Battleship'].entries())control(score,null,label+' weight',draft.weights[i],v=>{draft.weights[i]=v;mark();},{type:'number',min:0.1,max:5,step:0.1});
    EXTRA_QUESTIONS.scoring.forEach(k=>extra(score,k));
    const evidence=detail(form,'evidence');
    for(const [key,label] of EVIDENCE)control(evidence,key,label,draft.evidence[key],v=>{draft.evidence[key]=v;mark();},
      {options:[['required','Required'],['optional','Optional'],['not_collected','Do not collect']]});
    EXTRA_QUESTIONS.evidence.forEach(k=>extra(evidence,k));
    if(state.backup!=='ready' && openApplicationSettings) {
      const backup=button(evidence,'Resolve backup in application settings',goToApplicationSettings);
      backup.id='pilot-backup';
    }
    const discord=detail(form,'discord');
    if(draft.applicationDefaults?.workspaceGuildId) node('p','Default Discord workspace: '+draft.applicationDefaults.workspaceGuildId+'. New tournaments inherit this saved server; publication settings below remain tournament-specific.',discord).className='help';
    if(credentialStatus!=='verified'&&!state.accepted && openApplicationSettings) {
      const verify=button(discord,'Verify Discord bot in application settings',goToApplicationSettings);
      verify.id='pilot-token';
    }
    const requiredFields=[['server','Server name or ID'],['owner','Organizer username or ID'],['category','Channel category']];
    for(const [key,label] of requiredFields)
      control(discord,key,label,draft.discord[key],v=>{
        draft.discord[key]=v;
        if(key==='server'){accessReady=false;grantUrl='';connection='';serverName='';serverRoles=[];}
        mark();
      },{maxLength:100,required:true});
    const roles=detail(discord,'role-ids','Optional Discord role IDs');
    for(const [key,label] of [['adminRoles','Administrator role IDs'],['playerRoles','Participant role IDs']])
      control(roles,key,label,draft.discord[key],v=>{draft.discord[key]=v;mark();},{maxLength:1200});
    if(serverRoles.length) {
      const rolePanel=detail(discord,'roles','Choose Discord roles by name');
      rolePanel.parentElement.id='pilot-discovered-roles';
      for(const [field,title] of [['adminRoles','Administrator roles'],['playerRoles','Participant roles']]) {
        const section=node('fieldset','',rolePanel);node('legend',title,section);
        for(const role of serverRoles) {
          const selected=draft.discord[field].split(',').map(x=>x.trim()).includes(role.id);
          control(section,null,role.name,selected,enabled=>{
            const values=new Set(draft.discord[field].split(',').map(x=>x.trim()).filter(Boolean));
            if(enabled)values.add(role.id);else values.delete(role.id);
            draft.discord[field]=[...values].join(', ');
            mark(true);
          },{type:'checkbox'});
        }
      }
    }
    const accessActions=node('div','',discord);accessActions.id='pilot-discord-actions';accessActions.className='action-row';
    button(accessActions,'Check Discord access',()=>liveAccess('check')).id='pilot-access';
    button(accessActions,'Prepare Discord approval',()=>liveAccess('prepare')).id='pilot-connect';
    if(grantUrl) {
      const link=node('a','Open Discord approval',accessActions);link.id='pilot-approval';
      link.href=grantUrl;link.target='_blank';link.rel='noopener noreferrer';
    }
    const connectionStatus=node('p',connection,discord);connectionStatus.id='pilot-connection-status';connectionStatus.setAttribute('role','status');
    const channelDetails=node('details','',discord);node('summary','Discord channels and commands',channelDetails);
    node('p','DWBOT creates or reuses '+CHANNELS.map(c=>c==='admin-operations'||c==='replay-intake'?'private #'+c:'#'+c).join(', ')+' and registers participant commands.',channelDetails);
    field(discord,'publish','Enable Discord publication',{type:'checkbox',structural:true});
    if(draft.publish)node('p','Preview and send approved updates in Administration.',discord);
    field(discord,'reader','Include signed participant viewer',{type:'checkbox',structural:true});
    EXTRA_QUESTIONS.discord.forEach(k=>extra(discord,k));
    if(draft.legacy) {
      const old=node('details','',form);old.id='pilot-legacy';node('summary','Earlier saved choices',old);
      for(const [key,value] of Object.entries(draft.legacy.answers)) {
        const q=state.catalog.screens.flatMap(s=>s.questions).find(q=>q.id===key);if(!q)continue;
        if(key.startsWith('tunnel_')||key.startsWith('direct_')||key.includes('live_')||key==='streaming_enabled')continue;
        const display=item=>q.options?.find(o=>o.id===item?.choiceId)?.label+(item?.detail?' · '+item.detail:'');
        const answer=typeof value==='object'?(Array.isArray(value)?value.map(display).join(', '):value?.choiceId?display(value):'') : String(value??'');
        if(answer)node('p',(labels[key]||q.sourceTopic)+': '+answer,old);
      }
      node('p','Included in final review.',old);
    }
    const review=node('section','',form);review.id='pilot-review';review.tabIndex=-1;review.dataset.workflowPhase='review';node('h2','Review and start',review);
    const preview=node('p','',review);preview.id='pilot-review-summary';
    node('ol','',review).id='pilot-review-nights';
    node('p','Discord: '+(serverName||draft.discord.server||'Choose a server')+' · '+draft.discord.category,review);
    node('p','Starting accepts these settings and opens tournament operations after setup checks pass.',review);
    const rules=state.generalRuleSet;
    if (rules) node('p','General Tournament Rule Set · '+rules.title+' '+rules.version,review);
    if(draft.training)node('p',draft.room+' · '+draft.roomInstructions,review);
    for(const [label,target] of [['Edit schedule','map'],['Edit roster','roster'],['Edit Discord','server']])button(review,label,()=>openField(target));
    if(state.canRevise) button(review,'Revise setup',async()=>{
      if(busy)return;
      busy=true;render();
      try {
        state=await post('/api/setup/pilot/revise',{revision:state.revision,reviewKey:state.reviewKey});
        draft=state.draft;startError='';
      } catch(error) { startError=errorCopy[error.message]||'Reload the saved setup before editing.'; }
      finally {busy=false;render();}
    });
    const editions=node('div','',review);editions.id='pilot-rules';
    if(state.accepted&&state.workspaceReady) node('p','Discord workspace saved. Tournament activation pending.',review);
    else if(state.accepted) node('p','Setup accepted. Discord workspace setup is pending.',review);
    const result=node('p',startError,review);result.setAttribute('role','status');
    if(foreignRevision)button(review,'Load saved review',async()=>{state=await request('/api/setup/pilot');draft=state.draft;dirty=false;foreignRevision=false;saveError=false;render();});
    const apply=button(review,busy?'Working…':state.accepted?'Retry activation':'Accept setup and start tournament',start);
    apply.id='pilot-start';apply.className='button primary';
    if(state.accepted||busy)form.querySelectorAll('input,select,textarea').forEach(el=>{el.disabled=true;});
    root.append(createPilotRuntimeNotice());
    paintSummary();
    if(focus)root.querySelector('#'+CSS.escape(focus))?.focus({preventScroll:true});
  }
  function refreshAccess(){
    if(document.visibilityState==='visible' && grantUrl && !accessReady && !state.accepted) void liveAccess('check');
  }
  document.addEventListener('visibilitychange',refreshAccess);
  window.addEventListener('beforeunload',confirmPendingSave);
  render();
  if(draft?.discord.server && credentialStatus==='verified' && !state.accepted) void liveAccess('check');
}

