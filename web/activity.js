import {roomFor,roomNames,lensColor} from './tower.js'


// Bind the same labels and privacy rules to the compact feed and full history.
export function describe(e,privateView=false){
  const parts=[e.label||e.kind]
  if(e.file&&!privateView)parts.push(e.file)
  if(e.kind==='Fault')parts.push('failed')
  if(e.kind==='Tool result')parts.push(e.code===0?'completed':'returned')
  return parts.join(' · ')
}
export function durationLabel(e){
  const d=e.elapsed
  return d==null?'':d<1000?d+' ms':d<60000?(d/1000).toFixed(1)+' s':Math.floor(d/60000)+'m '+Math.floor((d%60000)/1000)+'s'
}
// Paths are fixed artwork. Session text is always inserted as text nodes.
const journalMarks=new Map([
  ['Request','M20 11a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 20l1.3-4.6A8.5 8.5 0 1 1 20 11ZM8 9h7m-7 4h4'],
  ['Response','M3 21 15 9M6 18l1-7L15 3a4.2 4.2 0 0 1 6 6l-3 3h-4l2 2-3 3-7 1Z'],
  ['Survey','M16.5 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15.5l5 5'],
  ['Construct','M4 20l1-5L17 3l4 4L9 19l-5 1Zm10-14 4 4M5 15l4 4m4 1h7'],
  ['Execute','M4 6l6 6-6 6M12 18h8'],
  ['Transmit','M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3'],
  ['Deploy drone','M9 5h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 10v3m-6 3v-3h12v3'],
  ['Launch','M5 12h14m-7-7 7 7-7 7'],
  ['Return','M4 12l5 5L20 6'],
  ['Tool result','M20 5v6a4 4 0 0 1-4 4H4m5-5-5 5 5 5'],
  ['Fault','M12 3 2 20h20L12 3Zm0 6v4m0 3v.4'],
  ['Aborted','M6 6l12 12M6 18 18 6'],
  ['File change','M14 3H5v18h14V8l-5-5Zm0 0v5h5M9 12h6m-6 4h4']
])
export function logPanel({jump,play,clock}){
  const el=id=>document.getElementById(id)
  const history=el('history'), rows=el('rows')
  const pageSize=40
  let log=[],demoMode=false,privateView=false,prior=false,results=[],page=0,current=0
  let sourceFilter='',timer,exactAgent=null,pin=false,expanded=false
  const stamp=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
  const shortTime=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  const number=e=>String(e.agent+1).padStart(2,'0')
  const name=e=>'Gnome '+number(e)
  const at=e=>demoMode?clock(e.at):stamp.format(e.t)
  const station=e=>roomNames[roomFor(e)]
  function context(e,format='full'){
    const who=e.marker?'Reported helper':e.fileGroup?'File group':e.fileGroup===''?'Shared files':e.src==='Work Mode'?'Workspace':'Gnome'
    if(format==='compact'){
      const provider=e.src==='Claude Code'?'Claude':e.src
      return provider+' · '+(e.child&&!e.marker?'Sub-agent':who)+' '+number(e)
    }
    const fields=[e.src,who+' '+number(e)]
    if(e.fileGroup&&!privateView)fields.push(e.fileGroup)
    if(e.child)fields.push('Sub-agent')
    if(!privateView&&e.project)fields.push(e.project)
    if(format==='full')fields.push(at(e))
    return fields.join('  ·  ')
  }
  function extra(e){
    const pieces=[station(e),durationLabel(e)]
    if(e.code!=null)pieces.push('Exit '+e.code)
    if(!privateView){
      if(e.excerpt)pieces.unshift(e.excerpt)
      if(e.detail)pieces.unshift(e.detail)
      if(e.purpose)pieces.unshift(e.purpose)
      if(e.outcome)pieces.unshift(e.outcome)
      if(e.assignment&&!e.excerpt)pieces.push('Task · '+e.assignment.slice(0,240))
    }
    return pieces.filter(Boolean).join('  ·  ')
  }
  function preview(e){
    const detail=privateView?'':[e.outcome,e.excerpt,e.purpose,e.file,e.detail,e.assignment]
      .find(text=>text&&text!=='[…]'&&text!=='…')
    const result=e.kind==='Tool result'?(e.code===0?'Completed':'Returned'):''
    const exit=e.code!=null&&!(result&&e.code===0)?'Exit '+e.code:''
    return [result,durationLabel(e),exit,detail].filter(Boolean).join(' · ')
  }
  const agents=new Map()
  let following=null,optionsKey=''
  function field(parent,label,text,code=false){
    if(!text)return
    const line=document.createElement('span'),key=document.createElement('b')
    line.className='journalField'
    line.setAttribute('data-field',label)
    key.textContent=label
    const value=document.createElement(code?'code':'span')
    value.textContent=text
    line.append(key);line.append(value);parent.append(line)
  }
  function toolFields(parent,e){
    if(!e)return
    const action=e.action||e.kind
    if(!privateView){
      field(parent,'Purpose',e.purpose)
      const label=action==='Deploy drone'?'Assignment':action==='Transmit'?'Message':action==='Construct'?'Change':
        e.command?'Command':'Details'
      field(parent,label,e.detail,e.command)
      field(parent,e.kind==='Fault'?'Error':'Result',e.outcome)
    }
    const status=[durationLabel(e),e.code!=null?'Exit '+e.code:''].filter(Boolean)
    if(status.length)field(parent,'Execution',status.join(' · '))
  }
  function showWork(index,provider){
    const box=el('workDetails'),select=el('followAgent')
    box.replaceChildren()
    const choices=[]
    for(const [agent,entries] of agents){
      const first=log[entries[0]]
      if(entries[0]<=index&&(!provider||first.src===provider))choices.push(agent)
    }
    if(!choices.includes(following))following=null
    const key=provider+'|'+choices.join(',')
    if(optionsKey!==key){
      optionsKey=key
      select.replaceChildren()
      for(const agent of [null,...choices]){
        const option=document.createElement('option')
        option.value=agent===null?'':String(agent)
        const first=agent===null?null:log[agents.get(agent)[0]]
        option.textContent=first?name(first)+' · '+first.src+(first.child?' · Sub-agent':''):'Latest activity'
        select.append(option)
      }
    }
    select.value=following===null?'':String(following)
    select.disabled=!choices.length
    el('recentTitle').textContent=following===null?'Recent activity':'Gnome '+number({agent:following})+' history'
    let i=index
    if(following!==null){
      const entries=agents.get(following)
      let lo=0,hi=entries.length
      while(lo<hi){
        const mid=(lo+hi)>>>1
        if(entries[mid]<=index)lo=mid+1
        else hi=mid
      }
      i=entries[lo-1]
    }else while(i>=0&&provider&&log[i].src!==provider)i--
    if(i<0){
      field(box,'Status','Waiting for recorded activity')
      return -1
    }
    const e=log[i],files=new Set()
    let reply,tool,result,edits=0,errors=0,reads=0,runs=0,delegated=0
    for(let k=i;k>=0;k=previous[k]){
      const item=log[k]
      if(item.kind==='Request'||item.kind==='Launch'||(k!==i&&['Return','Aborted'].includes(item.kind)))break
      if(item.kind==='Response'&&item.excerpt)reply??=item
      if(['Tool result','Fault'].includes(item.kind)&&(item.outcome||item.code!=null))result??=item
      if(!['Response','Return','Aborted'].includes(item.kind))tool??=item
      if(item.kind==='Construct'||item.kind==='File change'){
        edits++
        if(item.file)files.add(item.file)
      }
      if(item.kind==='Fault')errors++
      if(item.kind==='Survey')reads++
      if(item.kind==='Execute')runs++
      if(item.kind==='Deploy drone')delegated++
    }
    field(box,'Source',context(e))
    const request=e.kind==='Request'?e.excerpt:e.assignment
    if(!privateView)field(box,e.child?'Assignment':'Request',request)
    field(box,'Latest',describe(e,privateView)+' · '+station(e))
    if(tool&&tool!==e)field(box,'Last action',describe(tool,privateView))
    toolFields(box,tool)
    if(reply&&!privateView)field(box,reply.final?'Reply':'Update',reply.excerpt)
    if(result&&result!==tool){
      const note=[describe(result,privateView),!privateView&&result.outcome,result.code!=null?'Exit '+result.code:''].filter(Boolean)
      field(box,'Last result',note.join(' · '))
    }
    if(edits){
      const list=privateView?'':[...files].slice(0,6).join(', ')+(files.size>6?' +'+(files.size-6):'')
      field(box,e.src==='Work Mode'?'File changes':'Edit calls',[edits,list].filter(Boolean).join(' · '))
    }
    const counts=[[reads,'inspection'],[runs,'command'],[delegated,'delegation'],[errors,'error']]
    field(box,'This turn',counts.filter(([n])=>n).map(([n,label])=>n+' '+label+(n===1?'':'s')).join(' · '))
    if(e.src==='Work Mode'&&!e.marker)field(box,'Evidence','File timestamps only. The task and author are unknown.')
    else if(privateView)field(box,'Privacy','Names and text are hidden.')
    else if(!request&&!reply&&!tool?.detail&&!result?.outcome&&!e.file)field(box,'Details','No task text or tool details available for this turn.')
    return i
  }
  let previous=[]
  el('followAgent').onchange=()=>{
    const value=el('followAgent').value
    following=value===''?null:Number(value)
    feed(current,pin)
  }
  el('hideDetails').onclick=()=>{
    el('privacy').checked=!privateView
    el('privacy').onchange()
  }
  function row(i,full){
    const e=log[i],b=document.createElement('button')
    const rich=full||expanded
    b.className='event'+(rich?' detailed':'')+(i===current?' current':'')
    b.style.setProperty('--lens',lensColor(e.agent))
    const description=describe(e,privateView)+' · '+context(e)+' · '+station(e)
    b.setAttribute('aria-label','Jump to '+description)
    b.title=rich?'Pause and inspect this event':description+'\nPause and inspect this event'
    // Compact entries show the filename and result in the detail line.
    const title=rich?describe(e,privateView):e.kind==='Fault'?describe(e,true):e.label||e.kind
    const fields=[['strong',title],['span',context(e,rich?'source':'compact')],['small',station(e)]]
    if(!rich){
      const detail=preview(e)
      if(detail)fields.push(['em',detail])
    }
    fields.push(['time',rich||demoMode?at(e):shortTime.format(e.t)])
    for(const [tag,text] of fields){
      const child=document.createElement(tag)
      if(tag==='span')child.className='eventMeta'
      child.textContent=text;b.append(child)
    }
    const mark=document.createElement('span')
    mark.className='journalMark'
    mark.setAttribute('aria-hidden','true')
    const path=journalMarks.get(e.kind)||'M4 5h16v14H4zM8 9l3 3-3 3m5 0h3'
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'
    b.setAttribute('data-kind',e.kind)
    b.append(mark)
    if(rich){
      if(!privateView){
        field(b,e.kind==='Request'?'Request':e.final?'Reply':'Update',e.excerpt)
        if(full&&!e.excerpt)field(b,'Task',e.assignment)
      }
      toolFields(b,e)
    }
    b.onclick=()=>{
      if(full)history.close()
      jump(i)
    }
    return b
  }
  function feed(index,pinned=false,provider=sourceFilter){
    sourceFilter=provider
    current=index;pin=pinned
    el('workPanel').hidden=!expanded
    const start=expanded?showWork(log[index]?index:-1,provider):index
    if(!expanded)el('workDetails').replaceChildren()
    const focus=el('pinnedEvent'), e=log[index]
    if(!e){focus.hidden=true;el('feed').replaceChildren();return}
    focus.hidden=!pin
    focus.textContent=pin?[name(e),describe(e,privateView),station(e)].join('  /  '):''
    el('feed').replaceChildren()
    for(let i=start,left=expanded?30:5;i>=0&&left;i=expanded&&following!==null?previous[i]:i-1){
      if(provider&&log[i].src!==provider)continue
      el('feed').append(row(i,false));left--
    }
  }
  function show(){
    const first=page*pageSize,last=Math.min(results.length,first+pageSize)
    rows.replaceChildren()
    el('matches').textContent=results.length?(first+1)+'–'+last+' of '+results.length.toLocaleString()+(results.length===1?' event':' events'):'No matching events'
    for(let i=first;i<last;i++)rows.append(row(results[i],true))
    el('earlier').disabled=first===0;el('later').disabled=last===results.length
    rows.scrollTop=0
  }
  function search(near=false){
    const query=exactAgent!==null?[]:el('search').value.toLowerCase().trim().split(/\s+/).filter(Boolean)
    const who=el('filterTeam').value,kind=el('filterKind').value
    results=[];let start=0
    for(let i=0;i<log.length;i++){
      const e=log[i]
      if(exactAgent!==null&&!(exactAgent instanceof Set?exactAgent.has(e.agent):e.agent===exactAgent))continue
      if(who&&e.src!==who||kind&&kind!==e.kind)continue
      if(query.length){
        const hay=[describe(e,privateView),context(e),extra(e)].join(' ').toLowerCase()
        if(!query.every(q=>hay.includes(q)))continue
      }
      if(i<=current)start=results.length
      results.push(i)
    }
    page=near?Math.floor(start/pageSize):0;show()
    if(near)rows.querySelector?.('.current')?.scrollIntoView({block:'center'})
  }
  function filterLabel(){
    if(exactAgent instanceof Set)return exactAgent.size===1?name({agent:[...exactAgent][0]}):exactAgent.size+' grouped gnomes'
    return exactAgent===null?'':name({agent:exactAgent})
  }
  function close(){history.close();play(prior)}
  function open(playing,agent,provider=''){
    clearTimeout(timer);prior=playing;play(false)
    exactAgent=agent??null
    el('search').value=filterLabel()
    el('filterKind').value='';el('filterTeam').value=provider
    history.showModal();search(true)
  }
  el('back').onclick=close
  history.oncancel=()=>play(prior)
  el('search').oninput=()=>{exactAgent=null;clearTimeout(timer);timer=setTimeout(()=>search(),140)}
  el('filterTeam').onchange=el('filterKind').onchange=()=>search()
  el('earlier').onclick=()=>{page--;show()}
  el('later').onclick=()=>{page++;show()}
  el('privacy').onchange=()=>{
    privateView=el('privacy').checked
    el('hideDetails').textContent=privateView?'Show names & text':'Hide names & text'
    el('hideDetails').setAttribute('aria-pressed',String(privateView))
    el('search').value=filterLabel();feed(current,pin)
    if(history.open||results.length)search(true)
  }
  return {open,feed,openFeed(playing,provider){open(playing,expanded?following:null,provider)},expand(value){expanded=value;feed(current,pin)},bind(list,isDemo,refresh=false){
    if(!refresh)following=null
    agents.clear();optionsKey=''
    previous=new Int32Array(list.length)
    clearTimeout(timer);sourceFilter='';log=list;results=[];demoMode=isDemo;current=0;exactAgent=null
    const tasks=new Map()
    for(const [i,e] of list.entries()){
      if(!agents.has(e.agent))agents.set(e.agent,[])
      const entries=agents.get(e.agent)
      previous[i]=entries.at(-1)??-1
      entries.push(i)
      delete e.assignment
      if(e.kind==='Request')tasks.set(e.agent,e.excerpt)
      else if(e.kind!=='Launch'&&tasks.get(e.agent))e.assignment=tasks.get(e.agent)
      if(['Return','Launch','Aborted'].includes(e.kind))tasks.delete(e.agent)
    }
    rows.replaceChildren();el('search').value=''
  }}
}
