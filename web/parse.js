// Parser callers choose names and work details separately. The UI enables both.
// Never include raw tool payloads, system instructions, or thinking blocks.
export function leaf(path){
  if(typeof path!=='string')return ''
  const name=path.trim().split(/[\\/]/).pop()
  return /^[\p{L}\d_@. -]{1,84}$/u.test(name)&&!/(^\.|passwd|credential|secret|token|keychain|id_rsa|\.pem$|\.key$|[\w-]{33,})/i.test(name)?name:''
}
function summary(text,limit=1600){
  if(typeof text!=='string')return ''
  const plain=text.slice(0,limit*2)
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*/gi,'[redacted]')
    .replace(/(?:^|\s)[A-Z_][A-Z0-9_]{2,}=\S+/g,' [redacted]')
    .replace(/```[\s\S]*/g,'…')
    .replace(/(?:https?:\/\/|[~./]*\/|[A-Z]:\\)\S+|\S+@\S+|[\w+=-]{24,}/gi,'[…]')
    .replace(/(?:password|passwd|token|secret|api[_ -]?key|authorization|cookie|bearer)\b.*/ig,'[redacted]')
    .replace(/[\u0000-\u001f\u202a-\u202e]/g,' ').replace(/\s+/g,' ').trim()
  return plain.length>limit?plain.slice(0,limit-1)+'…':plain
}
// Only selected tool fields enter the journal. Never copy source patches or full output.
function workDetail(op,input,name){
  const a=params(input)
  if(op.kind==='Deploy drone'||op.kind==='Transmit')return summary(a.prompt||a.message,600)
  if(op.label==='Read file'&&Number.isSafeInteger(a.limit)&&a.limit>0){
    const start=Number.isSafeInteger(a.offset)&&a.offset>0?a.offset:1
    return 'Requested lines '+start+'–'+(start+a.limit-1)
  }
  if(op.kind==='Construct'){
    const patch=typeof input==='string'&&input.startsWith('*** Begin Patch')?input:''
    if(patch){
      const plus=(patch.match(/^\+(?!\+\+)/gm)||[]).length
      const minus=(patch.match(/^-(?!--)/gm)||[]).length
      if(plus||minus)return '+'+plus+' / −'+minus+' lines proposed'
    }
    if(typeof a.new_string==='string')return 'Edit · '+String(a.old_string||'').split('\n').length+' → '+a.new_string.split('\n').length+' lines'
    if(typeof a.content==='string')return 'Proposed lines · '+a.content.split('\n').length
  }
  if(a.query||a.pattern)return summary(a.query||a.pattern,240)
  const cmd=Array.isArray(a.command)?a.command.join(' '):a.cmd||a.command
  if(typeof cmd==='string'&&!/[\n\r]|<<|\b(?:echo|printf|export|env|curl|eval)\b|\s-[ce]\s/.test(cmd))return summary(cmd,260)
  if(op.kind==='Tool call')return summary(String(name||'').split('__').pop(),80)
  return ''
}
function outcome(output,failed){
  const value=Array.isArray(output)?output.filter(x=>x?.type==='text').map(x=>x.text).join('\n'):output
  if(typeof value!=='string')return ''
  const lines=value.slice(-12000).split('\n').map(l=>l.trim())
  const relevant=lines.filter(l=>/^(?:# )?(?:tests? |pass |fail |passed |failed |error[: ]|assertionerror|warning:|[0-9]+ (?:passed|failed)|✓ |✗ |built in )/i.test(l))
  if(failed&&!relevant.length){
    const reason=lines.find(l=>/permission denied|no such file|not found|timed out|could not|cannot |exception:|error:/i.test(l))
    if(reason)relevant.push(reason)
  }
  return summary(relevant.slice(-5).join(' · '),420)
}
function params(input){
  if(typeof input==='object'&&input)return input
  try{return JSON.parse(input)||{}}catch{return {}}
}
function operation(name,input){
  const a=params(input)
  const tool=String(name||'').split('__').pop().split('.').pop().toLowerCase()
  let file=leaf(a.file_path||a.path||a.notebook_path)
  if(/patch/.test(tool)&&typeof input==='string'){
    const paths=Array.from(input.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm),m=>leaf(m[1])).filter(Boolean)
    if(paths.length)file=paths[0]+(paths.length>1?' +'+(paths.length-1):'')
  }
  const op=(kind,label,filename='')=>({kind,label,...(filename?{file:filename}:{})})
  if(/spawn_agent|^(agent|task)$/.test(tool))return op('Deploy drone','Delegate a task')
  if(/send_message|sendmessage|followup_task/.test(tool))return op('Transmit','Message a teammate')
  if(/wait_agent/.test(tool))return op('Tool call','Wait for a teammate')
  if(tool==='write_stdin')return op('Execute','Continue terminal session')
  if(/^(?:multiedit|notebookedit|edit|write|patch|apply_patch|write_file|edit_file|create_file|replace_in_file|str_replace_editor)$/.test(tool))return op('Construct',/write|create/.test(tool)?'Write file':'Edit file',file)
  if(/web|fetch|browse/.test(tool))return op('Survey','Research online')
  if(/search|grep|glob/.test(tool))return op('Survey','Search the project',file)
  if(/^(?:read|read_file|view|view_image|open|open_file)$/.test(tool))return op('Survey','Read file',file)
  if(/^(?:bash|exec|exec_command|shell_command|shell|terminal|run_command|powershell)$/.test(tool)){
    const cmd=(Array.isArray(a.command)?a.command.join(' '):String(a.cmd||a.command||'')).slice(0,4000)
    if(/\b(npm (?:run )?test|node --test|vitest|jest|pytest|cargo test|go test|pnpm test|yarn test|unittest)\b/.test(cmd))return op('Execute','Run tests')
    if(/\b(lint|eslint|prettier|ruff|tsc)\b/.test(cmd))return op('Execute','Check code quality')
    if(/\b(build|make|webpack|esbuild)\b/.test(cmd))return op('Execute','Build project')
    if(/\bblender\b/i.test(cmd))return op('Execute','Run Blender')
    if(/\bgit (status|diff|log|show)\b/.test(cmd))return op('Survey','Inspect Git changes')
    if(/\bgit commit\b/.test(cmd))return op('Execute','Commit changes')
    if(/^(rg|find|grep|ls)\b/.test(cmd))return op('Survey','Search files')
    const read=/^(?:cat|head|tail)\s+(?:-\w+\s+)*(?:["'])?([^\s;"'|&]+)/.exec(cmd)
    if(read)return op('Survey','Read file',leaf(read[1]))
    return op('Execute','Run a command')
  }
  return op('Tool call','Call a tool')
}
export function parse(o,emit,state={calls:new Map()}){
  const p=o.payload||{},t=Date.parse(o.timestamp)
  if(o.isSidechain===true||o.type==='session_meta'&&p.source?.subagent)state.child=true
  if(!Number.isFinite(t))return
  const src=['user','assistant'].includes(o.type)?'Claude Code':'Codex'
  if(state.details===true){
    const project=leaf(o.cwd||p.cwd)
    if(project)state.project=project
  }
  function add(kind,label,data={}){
    emit({t,kind,src,label,...(state.child?{child:true}:{}),...(state.calls.size?{pending:true}:{}),...(state.project?{project:state.project}:{}),...data})
  }
  function call(name,input,id){
    const op=operation(name,input)
    if(/(?:AskUserQuestion|request_user_input|request_user_input_async)$/i.test(name)){
      op.kind='Tool call';op.label='Waiting for input';op.needsInput=true
    }
    if(state.details!==true)delete op.file
    if(state.excerpts){
      const a=params(input)
      const text=a.description||a.explanation||a.justification
      const purpose=typeof text==='string'?summary(text,320):''
      op.detail=workDetail(op,input,name)||purpose
      if(purpose&&op.detail!==purpose)op.purpose=purpose
      if(op.detail&&op.detail!==purpose&&(a.cmd||a.command)&&!a.pattern&&!a.query)op.command=true
    }
    if(typeof id==='number'||typeof id==='string'&&id.length<=512){
      if(state.calls.size>=4096)state.calls.delete(state.calls.keys().next().value)
      state.calls.set(id,{...op,t})
    }
    add(op.kind,op.label,{...(op.command?{command:true}:{}),...(op.purpose?{purpose:op.purpose}:{}),...(op.needsInput?{needsInput:true}:{}),...(op.file?{file:op.file}:{}),...(op.detail?{detail:op.detail}:{})})
  }
  function result(id,failed,code,output){
    const op=state.calls.get(id);state.calls.delete(id)
    const fields=op?{action:op.kind,elapsed:Math.max(0,t-op.t),...(op.file?{file:op.file}:{})}:{}
    if(Number.isInteger(code))fields.code=code
    if(state.excerpts){
      if(op?.detail)fields.detail=op.detail
      if(op?.purpose)fields.purpose=op.purpose
      if(op?.command)fields.command=true
      const note=failed||op?.kind==='Execute'?outcome(output,failed):''
      if(note)fields.outcome=note
    }
    if(op?.needsInput)fields.answered=true
    add(failed?'Fault':'Tool result',op?.needsInput?'Input received':op?.label||'Tool output',fields)
  }
  function message(role,content){
    const text=typeof content==='string'?content:Array.isArray(content)?content
      .filter(b=>['text','input_text','output_text'].includes(b?.type)&&typeof b.text==='string')
      .map(b=>b.text).join(' '):''
    const trimmed=text.replace(/^\s*<in-app-browser-context\b[^>]*>[\s\S]*?<\/in-app-browser-context>\s*(?:## My request:\s*)?/i,'').trim()
    if(!trimmed||/^<(?:in-app-browser-context|environment_context|system-reminder|permissions instructions|turn_aborted|local-command|command-name|task-notification|developer_instructions|user_instructions|ide_opened_file)|^# AGENTS\.md instructions/i.test(trimmed))return
    const user=role==='user'
    const excerpt=summary(trimmed)
    // Some Codex versions write both an event_msg and a response_item for one message.
    if(src==='Codex'){
      const old=state[role]
      if(old&&old.type!==o.type&&Math.abs(t-old.t)<10000&&old.excerpt===excerpt){delete state[role];return}
      state[role]={type:o.type,t,excerpt}
    }
    const stop=o.message?.stop_reason
    const hasTools=Array.isArray(content)&&content.some(b=>b?.type==='tool_use')
    const final=!user&&(p.phase==='final_answer'||src==='Claude Code'&&!hasTools&&!state.calls.size&&
      (stop==='end_turn'||stop==='stop_sequence'||!stop))
    add(user?'Request':'Response',user?'User request':p.phase==='commentary'?'Progress update':'Assistant reply',
      {...(final?{final:true}:{}),...(state.excerpts?{excerpt}:{})})
  }
  if(o.type==='event_msg'){
    if(p.type==='user_message')message('user',p.message)
    if(p.type==='agent_message')message('assistant',p.message)
    const info={task_started:['Launch','Turn started'],task_complete:['Return','Turn ended'],turn_aborted:['Aborted','Turn cancelled'],error:['Fault','Runtime error']}[p.type]
    if(Array.isArray(info))add(...info)
  }
  if(o.type==='response_item'){
    if(['function_call','custom_tool_call'].includes(p.type))call(p.name,p.arguments??p.input,p.call_id)
    if(['function_call_output','custom_tool_call_output'].includes(p.type)){
      const structured=typeof p.output==='string'&&p.output.startsWith('{')&&p.output.length<32000?params(p.output):p.output
      const match=typeof p.output==='string'&&/(?:^|\n)(?:Process exited with code |Exit code: )(-?\d+)\b/.exec(p.output.slice(0,350))
      const code=match?Number(match[1]):structured?.metadata?.exit_code
      result(p.call_id,p.status==='failed'||(Number.isInteger(code)&&code!==0),code,structured?.output??p.output)
    }
    if(p.type==='message'&&['assistant','user'].includes(p.role))message(p.role,p.content)
  }
  if(src==='Claude Code'){
    const blocks=o.message?.content
    if(o.type==='assistant'){
      if(Array.isArray(blocks))for(const b of blocks)if(b?.type==='tool_use')call(b.name,b.input,b.id)
      message('assistant',blocks)
    }else{
      const results=Array.isArray(blocks)?blocks.filter(b=>b?.type==='tool_result'):[]
      if(results.length)results.forEach(b=>result(b.tool_use_id,b.is_error,undefined,b.content))
      else if(!o.isMeta)message('user',blocks)
    }
  }
}
export function last30Days(now=new Date()){return recentDays(30,now)}
export function recentDays(count,now=new Date()){
  const first=new Date(now)
  first.setHours(0,0,0,0)
  first.setDate(first.getDate()-count+1)
  return {start:+first,end:+now+1}
}
export function dateRange(first,last=first){
  function midnight(value){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Invalid date')
    const [y,m,d]=value.split('-').map(Number),date=new Date(y,m-1,d)
    if(date.getFullYear()!==y||date.getMonth()!==m-1||date.getDate()!==d)throw Error('Invalid date')
    return date
  }
  const start=+midnight(first),until=midnight(last||first)
  if(+until<start)throw Error('Reversed dates')
  return {start,end:until.setDate(until.getDate()+1)}
}
export function monthRange(value){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))throw Error('Choose a valid month')
  const [y,m]=value.split('-').map(Number)
  return {start:+new Date(y,m-1,1),end:+new Date(y,m,1)}
}
// Raw files are streamed. Bound the events retained for search and seeking separately.
export const replayLimits=Object.freeze({files:2000,events:100000,bytes:32*1024*1024,line:4*1024*1024})
export function replayWarning(files,events){
  if(files>replayLimits.files||events>replayLimits.events)
    return 'Replay limit exceeded. Choose fewer dates or files to stay within 2,000 sessions and 100,000 events.'
  return ''
}
export class ReplayLimit extends Error {}
export function replayBudget(){
  const encoder=new TextEncoder()
  let count=0,bytes=0
  return event=>{
    const warning=replayWarning(0,++count)
    if(warning)throw new ReplayLimit(warning)
    const json=JSON.stringify(event)
    bytes+=encoder.encode(json).byteLength
    if(bytes>replayLimits.bytes)throw new ReplayLimit('Replay exceeds 32 MiB of event data. Choose fewer days or disable text summaries under Journal details and privacy.')
    return json
  }
}
export async function readEvents(stream,agent,{start=-Infinity,end=Infinity,signal,onEvent,details=false,excerpts=false,child=false}={}){
  const state={calls:new Map(),details,excerpts,child}
  const out=[],budget=onEvent?null:replayBudget()
  let tail='',skipped=0,discard=false
  function line(s){
    if(!s.trim())return
    try{
      parse(JSON.parse(s),e=>{
        if(e.t<start||e.t>=end)return
        if(onEvent)onEvent(e)
        else out.push(JSON.parse(budget({...e,agent})))
      },state)
    }catch(err){
      if(err instanceof ReplayLimit)throw err
      skipped++
    }
  }
  for await(const chunk of stream){
    signal?.throwIfAborted()
    // Drop an oversized record through its newline without accumulating more chunks.
    let pos=0
    while(pos<chunk.length){
      const next=chunk.indexOf('\n',pos),stop=next<0?chunk.length:next
      if(!discard&&tail.length+stop-pos>replayLimits.line){
        tail='';discard=true;skipped++
      }
      if(!discard)tail+=chunk.slice(pos,stop)
      if(next<0)break
      if(!discard)line(tail)
      tail='';discard=false;pos=next+1
    }
  }
  if(!discard)line(tail)
  return {events:out,skipped}
}
export function timeline(events){
  const sorted=events.sort((a,b)=>a.t-b.t)
  let last=sorted[0]?.t,at=0
  for(const e of sorted){
    at+=Math.min(8,(e.t-last)/1000);last=e.t
    e.at=at
  }
  return sorted
}

export function production(log){
  const totals={Request:0,Construct:0,Fault:0,Response:0,'Deploy drone':0}
  const days=new Map(),team=new Set()
  for(const e of log){
    team.add(e.agent)
    if(Object.hasOwn(totals,e.kind))totals[e.kind]++
    e.packages=totals.Response
    const day=days.get(e.day)||{count:0,t:e.t}
    day.count++;days.set(e.day,day)
  }
  const peak=[...days.values()].sort((a,b)=>b.count-a.count)[0]
  return [[log.some(e=>e.fileGroup!=null)?'Replay tracks':log.some(e=>e.src==='Work Mode')?'Sessions and workspaces':'Session files',team.size],['Requests',totals.Request],['Edit calls',totals.Construct],['Delegation calls',totals['Deploy drone']],['Faults',totals.Fault],['Responses',totals.Response],['Recorded events',log.length],['Busiest day',new Date(peak.t).toLocaleDateString()]]
}

// Count only supported events. Never retain payloads in the calendar index.
export function dateKey(value){
  const d=new Date(value)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export async function indexDays(stream,signal){
  const days={}
  let start=Infinity,end=-Infinity,key,helper=false
  const {skipped}=await readEvents(stream,0,{signal,onEvent({t,child}){
    if(child)helper=true
    if(t<start||t>=end){
      const d=new Date(t)
      key=dateKey(d)
      start=d.setHours(0,0,0,0);end=d.setDate(d.getDate()+1)
    }
    days[key]=(days[key]||0)+1
  }})
  return {days,skipped,...(helper?{child:true}:{})}
}
export function summarize(files,range){
  const daily=new Map(),helpers=new Map(),matches=[]
  const first=range.start==null?null:dateKey(range.start),last=first&&dateKey(range.end-1)
  let events=0,bytes=0
  for(const file of files){
    let selected=false
    for(const [day,n] of Object.entries(file.days||{})){
      daily.set(day,(daily.get(day)||0)+1)
      if(file.child)helpers.set(day,(helpers.get(day)||0)+1)
      if(!first||day>=first&&day<=last){
        events+=n;selected=true
      }
    }
    if(selected){matches.push(file);bytes+=file.size}
  }
  return {daily,helpers,matches,events,bytes}
}

// Infer file families only from repeated names within one workspace and local day.
// These visual tracks never become sub-agents or count toward provider thresholds.
export function groupWorkspaceFiles(records){
  const groups=new Map(),reported=new Set()
  let next=0
  for(const e of records){
    next=Math.max(next,e.agent+1)
    if(e.src!=='Work Mode')continue
    const key=(e.workspaceId??e.agent)+'/'+dateKey(e.t)
    if(e.marker){reported.add(key);continue}
    if(!e.file)continue
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(e)
  }
  for(const [key,items] of groups){
    if(reported.has(key))continue
    const stem=e=>e.file.replace(/\.[^.]+$/,'').toLowerCase()
    const names=new Set(items.map(stem)),families=new Map()
    for(const name of names){
      for(let i=4;i<name.length;i++){
        const prefix=name.slice(0,i)
        if(names.has(prefix)&&!/^[-_ ]?\d+$/.test(name.slice(i)))families.set(prefix,(families.get(prefix)||0)+1)
      }
    }
    const ids=new Map()
    for(const [name,count] of families)if(count>=3)ids.set(name,ids.size)
    if(ids.size<2)continue
    const matches=items.map(e=>{
      const name=stem(e)
      for(let i=name.length;i>=4;i--){
        const prefix=name.slice(0,i)
        if(ids.has(prefix))return prefix
      }
    })
    if(new Set(matches.filter(Boolean)).size<2)continue
    const base=next;next+=ids.size
    items.forEach((e,i)=>{
      e.workspaceId??=e.agent
      e.fileGroup=matches[i]||''
      if(matches[i])e.agent=base+ids.get(matches[i])
    })
  }
}
