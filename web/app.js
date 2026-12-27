import {replayTour,fileGroupPeak,planTower,honors,towerStory,towerFrame,initTower,assignLenses,createShift} from './tower.js'
import {logPanel} from './activity.js'
import {groupWorkspaceFiles,replayWarning,replayBudget,ReplayLimit,production,indexDays,dateKey,summarize,timeline,readEvents,monthRange,recentDays,dateRange} from './parse.js'
const $=s=>document.getElementById(s),dialog=document.querySelector('dialog')
const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
let live=null,expanded=false,savedReplay=null
let events=[],now=0,duration=0,playing=true,lastIndex=-1,demo=true,whimsySeed=Math.random()
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
function play(p){
  if(live){
    if(!p&&playing)pausedAt=Date.now()
    if(p&&events.length){now=events.at(-1).at;lastIndex=-1}
    $('liveNote').textContent=p?live.message:'Live paused · Play to catch up'
  }
  if(p&&pinned!==null){
    if(tour&&$('speed').value==='fit')tourTime=tour.offset(now,pinned)
    pinned=null;lastIndex=-1;$('pinnedEvent').hidden=true}
  playing=p;$('play').textContent=p?'Ⅱ':'▶';$('play').setAttribute('aria-label',p?'Pause':'Play')
}
const stage=document.querySelector('#towerCanvas')
const tower=initTower(stage,stage.getContext('2d'),$('cameraView'))
let fullView=false,stageInsets,previousZoom,previousCamera
const headerBar=document.querySelector('header'),transport=document.querySelector('footer')
function measureStage(){
  const w=stage.clientWidth,h=stage.clientHeight
  const active3D=$('cameraView').value!=='classic'
  document.body.classList.toggle('cutaway',active3D)
  $('zoomTools').hidden=!active3D
  $('fillStage').hidden=!active3D
  if(!active3D){stageInsets=undefined;return}
  // Use the actual heights, including wrapped controls on narrow screens.
  const top=fullView?0:Math.ceil(headerBar.getBoundingClientRect?.().bottom??50)
  const bottom=fullView?0:Math.ceil(h-(transport.getBoundingClientRect?.().top??h-58))
  const rail=Math.max(250,Math.min(w*.214,335))+w*.024+8
  const desktop=w>960&&h>=645
  // Never shrink the overview to make room for the condensed journal.
  const tucked=fullView||!desktop||w-rail<(h-top-bottom)*1.52
  document.body.classList.toggle('tucked',tucked)
  document.body.style.setProperty('--stage-top',top+'px')
  document.body.style.setProperty('--stage-bottom',bottom+'px')
  const left=fullView||!desktop?0:expanded?w*.495:tucked?0:rail
  stageInsets={left,top,bottom}
}
function updateCamera(){
  if(previousCamera!==$('cameraView').value){
    previousCamera=$('cameraView').value
    measureStage()
  }
  if(previousZoom===tower.zoom)return
  previousZoom=tower.zoom
  $('fitTower').textContent=Math.round(100*tower.zoom)+'%'
  $('zoomOut').disabled=tower.zoom<=1
  $('zoomIn').disabled=tower.zoom>=3
}
function fillWindow(on){
  fullView=on
  document.body.classList.toggle('fullView',on)
  $('leaveStage').hidden=!on
  $('fillStage').setAttribute('aria-pressed',String(on))
  measureStage()
  const target=on?stage:$('fillStage')
  target.focus?.({preventScroll:true})
}
$('zoomIn').onclick=()=>tower.magnify(1.25)
$('zoomOut').onclick=()=>tower.magnify(.8)
$('fitTower').onclick=()=>tower.fit()
$('fillStage').onclick=()=>fillWindow(true)
$('leaveStage').onclick=()=>fillWindow(false)
if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(measureStage)
  observer.observe(headerBar);observer.observe(transport)
}
window.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||$('cameraView').value==='classic')return
  if(event.key==='Escape'){
    if(fullView)fillWindow(false)
    else if(tower.zoom>1)tower.fit()
    else tower.overview()
    return
  }
  if(event.ctrlKey||event.metaKey||event.altKey||['SELECT','INPUT','TEXTAREA'].includes(event.target.tagName))return
  if(event.key==='f'&&!event.repeat)fillWindow(!fullView)
  if(event.key==='+'||event.key==='=')tower.magnify(1.25)
  if(event.key==='-')tower.magnify(.8)
  if(event.key==='0')tower.fit()
})
const currentShift=createShift()
let story=towerStory([]),lastSequence=0,playedThrough=-1
function revisit(index){
  if(towerSource&&events[index].src!==towerSource)towerSource=''
  play(false);moveTo(events[index].at,index)
}
function resize(){
  const ratio=Math.min(devicePixelRatio,2)
  stage.width=stage.clientWidth*ratio;stage.height=stage.clientHeight*ratio
  stage.getContext('2d').setTransform(ratio,0,0,ratio,0,0)
  measureStage()
}
resize();window.addEventListener('resize',resize)
let pinned=null,seeked=false,tour=null,tourTime=null
$('speed').onchange=()=>{tourTime=null}
function moveTo(at,index=null){
  tourTime=null;finished=false;ending=0;now=at;lastIndex=-1;pinned=index;seeked=true
}
const activityUI=logPanel({jump:revisit,clock,play})
let firstLiveFrame=true,pausedAt=0
let towerSource='',towerKey=''
const towerTabs=[['towerBoth','Both',''],['towerClaude','Claude','Claude Code'],['towerCodex','Codex','Codex']]
for(const [id,,provider] of towerTabs)$(id).onclick=()=>{
  if(provider!==towerSource){towerSource=provider;seeked=true;lastIndex=-1}
}
function arrangeTower(actors){
  const plan=planTower(actors,towerSource,pinned===null?null:events[pinned]?.agent)
  if(plan.provider!==towerSource){towerSource=plan.provider;seeked=true;lastIndex=-1}
  const counts=plan.counts
  const key=plan.split?[towerSource,counts.Codex,counts['Claude Code']].join('/'):'combined'
  if(key!==towerKey){
    towerKey=key
    $('towerSwitch').hidden=!plan.split
    for(const [id,label,provider] of towerTabs){
      $(id).setAttribute('aria-pressed',String(provider===towerSource))
      $(id).textContent=label+' '+(provider?counts[provider]:counts.Codex+counts['Claude Code'])
    }
  }
  return plan
}
$('monitor').onclick=()=>{
  expanded=!expanded
  document.body.classList.toggle('expanded',expanded)
  $('monitor').textContent=expanded?'Collapse Journal':'Expand Journal'
  $('monitor').setAttribute('aria-expanded',String(expanded))
  activityUI.expand(expanded)
  measureStage()
  if(expanded)document.querySelector('aside').scrollTop=0
}
$('pinnedEvent').onclick=()=>activityUI.open(playing,events[idx].agent)
$('viewAll').onclick=()=>activityUI.openFeed(playing,towerSource)
let ending=0,finished=false,totals=[],contextText=''
let helperStarts=[]
$('nextHelper').onclick=()=>{
  if(helperStarts.length)revisit(helperStarts.find(i=>i>idx)??helperStarts[0])
}
const compactCount=new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1})
function setTally(id,count,label){
  const value=$(id+'Count'),exact=count.toLocaleString()
  value.textContent=count>=10000?compactCount.format(count):exact
  value.title=exact+' '+label
  $(id+'Unit').textContent=label
}
function showSessionStats(){
  const n=totals[0]?.[1]||0
  const kind=events.some(e=>e.fileGroup!=null)?'track':events.some(e=>e.src==='Work Mode')?'source':'session'
  const unit=kind+(n===1?'':'s'),eventUnit=events.length===1?'event':'events'
  setTally('session',n,unit)
  setTally('event',events.length,eventUnit)
  // Keep full counts and provider context in the spoken summary, even for abbreviated numbers.
  $('stats').textContent=n.toLocaleString()+' '+unit+' · '+events.length.toLocaleString()+' '+eventUnit
}
function showDispatches(count,waiting,provider=''){
  const unit=provider?'working':count===1?'dispatch':'dispatches'
  const value=count.toLocaleString()
  const summary=(provider?provider+' · ':'')+value+' '+unit
  const notice=waiting?waiting.toLocaleString()+' awaiting input':''
  const text=summary+(notice?' · '+notice:'')
  if($('counter').textContent===text)return
  $('counter').textContent=text
  setTally('dispatch',count,unit)
  $('awaiting').hidden=!waiting
  $('awaiting').textContent=notice
}
function labelScene(){
  tour=demo||live?null:replayTour(events,duration)
  $('smartOption').hidden=!tour
  $('smartOption').textContent=tour?'Smart tour · '+clock(Math.ceil(tour.length-1e-7)):'Smart tour'
  $('agentPeak').hidden=!tour?.peak
  if(tour?.peak){
    $('agentPeak').textContent='Peak activity · '+tour.peak.count+' working →'
    $('agentPeak').onclick=()=>{towerSource='';revisit(tour.peak.index)}
  }
  const peak=demo||live?null:fileGroupPeak(events)
  $('filePeak').hidden=!peak
  $('filePeak').onclick=peak?()=>revisit(peak.index):null
  if(peak)$('filePeak').textContent='Show '+peak.count+' file groups together →'
  helperStarts=[]
  if(!demo&&!live){
    const seen=new Set()
    events.forEach((e,i)=>{
      if(e.child&&!seen.has(e.agent)){seen.add(e.agent);helperStarts.push(i)}
    })
  }
  $('nextHelper').hidden=!helperStarts.length
  $('nextHelper').textContent='Next sub-agent → ('+helperStarts.length+')'
  $('coverage').hidden=true
  $('liveMode').setAttribute('aria-pressed',String(!!live))
  $('historyMode').setAttribute('aria-pressed',String(!live&&!demo))
  $('demoMode').setAttribute('aria-pressed',String(demo))
  $('folders').hidden=standalone||!!live
  $('open').hidden=demo
  $('open').disabled=!!live&&!live.config
  $('open').textContent=live?'Paths & feed':'Choose dates'
  $('sector').textContent=live&&!events.length?'LIVE  /  WAITING':demo?'DEMO SESSIONS':[...new Set(events.map(e=>e.src))].join(' + ').toUpperCase()
  showSessionStats()
  $('replayInfo').hidden=demo||!!live
  $('replayInfo').textContent=contextText
  $('context').textContent=demo?'Click a gnome for its journal · In 3D, drag to rotate or click a room to zoom':contextText
  $('reportLabel').textContent='Daemonshire  /  '+(live?'Live':demo?'Demo':'History')
  tower.controls(agent=>activityUI.open(playing,agent),revisit,ids=>activityUI.open(playing,ids))
  lastIndex=-1;seeked=true
}
let resumeReport=false
function metric(list,name,value){
  const row=document.createElement('div'),label=document.createElement('dt'),num=document.createElement('dd')
  label.textContent=name
  num.textContent=value.toLocaleString()
  row.append(label,num);list.append(row)
}
function showReport(){
  resumeReport=playing;play(false)
  const counts=new Map(totals)
  if(demo)counts.delete('Busiest day')
  $('reportCounts').replaceChildren()
  for(const name of ['Recorded events','Requests','Responses']){
    if(counts.has(name))metric($('reportCounts'),name,counts.get(name))
    counts.delete(name)
  }
  $('metrics').replaceChildren()
  for(const [name,value] of counts)metric($('metrics'),name,value)
  $('honors').replaceChildren()
  let earnedCount=0
  honors.forEach(([title,description],slot)=>{
    const index=story.earned[slot],earned=index>=0&&index<=idx
    const button=document.createElement('button'),icon=document.createElement('canvas')
    icon.className='medal';icon.setAttribute('aria-hidden','true');tower.paintMedal(icon,slot)
    const label=document.createElement('strong'),info=document.createElement('span')
    label.textContent=title
    info.textContent=description
    if(earned)earnedCount++
    button.setAttribute('aria-label',title+(earned?'. Revisit event. ':'. Not yet earned. ')+description)
    if(earned)button.title='Revisit the event that earned this honor'
    button.disabled=!earned;button.append(icon,label,info)
    button.onclick=()=>{$('report').close();revisit(index)}
    $('honors').append(button)
  })
  $('honorsCount').textContent=earnedCount+' of '+honors.length+' earned'
  $('reportNote').textContent=(demo?'Synthetic demo. ':live?'Live feed. ':'Full selection. ')+'One dispatch represents one recorded assistant response. A response does not guarantee successful completion.'
  $('report').showModal()
}
$('reportBtn').onclick=showReport
$('dismiss').onclick=()=>{$('report').close();play(resumeReport)}
$('report').oncancel=()=>play(resumeReport)
$('again').onclick=()=>{$('report').close();$('restart').onclick()}
function rewind(){whimsySeed=Math.random();arrangeTower([]);tower.reset();moveTo(0);playedThrough=-1}
function load(records,isDemo,info=''){
  if(!records.length){$('note').textContent='No supported timestamped events found. Try another session file.';return}
  if(isDemo)rememberHistory()
  else savedReplay=null
  disconnect();assignLenses([],true);demo=isDemo;events=timeline(records);story=towerStory(events);rewind()
  duration=events.at(-1).at+5
  const days=new Map()
  let until=-Infinity
  for(const e of events){
    if(e.t>=until){
      const date=new Date(e.t)
      days.set(date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),e.at)
      until=date.setHours(24,0,0,0)
    }
    e.day=days.size-1
  }
  $('day').replaceChildren()
  for(const [label,at] of days){
    const opt=document.createElement('option');opt.textContent=label;opt.value=at;$('day').append(opt)
  }
  $('day').hidden=demo
  $('day').onchange=()=>moveTo(Number($('day').value))
  totals=production(events);activityUI.bind(events,demo)
  $('badge').textContent=demo?'DEMO':'LOCAL'
  $('end').textContent='/ '+clock(duration)
  contextText=days.size+' active day(s) · gaps capped at 8s'+info
  labelScene()
  $('speed').selectedIndex=duration>120&&(days.size>1||tour?.peak)?6:1
  play(true);dialog.close()
}
function example(){
  const workers=[
    {actions:[
      {kind:'Request',label:'Read a request',excerpt:'Add hourly chimes to the Daemonshire tower.'},
      {kind:'Survey',label:'Read file',file:'tower.md'},
      {kind:'Survey',label:'Search files',file:'README.md'}]},
    {actions:[
      {kind:'Survey',label:'Read file',file:'tower.md'},
      {kind:'Survey',label:'Search files',file:'clock.ts'},
      {kind:'Request',label:'Read a request',excerpt:'Check the brass dial dimensions.'}]},
    {actions:[
      {kind:'Survey',label:'Search files',file:'chimes.ts'},
      {kind:'Request',label:'Read a request',excerpt:'Keep the tower clock easy to read.'},
      {kind:'Survey',label:'Read file',file:'palette.ts'}]},
    {actions:[
      {kind:'Deploy drone',label:'Delegate the clock face design'},
      {kind:'Transmit',label:'Send the new dial dimensions'},
      {kind:'Response',label:'Share a design',excerpt:'The brass dial is ready for review.'}]},
    {actions:[
      {kind:'Transmit',label:'Send the clock logic'},
      {kind:'Response',label:'Finish the chimes'},
      {kind:'Deploy drone',label:'Delegate a polish pass'}]},
    {actions:[
      {kind:'Response',label:'Share the tower update',excerpt:'The clock now chimes on the hour.'},
      {kind:'Deploy drone',label:'Delegate the dial artwork'},
      {kind:'Transmit',label:'Share the updated preview'}]},
    {actions:[
      {kind:'Construct',label:'Edit file',file:'clock.ts'},
      {kind:'Construct',label:'Fix the hour offset',file:'clock.ts'},
      {kind:'Construct',label:'Edit file',file:'chimes.ts'}]},
    {actions:[
      {kind:'Construct',label:'Edit file',file:'chimes.ts'},
      {kind:'Fault',label:'Run tests',file:'clock.test.ts'},
      {kind:'Construct',label:'Style the clock face',file:'palette.ts'}]},
    {actions:[
      {kind:'Construct',label:'Style the clock face',file:'palette.ts'},
      {kind:'Construct',label:'Edit file',file:'clock.ts'},
      {kind:'Construct',label:'Edit file',file:'chimes.ts'}]},
    {actions:[
      {kind:'Execute',label:'Run tests',file:'clock.test.ts'},
      {kind:'Fault',label:'Run tests',file:'clock.test.ts'},
      {kind:'Tool result',label:'Run tests',file:'clock.test.ts',code:0,elapsed:2149,action:'Execute'}]},
    {actions:[
      {kind:'Tool call',label:'Build project',file:'package.json'},
      {kind:'Execute',label:'Run tests',file:'clock.test.ts'},
      {kind:'Tool result',label:'Run tests',file:'clock.test.ts',code:0,elapsed:1832,action:'Execute'}]},
    {actions:[
      {kind:'Execute',label:'Run tests',file:'clock.test.ts'},
      {kind:'Tool result',label:'Run tests',file:'clock.test.ts',code:0,elapsed:2016,action:'Execute'},
      {kind:'Tool call',label:'Build project',file:'package.json'}]}
  ]
  const records=[]
  for(let cycle=0;cycle<8;cycle++)workers.forEach((worker,agent)=>{
    const action=worker.actions[cycle%worker.actions.length]
    records.push({t:(cycle*12+agent)*1000,agent,...action,child:agent%3!==0,src:agent%2?'Claude Code':'Codex',project:'Daemonshire'})
  })
  workers.forEach((worker,agent)=>records.push({t:95000,agent,...worker.actions[0],child:agent%3!==0,src:agent%2?'Claude Code':'Codex',project:'Daemonshire'}))
  load(records,true)
}
function toggle(){if(now>=duration&&!ending)rewind();if(finished)rewind();play(!playing)}
$('play').onclick=toggle
$('restart').onclick=()=>{rewind();play(true)}
$('seek').oninput=e=>moveTo(duration*e.target.value/10000)
$('liveMode').onclick=()=>{
  if(live){play(true);return}
  if(standalone){
    $('status').textContent='Live needs the local launcher. Open Start.command on Mac or Start.cmd on Windows, or run node server.js --open.'
    clearTimeout(launcherNotice)
    launcherNotice=setTimeout(()=>{$('status').textContent=''},10000)
    return
  }
  return startLive()
}
$('historyMode').onclick=()=>{
  if(savedReplay){
    const r=savedReplay
    load(r.records,false)
    $('speed').selectedIndex=r.speed
    moveTo(r.at,r.pin);play(r.playing)
  }else return openLoader(false)
}
document.onkeydown=e=>{
  if(e.code==='Space'&&!dialog.open&&!$('report').open&&!$('history').open&&!['SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();toggle()}
}
let wasPlaying
$('open').onclick=()=>openLoader(!!live)
function closeLoader(){
  pathCheck?.abort();scan?.abort();job?.abort()
  if(folderOrigin==='calendar')return openLoader(false,true)
  dialog.close()
  if(live?.reloadFolders)return startLive()
  play(wasPlaying)
}
$('close').onclick=closeLoader
dialog.oncancel=e=>{e.preventDefault();closeLoader()}
$('demoMode').onclick=example
async function post(path,signal,headers={},body){
  const response=await fetch('/'+path,{signal,body,method:'POST',headers:{'X-Replay':'1','X-Names':$('names').checked?'1':'0','X-Excerpts':$('excerpts').checked?'1':'0',...headers}})
  if(!response.ok)throw Object.assign(Error('Local read failed'),{status:response.status})
  if(headers['X-Stream']&&response.body)return response.body
  return response.json()
}
let available=[],selected=new Set(),job
const standalone=false
let manual=standalone, provider='codex'
let launcherNotice
$('liveMode').title=standalone?'Launch with Start.command or Start.cmd to follow local logs':'Follow the selected provider on this device'
const feedKeys=['codex','claude']
const sourceName={codex:'Codex',claude:'Claude Code',both:'Both'}
let feedChoice='both',pathCheck
function describeFolder(info){
  if(!info)return 'Check this path to verify access.'
  if(info.issue)return info.issue
  const activity=info.last?' · Last write '+new Date(info.last).toLocaleString():''
  return (info.count?info.count.toLocaleString()+' JSONL files'+activity:'Folder ready · No JSONL files yet')+
    (info.errors?' · '+info.errors+' unreadable entries':'')+(info.folder?' · '+info.folder:'')
}
function feedStatus(sources={}){
  for(const key of feedKeys)$(key+'Status').textContent=describeFolder(sources[key])
}
let folderOrigin=''
function populateFeeds(data){
  feedChoice=data.config?.provider||data.source||'both'
  $('workspace').checked=data.config?.workspace!==false
  for(const key of feedKeys){
    const input=$(key+'Path')
    input.placeholder=data.defaults?.[key]||input.placeholder
    input.value=data.config?.[key]||''
  }
  feedStatus(data.sources)
}
$('folders').onclick=()=>editFolders('header')
$('editFolders').onclick=()=>editFolders('calendar')
async function editFolders(origin){
  if(job||standalone)return
  scan?.abort()
  pathCheck?.abort()
  const controller=new AbortController()
  pathCheck=controller
  folderOrigin=origin
  settings=true
  if(origin==='header'){wasPlaying=playing;play(false);dialog.showModal()}
  $('loadTitle').textContent='Session paths'
  $('preferences').hidden=$('historyOptions').hidden=true
  $('feedPaths').hidden=true
  updateMode()
  $('note').textContent='Loading saved paths…'
  $('import').disabled=true
  try{
    const data=await post('feeds/config',controller.signal)
    if(controller.signal.aborted)return
    populateFeeds(data)
    $('feedPaths').hidden=false
    $('note').textContent='Check the paths or save to apply them to Live and History.'
    $('import').disabled=$('checkPaths').disabled=false
    dialog.scrollTop=0
    $('codexPath').focus?.()
  }catch{
    if(!controller.signal.aborted)$('note').textContent='Could not load folders. Restart the local launcher.'
  }
}
function invalidateCheck(){
  pathCheck?.abort();pathCheck=null
  $('checkPaths').disabled=false
  $('import').disabled=false
  $('note').textContent='Check paths before applying your changes.'
}
for(const key of feedKeys){
  $(key+'Path').oninput=()=>{
    invalidateCheck()
    $(key+'Status').textContent='Unchecked'
  }
}
$('restorePaths').onclick=()=>{
  for(const key of feedKeys)$(key+'Path').value=''
  return verifyFeeds(false)
}
$('checkPaths').onclick=()=>verifyFeeds(false)
async function verifyFeeds(save){
  pathCheck?.abort()
  const controller=new AbortController()
  pathCheck=controller
  const config={provider:feedChoice,workspace:$('workspace').checked}
  for(const key of feedKeys)config[key]=$(key+'Path').value.trim()
  $('note').textContent=save?'Saving session paths…':'Checking paths…'
  $('checkPaths').disabled=$('import').disabled=true
  try{
    const result=await post(save?'feeds/save':'feeds/check',controller.signal,{'Content-Type':'application/json'},JSON.stringify(config))
    if(controller.signal.aborted)return
    feedStatus(result.sources)
    if(save&&result.saved){
      if(folderOrigin==='calendar'){
        if(live)live.reloadFolders=true
        return openLoader(false,true)
      }
      if(folderOrigin==='header')return closeLoader()
      return startLive()
    }
    $('note').textContent=save?'Correct the path above. Your previous settings are unchanged.':'Check the file counts and latest write times above.'
  }catch(error){
    if(!controller.signal.aborted)$('note').textContent=save?'Could not save settings. Check paths and launcher permissions.':'Path check failed. Restart the local launcher.'
  }finally{
    if(pathCheck===controller){
      pathCheck=null
      $('checkPaths').disabled=false
      count()
    }
  }
}
function watchMessage(packet,watch){
  const entries=Object.entries(packet.sources||{})
  const errors=entries.filter(([,s])=>s.issue).map(([key])=>sourceName[key])
  const count=entries.reduce((n,[,s])=>n+s.count,0)
  const last=entries.reduce((n,[,s])=>Math.max(n,s.last),0)
  const label=sourceName[watch.source]
  const warning=errors.length?' · Check '+errors.join(' and ')+' in Paths & feed':''
  const unreadable=entries.reduce((n,[,s])=>n+s.errors,packet.unreadable||0)
  const writes=events.filter(e=>e.src==='Work Mode')
  if(writes.some(e=>e.marker)&&writes.length===events.length)return 'Work Mode · Helper markers and file activity'+warning
  if(writes.length===events.length&&writes.length)
    return 'Work Mode · File activity only · Last write '+new Date(writes.at(-1).t).toLocaleTimeString()+' · No recent agent logs'+warning
  const status=events.length?'Live · checked '+new Date().toLocaleTimeString():
    !count?'Waiting for JSONL files':'Waiting for new activity · Last write '+new Date(last).toLocaleString()
  return label+' · '+count.toLocaleString()+' files · '+status+warning+
    (unreadable?' · '+unreadable+' unreadable':'')+(packet.config?.warning?' · '+packet.config.warning:'')
}
function chooseSource(id){
  if(settings){
    feedChoice=id
    $('markerHelp').hidden=$('workspaceOption').hidden=$('workspaceHelp').hidden=!!folderOrigin||id==='claude'
  }else provider=id
  for(const option of ['codex','claude','both'])$(option).setAttribute('aria-pressed',String(id===option))

  if(settings)$('note').textContent='Follow new activity every two seconds. Use your coding app for replies and approvals.'
}
let settings=false,scan=null,indexed=[],matching=[],anchor='',indexNote=''
const monthNow=()=>dateKey(Date.now()).slice(0,7)
$('month').value=monthNow()
$('from').value=dateKey(Date.now())
$('period').value='1'
function openLoader(feed,resume=false){
  folderOrigin=''
  settings=feed
  $('preferences').hidden=false
  if(!feed&&!resume){$('period').value='1';$('month').value=monthNow();$('from').value=dateKey(Date.now());$('through').value=''}
  if(!resume){wasPlaying=playing;play(false)}
  $('feedPaths').hidden=!feed
  if(feed){populateFeeds(live);$('checkPaths').disabled=false}
  $('preferences').open=feed
  $('loadTitle').textContent=feed?'Paths & feed':'Replay history'
  $('historyOptions').hidden=feed
  if(!resume)dialog.showModal()
  dialog.scrollTop=0
  return updateMode()
}
for(const id of ['codex','claude','both'])$(id).onclick=()=>{
  if(settings)invalidateCheck()
  chooseSource(id)
  if(!settings)return refreshIndex()
}
function updateMode(){
  $('pick').hidden=settings||!manual
  $('local').hidden=!!folderOrigin||manual&&!settings
  $('editFolders').hidden=settings||manual||standalone
  $('manual').hidden=settings||standalone
  $('manual').textContent=manual?'Use automatic discovery':'Choose files instead'
  $('progress').hidden=true
  $('import').textContent=folderOrigin?'Save paths':settings?'Apply live settings':'Replay sessions'
  chooseSource(settings?feedChoice:provider)
  count()
  if(!settings)return refreshIndex()
}
$('manual').onclick=()=>{
  manual=!manual
  const updated=updateMode()
  $(manual?'folder':provider).focus?.()
  return updated
}
function range(){
  switch($('period').value){
    case 'dates':return dateRange($('from').value,$('through').value)
    case 'month':return monthRange($('month').value)
    case '1':case '7':case '30':return recentDays(Number($('period').value))
    default:return {}
  }
}
function sizeText(n){
  if(n<1048576)return Math.ceil(n/1024)+' KB'
  return n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(1)+' MB'
}
const replayDate=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
function selectionOverview({start,end},sessions,events,children,workspaces,bytes){
  const counts=$('selectionCounts'),details=$('selectionDetails')
  counts.replaceChildren();details.replaceChildren()
  $('rangeHeading').textContent=start==null?'All dates':replayDate.formatRange(start,end-1)
  const filesOnly=!sessions&&workspaces>0
  if(filesOnly)metric(counts,'Workspaces',workspaces)
  else metric(counts,'Sessions',sessions)
  metric(counts,'Events',events)
  if(sessions)metric(details,'Sub-agents',children)
  if(sessions&&workspaces)metric(details,'Workspaces',workspaces)
  if(bytes)metric(details,'Matching files',sizeText(bytes))
  $('filesOnly').hidden=!filesOnly
  $('rangeOverview').hidden=false
  $('selection').className='spokenSummary'
}
function renderCalendar(){
  const grid=$('calendar'),custom=$('period').value==='dates'
  $('dates').hidden=!custom
  grid.replaceChildren()
  matching=[]
  let windowRange
  try{windowRange=range();monthRange($('month').value)}
  catch{
    $('rangeOverview').hidden=$('groupOption').hidden=true
    $('selection').className=''
    $('selection').textContent='Choose valid dates in chronological order.'
    count();return
  }
  const {daily,helpers,matches,bytes,events}=summarize(manual?indexed.filter(f=>selected.has(f.id)):indexed,windowRange)
  const warning=replayWarning(matches.length,events)
  matching=warning?[]:matches
  const {start,end}=monthRange($('month').value)
  const first=windowRange.start==null?null:dateKey(windowRange.start)
  const last=first&&dateKey(windowRange.end-1)
  const today=dateKey(Date.now())
  for(const label of ['Su','Mo','Tu','We','Th','Fr','Sa']){
    const day=document.createElement('span');day.textContent=label;grid.append(day)
  }
  const cursor=new Date(start)
  for(let i=0;i<cursor.getDay();i++)grid.append(document.createElement('span'))
  for(;+cursor<end;cursor.setDate(cursor.getDate()+1)){
    const key=dateKey(cursor),n=daily.get(key)||0,button=document.createElement('button')
    const badge=document.createElement('b')
    const incomplete=!manual&&+cursor<=unindexedUntil
    badge.textContent=incomplete?'…':n?n.toLocaleString():scan?'…':''
    const children=helpers.get(key)||0
    if(children&&!incomplete){
      const tally=document.createElement('span')
      tally.className='helperTally'
      tally.textContent=' ↳'+children.toLocaleString()
      badge.append(tally)
      button.title=children+' sub-agent session'+(children===1?'':'s')
    }
    if(key===today)button.setAttribute('aria-current','date')
    if(key===first||key===last)button.setAttribute('data-endpoint','')
    button.textContent=cursor.getDate()
    button.append(badge)
    button.className=n?'populated':''
    button.setAttribute('aria-label',key+(incomplete?' · Select to count activity':' · '+n+' sessions or workspaces'+(children?', '+children+' sub-agents':'')))
    button.setAttribute('aria-pressed',String(windowRange.start==null||+cursor>=windowRange.start&&+cursor<windowRange.end))
    button.onclick=()=>{
      $('period').value='dates'
      if(anchor){
        const pair=[anchor,key].sort()
        $('from').value=pair[0];$('through').value=pair[1];anchor=''
      }else{anchor=key;$('from').value=key;$('through').value=''}
      return selectRange()
    }
    grid.append(button)
  }
  const label=!first?'All dates':first===last?first:first+' → '+last
  const workspaces=matches.filter(f=>f.src==='Work Mode'&&!f.child).length
  $('groupOption').hidden=!workspaces
  $('groupFiles').disabled=!$('names').checked
  const summary=[label]
  const sessions=matches.length-workspaces
  if(sessions||!workspaces)summary.push(sessions.toLocaleString()+(sessions===1?' session':' sessions'))
  const children=matches.filter(f=>f.child).length
  if(sessions)summary.push(children+' sub-agent'+(children===1?'':'s')+' ↳')
  if(workspaces)summary.push(workspaces+(workspaces===1?' workspace':' workspaces'))
  summary.push(events.toLocaleString()+' events')
  if(workspaces&&!sessions)summary.push('File activity only · No agent identities')
  if(bytes)summary.push(sizeText(bytes)+' in matching files')
  selectionOverview(windowRange,sessions,events,children,workspaces,bytes)
  $('selection').textContent=summary.join(' · ')
  if(!job&&!scan){
    const hint=!matches.length&&indexed.length?'No activity on the selected dates. Pick a different day or source.':indexNote
    const sourceHint=workspaces&&!sessions?' Repeated filename groups can show separate gnomes when names are enabled.':workspaces?' Includes Work Mode file timestamps.':''
    $('note').textContent=warning||hint+sourceHint+(anchor?' Select another day to extend the range.':'')
  }
  count()
}
let unindexedUntil=-Infinity
function selectRange(){
  let start
  try{start=range().start??-Infinity}catch{return renderCalendar()}
  if(!manual&&(scan||$('period').value==='1'||start<=unindexedUntil&&unindexedUntil!==-Infinity))return refreshIndex(true)
  renderCalendar()
}
$('names').onchange=()=>{$('groupFiles').disabled=!$('names').checked}
$('period').onchange=()=>{
  anchor=''
  if(['1','7','30'].includes($('period').value))$('month').value=monthNow()
  return selectRange()
}
$('from').onchange=$('through').onchange=()=>{anchor='';return selectRange()}
$('month').onchange=()=> $('period').value==='month'?selectRange():renderCalendar()
function browseMonth(offset){
  const d=new Date(monthRange($('month').value||monthNow()).start)
  d.setMonth(d.getMonth()+offset)
  $('month').value=dateKey(d).slice(0,7)
  return $('month').onchange()
}
$('prevMonth').onclick=()=>browseMonth(-1)
$('nextMonth').onclick=()=>browseMonth(1)
async function refreshIndex(keepAnchor=false){
  scan?.abort()
  const controller=new AbortController(),{signal}=controller
  scan=controller
  if(!keepAnchor)anchor=''
  unindexedUntil=-Infinity;indexed=[];indexNote=''
  $('progress').hidden=false;$('progress').removeAttribute('value')
  $('note').textContent='Finding local sessions…'
  renderCalendar()
  try{
    const files=manual?available:await post('discover/'+provider,signal)
    signal.throwIfAborted()
    indexed=files
    // For local append-only logs the last write bounds the newest event.
    // Imported files may have arbitrary modification times, so inspect all of them.
    const earliest=manual?-Infinity:range().start??-Infinity
    const pending=files.filter(f=>{
      if(f.days)return false
      if(f.mtime<earliest){
        unindexedUntil=Math.max(unindexedUntil,f.mtime)
        return false
      }
      return true
    })
    const progress=$('progress')
    progress.max=Math.max(1,pending.length)
    let done=0
    let lastPaint=-Infinity
    function update(){
      progress.value=done
      $('note').textContent='Counting sessions by day · '+done+' of '+pending.length+' files'+
        (pending.length>100&&$('period').value!=='1'?' · Select Today to skip older logs.':'')
      if(done===pending.length||performance.now()-lastPaint>180){renderCalendar();lastPaint=performance.now()}
    }
    update()
    for(let i=0;i<pending.length;){
      const batch=[]
      let bytes=0
      while(i<pending.length&&batch.length<32&&bytes<8388608){
        const file=pending[i++];batch.push(file);bytes+=file.size
      }
      if(manual){
        for(const f of batch){
          signal.throwIfAborted()
          try{Object.assign(f,await indexDays(f.id.stream().pipeThrough(new TextDecoderStream()),signal))}
          catch{signal.throwIfAborted();f.failed=true}
        }
      }else{
        const data=await post('days',signal,{'X-Files':batch.map(f=>f.id).join(',')})
        signal.throwIfAborted()
        batch.forEach((f,j)=>Object.assign(f,data[j]))
      }
      done+=batch.length;update()
      if(manual)await new Promise(resolve=>setTimeout(resolve,0))
    }
    signal.throwIfAborted()
    const failed=pending.filter(f=>!f.days).length
    indexNote=!files.length?(manual?'Add JSONL files or a folder to see daily counts.':'No logs found. Try another source or choose files manually.'):'Select a day or two dates for a range.'+(failed?' '+failed+' files unreadable.':'')
    if(files.length&&!files.some(f=>Object.keys(f.days||{}).length))indexNote='No recognized events in these logs. '+failed+' files unreadable.'
    const skipped=files.reduce((n,f)=>n+(f.skipped||0),0)
    if(skipped)indexNote+=' '+skipped+' invalid or oversized lines skipped.'
    if(unindexedUntil!==-Infinity)indexNote+=' Select an earlier date to count older logs.'
  }catch{if(!signal.aborted){indexed=[];indexNote='Indexing failed. Check the launcher or choose files manually.'}}
  finally{
    if(scan===controller){
      scan=null;$('progress').hidden=true
      if(!signal.aborted)renderCalendar()
    }
  }
}
function count(){
  $('count').textContent=selected.size+' of '+available.length+' files selected'
  if(!job)$('import').disabled=!settings&&(!!scan||!matching.length)
  $('filters').hidden=settings||!manual||!available.length
}
function list(){
  $('list').replaceChildren()
  if(!$("reviewFiles").open){count();return}
  for(const f of available){
    const row=document.createElement('label'),box=document.createElement('input')
    box.type='checkbox';box.checked=selected.has(f.id)
    box.onchange=()=>{
      if(box.checked)selected.add(f.id);else selected.delete(f.id);renderCalendar()
    }
    row.append(box,(f.child?'↳ ':'')+f.src+' · '+new Date(f.mtime).toLocaleString()+' · '+Math.ceil(f.size/1024)+' KB')
    $('list').append(row)
  }
  count()
}
$('reviewFiles').ontoggle=list
function addFiles(files){
  const keys=new Set(available.map(f=>f.key))
  for(const f of files){
    if(keys.has(f.key))continue
    keys.add(f.key);available.push(f);selected.add(f.id)
  }
  available.sort((a,b)=>b.mtime-a.mtime)
  $('note').textContent=available.length?'Replay uses event timestamps. Add another folder to combine sources.':'No JSONL files found. Choose a folder containing session logs.'
  list();return refreshIndex()
}
$('all').onclick=()=>{selected=new Set(available.map(f=>f.id));list();renderCalendar()}
$('clear').onclick=()=>{selected.clear();available=[];addFiles([]);$('note').textContent='Ready for a new selection.'}
function addLocal(input){
  const files=[...input.files].filter(f=>/\.jsonl$/i.test(f.name)).map(f=>({
    id:f,key:JSON.stringify([f.name,f.size,f.lastModified,f.webkitRelativePath||'']),
    src:f.name.startsWith('rollout-')?'Codex':'JSONL',mtime:f.lastModified,size:f.size,
    child:f.webkitRelativePath?.includes('/subagents/')
  }))
  input.value='';return addFiles(files)
}
$('folder').onclick=()=>$('dir').click()
$('browse').onclick=()=>$('files').click()
$('dir').onchange=e=>addLocal(e.target)
$('files').onchange=e=>addLocal(e.target)
function busy(on){
  $('editFolders').disabled=on
  for(const id of ['folder','browse','manual','codex','claude','both','period','month','from','through','prevMonth','nextMonth','names','excerpts','clear','all'])$(id).disabled=on
  $('historyOptions').inert=on
  $('filters').hidden=on||!manual||!available.length
  $('progress').hidden=!on
  $('import').disabled=false
  $('import').textContent=on?'Cancel import':'Replay sessions'
  if(!on)count()
}
async function readRemote(path,signal,accept){
  const stream=await post(path,signal,{'X-Stream':'1'})
  let tail='',skipped
  for await(const chunk of stream.pipeThrough(new TextDecoderStream())){
    signal.throwIfAborted()
    const lines=(tail+chunk).split('\n');tail=lines.pop()
    for(const line of lines){
      const data=JSON.parse(line)
      if(Array.isArray(data))data.forEach(accept)
      else skipped=data.skipped
    }
  }
  if(skipped==null)throw Error('Incomplete session')
  return skipped
}
async function ingest(items,range={}){
  const warning=replayWarning(items.length,0)
  if(warning){$('note').textContent=warning;return}
  const records=[],budget=replayBudget()
  let skipped=0,failed=0
  const controller=new AbortController(),signal=controller.signal
  job=controller
  busy(true)
  const query=range.start!=null?'?start='+range.start+'&end='+range.end:''
  try{
    $('progress').max=items.length;$('progress').value=0
    // Read a small group in parallel but preserve session order for equal timestamps.
    for(let first=0;first<items.length;first+=4){
      signal.throwIfAborted()
      $('note').textContent='Reading '+(first+1)+' of '+items.length+' sessions · '+records.length.toLocaleString()+' events'
      const groups=await Promise.all(items.slice(first,first+4).map(async(file,offset)=>{
        const index=first+offset,group=[]
        const accept=e=>{
          e.agent=index
          const json=budget(e)
          // Detach excerpts from potentially much larger strings in manual files.
          group.push(typeof file==='string'?e:JSON.parse(json))
        }
        try{
          const invalid=typeof file==='string'
            ?await readRemote(file+query,signal,accept)
            :(await readEvents(file.stream().pipeThrough(new TextDecoderStream()),index,{
              ...range,signal,child:file.webkitRelativePath?.includes('/subagents/'),
              details:!!$('names').checked,excerpts:!!$('excerpts').checked,onEvent:accept
            })).skipped
          skipped+=invalid
          return group
        }catch(err){
          if(err instanceof ReplayLimit)controller.abort(err)
          signal.throwIfAborted();failed++;return []
        }
      }))
      for(const group of groups)for(const event of group)records.push(event)
      $('progress').value=first+groups.length
      if(first%16===12)await new Promise(resolve=>setTimeout(resolve,0))
    }
    signal.throwIfAborted()
    const warnings=(skipped?' · '+skipped+' invalid or oversized lines skipped':'')+(failed?' · '+failed+' unreadable files':'')
    if(!records.length){$('note').textContent='No activity in this selection. Try another date range.'+warnings;return}
    if($('groupFiles').checked&&$('names').checked)groupWorkspaceFiles(records)
    load(records,false,warnings)
  }catch(err){if(job===controller)$('note').textContent=signal.reason instanceof ReplayLimit?signal.reason.message:signal.aborted?'Import cancelled. Selection retained.':'Could not load sessions. Try a smaller date range.'}
  finally{if(job===controller){job=null;busy(false)}}
}
$('import').onclick=()=>{
  if(job){job.abort();return}
  if(settings)return verifyFeeds(true)
  if(scan||!matching.length)return
  return ingest(matching.map(f=>f.id),range())
}
let prev=performance.now(),idx=0
const ticks=$('ticks'),ctx=ticks.getContext('2d')
let bars=[]
function frame(ts){
  const delta=Math.max(0,Math.min(.1,(ts-prev)/1000));prev=ts
  if(!tower.ready()){
    tower.drawLoading(stageInsets)
    requestAnimationFrame(frame)
    return
  }
  if(!tower.valid()){$('status').textContent='Tower artwork unavailable. Reopen the full package.';return}
  updateCamera()
  const smart=tour&&$('speed').value==='fit'
  const rate=live?1:smart?10:parseFloat($('speed').value)||1
  if(live&&!events.length){
    arrangeTower([])
    tower.drawStage({viewport:stageInsets,now:0,delta,cinema:false,playing,actors:[],packages:0,ending:0,jump:seeked})
    seeked=false;requestAnimationFrame(frame);return
  }
  const advancing=playing&&!dialog.open&&!live
  let tourIndex=null
  if(smart&&pinned===null){
    tourTime??=tour.offset(now)
    if(advancing)tourTime+=delta
    const point=tour.sample(tourTime)
    now=point.at;tourIndex=point.index
  }else if(advancing){now+=delta*rate;pinned=null}
  if(!live&&now>=duration){
    now=duration
    if(playing&&!finished)ending=Math.min(1,ending+delta/1.8)
  }
  let low=0,high=events.length
  while(low<high){
    const mid=(low+high)>>>1
    if(events[mid].at<=now)low=mid+1
    else high=mid
  }
  idx=pinned??tourIndex??(low-1)
  const opening=live?firstLiveFrame:smart?tourTime<=delta:now<=delta*rate
  const onDuty=currentShift(events,idx,live&&pinned===null?(playing?Date.now():pausedAt):now,!!live&&pinned===null)
  const plan=arrangeTower(onDuty)
  let moments
  if(lastIndex!==idx){
    const restoring=seeked&&(!playing||!opening||live)
    const from=restoring?idx:live?-1:playedThrough
    moments=towerFrame(story,events,idx,from,live?lastSequence:null)
    playedThrough=idx
    if(live)for(const e of events)lastSequence=Math.max(lastSequence,e.seq||0)
    assignLenses(onDuty)
    $('day').selectedIndex=events[idx].day
    const fileOnly=events[idx].src==='Work Mode'
    $('coverage').hidden=!fileOnly
    if(fileOnly)$('coverage').textContent=events[idx].marker?'Helper activity reported by workspace markers.':
      events[idx].fileGroup!=null?'Estimated file groups · Agent identities unknown.':
      'File activity · One gnome per workspace. Individual agents are unknown.'
    activityUI.feed(idx,pinned!==null,towerSource)
  }
  const w=ticks.clientWidth
  if(ticks.width!==w||lastIndex===-1){
    ticks.width=w;ticks.height=38;bars=new Array(Math.max(1,Math.ceil(w/4))).fill(0)
    for(const e of events)bars[Math.floor(e.at/duration*bars.length)]++
  }
  lastIndex=idx
  const ratio=now/duration
  ctx.clearRect(0,0,w,38)
  bars.forEach((n,j)=>{
    const h=n?Math.min(34,12+Math.log(n+1)*8):3
    ctx.fillStyle=j*4<ratio*w?'#ffce80':'#835838';ctx.fillRect(j*4,(38-h)/2,2,h)
  })
  ctx.fillStyle='white';ctx.fillRect(ratio*w-1,0,2,38)
  $('clock').textContent=clock(now);$('seek').value=ratio*10000
  const waiting=onDuty.filter(e=>e.waiting&&(!towerSource||e.src===towerSource)).length
  showDispatches(towerSource?plan.counts[towerSource]:events[idx].packages,waiting,towerSource)
  tower.drawStage({viewport:stageInsets,moments,opening:seeked&&pinned===null&&opening,privateView:!!$('privacy').checked,now,delta,cinema:false,playing,actors:plan.visible,hidden:plan.hidden,packages:events[idx].packages,ending,focus:events[idx].agent,rate,whimsy:reducedMotion?'off':'both',whimsySeed,jump:seeked})
  if(live)firstLiveFrame=false
  if(ending>=1&&!finished){finished=true;showReport()}
  seeked=false
  requestAnimationFrame(frame)
}
function disconnect(){
  if(!live)return
  const watch=live;live=null
  clearTimeout(watch.timer);watch.controller.abort()
  if(watch.id)post('stop',undefined,{'X-Watch':watch.id}).catch(()=>{})
  document.body.classList.toggle('watching',false)
  $('replayWrites').hidden=$('stop').hidden=$('liveNote').hidden=true
  $('viewAll').disabled=$('reportBtn').disabled=false
}
$('replayWrites').onclick=()=>{
  const writes=events.filter(e=>e.src==='Work Mode')
  if(writes.length)load(writes,false,' · Work Mode activity')
}
$('stop').onclick=()=>{
  disconnect()
  if(events.length){
    const copy=events.slice()
    load(copy,false,' · stopped live feed')
    play(false);moveTo(events.at(-1).at)
  }else{example()}
}
function rememberHistory(){
  if(!live&&!demo)savedReplay={records:events,at:now,pin:pinned,playing:dialog.open?wasPlaying:playing,speed:$('speed').selectedIndex}
}
function startLive(){
  rememberHistory()
  disconnect()
  firstLiveFrame=true;lastSequence=0;story=towerStory([])
  live={source:'both',controller:new AbortController(),rev:-1,message:'Connecting…',headers:{
    'X-Names':$('names').checked?'1':'0','X-Excerpts':$('excerpts').checked?'1':'0'
  }}
  assignLenses([],true);demo=false;events=[];totals=[];idx=0;rewind()
  activityUI.bind([],false);activityUI.feed(0)
  document.body.classList.toggle('watching',true)
  $('badge').textContent='LIVE';$('day').hidden=true
  $('viewAll').disabled=$('reportBtn').disabled=true
  $('stop').hidden=$('liveNote').hidden=false
  showDispatches(0,0);contextText='Local live feed'
  labelScene();dialog.close();play(true)
  return pollLive(live)
}
async function pollLive(watch){
  if(watch!==live)return
  try{
    if(!playing)return
    const packet=await post('live/auto',watch.controller.signal,{
      ...watch.headers,'X-Revision':String(watch.rev),...(watch.id?{'X-Watch':watch.id}:{})
    })
    if(watch!==live){post('stop',undefined,{'X-Watch':packet.id}).catch(()=>{});return}
    watch.id=packet.id
    watch.source=packet.provider||'both'
    watch.sources=packet.sources;watch.config=packet.config;watch.defaults=packet.defaults
    $('open').disabled=false
    if(!playing)return
    if(packet.events){
      watch.rev=packet.rev
      events=timeline(packet.events)
      $('replayWrites').hidden=!events.some(e=>e.src==='Work Mode')
      story=towerStory(events)
      if(events.length){
        for(const e of events)e.day=new Date(e.t).toDateString()
        totals=production(events)
        activityUI.bind(events,false,true)
        now=events.at(-1).at;duration=now+5
        $('viewAll').disabled=$('reportBtn').disabled=false
        showSessionStats()
        $('sector').textContent=[...new Set(events.map(e=>e.src))].join(' + ').toUpperCase()
        lastIndex=-1
      }
    }
    watch.message=watchMessage(packet,watch)
  }catch(error){
    if(error.status===410){watch.id=null;watch.rev=-1;lastSequence=0;seeked=true}
    watch.message='Feed disconnected · Retrying… If this continues, restart the local launcher.'
  }finally{
    if(watch===live){
      if(playing)$('liveNote').textContent=watch.message
      watch.timer=setTimeout(()=>pollLive(watch),2000)
    }
  }
}

requestAnimationFrame(frame)
const entrance=/^#(observatory|skyport|forge|alchemy)(-demo)?$/.exec(globalThis.location?.hash)
if(entrance)tower.enterRoom(['observatory','skyport','forge','alchemy'].indexOf(entrance[1]))
if(entrance?.[2]||globalThis.location?.hash==='#tower-demo'){
  example()
  moveTo(14)
  fillWindow(true)
}else if(standalone)example()
else startLive()
