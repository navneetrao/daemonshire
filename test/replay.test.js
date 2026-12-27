import test from 'node:test'
import assert from 'node:assert/strict'
import {production,readEvents,timeline} from '../web/parse.js'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const stamp='2026-03-01T01:00:00Z'
const record=(type,payload)=>JSON.stringify({timestamp:stamp,type,payload})
test('Codex filters raw input, output and hidden records, even over chunk boundaries',async()=>{
 const raw=[record('session_meta',{cwd:'sensitive'}),record('event_msg',{type:'task_started'}),record('response_item',{type:'function_call',name:'spawn_agent',arguments:'sensitive'}),record('response_item',{type:'function_call_output',output:'sensitive'}),record('event_msg',{type:'task_complete'})].join('\n')
 const {events}=await readEvents([raw.slice(0,49),raw.slice(49)],1)
 assert.deepEqual(events.map(e=>e.kind),['Launch','Deploy drone','Tool result','Return'])
 assert.ok(!JSON.stringify(events).includes('sensitive'))
})
test('Claude Code tools, failed tool and damaged line',async()=>{
 const row=(type,content)=>JSON.stringify({timestamp:stamp,type,message:{content}})
 const {events,skipped}=await readEvents([[row('assistant',[{type:'tool_use',name:'Agent'},{type:'tool_use',name:'Edit'}]),'broken',row('user',[{type:'tool_result',is_error:true}])].join('\n')],2)
 assert.equal(skipped,1);assert.deepEqual(events.map(e=>e.kind),['Deploy drone','Construct','Fault'])
 assert.ok(events.every(e=>e.src==='Claude Code'))
})
test('timeline preserves concurrency and caps long gaps',()=>{
 assert.deepEqual(timeline([{t:99999},{t:1000},{t:1000},{t:1100}]).map(e=>e.at),[0,0,.1,8.1])
})
test('standalone starts, renders, seeks, pauses and replays both formats with a mock canvas',async()=>{
 const source=readFileSync('daemonshire.html','utf8').split('<script type="module">')[1].split('</script>')[0]
 let frame,draws=0
 const noop=()=>{}
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),drawImage:()=>draws++,createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
 const el=()=>({clientWidth:1220,clientHeight:780,getContext:()=>ctx,classList:{contains:()=>false,toggle:noop},append(...items){this.children.push(...items)},setAttribute(key,val){this[key]=val},style:{setProperty:noop},children:[],replaceChildren(){this.children=[]},showModal:noop,removeAttribute:noop,close:noop,value:'1×'})
 const nodes={},doc={getElementById:id=>nodes[id]??=el(),querySelector:el,createElement:el,body:el()}
 const sandbox={document:doc,requestAnimationFrame:fn=>frame=fn,devicePixelRatio:1,window:{addEventListener:noop},performance,TextEncoder,TextDecoderStream,AbortController,setTimeout,clearTimeout}
 vm.runInNewContext(source,sandbox)
 assert.equal(nodes.demoMode['aria-pressed'],'true')
 assert.equal(nodes.badge.textContent,'DEMO')
 assert.ok(vm.runInNewContext("events.every(e=>e.project==='Daemonshire')",sandbox))
 frame(performance.now());assert.ok(draws>=4);nodes.play.onclick();nodes.seek.value=4000;nodes.seek.oninput({target:nodes.seek});frame(performance.now())
 assert.equal(nodes.clock.textContent,'00:40')
 const normal=vm.runInNewContext('stageInsets',sandbox)
 assert.equal(normal.left,0)
 assert.ok(normal.top+normal.bottom<150)
 nodes.fillStage.onclick()
 frame(performance.now())
 assert.equal(nodes.leaveStage.hidden,false)
 assert.deepEqual({...vm.runInNewContext('stageInsets',sandbox)},{left:0,top:0,bottom:0})
 nodes.leaveStage.onclick()
 nodes.zoomIn.onclick()
 frame(performance.now())
 assert.equal(nodes.fitTower.textContent,'125%')
 nodes.fitTower.onclick()
 frame(performance.now())
 assert.equal(nodes.fitTower.textContent,'100%')
 assert.equal(nodes.clock.textContent,'00:40')
 assert.match(readFileSync('web/index.html','utf8'),/Daemonshire/)
 assert.match(readFileSync('daemonshire.html','utf8').slice(0,300),/<title>Daemonshire<\/title>/)
 assert.match(readFileSync('web/index.html','utf8'),/id="brand">Daemonshire<\/div>/)
 assert.match(readFileSync('web/index.html','utf8'),/id="monitor" aria-expanded="false" aria-controls="journal">Expand Journal</)
 assert.equal(nodes.theme,undefined)
 assert.equal(nodes.floor,undefined)
 assert.equal(nodes.historyBtn,undefined)
 assert.equal(nodes.open.hidden,true)
 nodes.seek.oninput({target:{value:10000}})
 sandbox.play(true)
 for(let tick=1;tick<=54;tick++)frame(performance.now()+tick*110)
 assert.match(nodes.reportNote.textContent,/One dispatch/)
 assert.equal(nodes.reportLabel.textContent,'Daemonshire  /  Demo')
 assert.equal(nodes.honorsCount.textContent,'4 of 4 earned')
 assert.deepEqual(nodes.reportCounts.children.map(row=>row.children[0].textContent),
   ['Recorded events','Requests','Responses'])
 assert.deepEqual(nodes.metrics.children.map(row=>row.children[0].textContent),
   ['Session files','Edit calls','Delegation calls','Faults'])
 assert.equal(nodes.honors.children.length,4)
 assert.ok(nodes.honors.children.every(b=>!b.disabled))
 nodes.honors.children[3].onclick();frame(performance.now())
 // In this 12-worker demo, Gnome 10 fails in cycle 2 and recovers in cycle 3.
 assert.equal(nodes.clock.textContent,'00:33')
 assert.match(nodes.pinnedEvent.textContent,/Gnome 10/)
 assert.equal(nodes.play.textContent,'▶')
 nodes.reportBtn.onclick()
 nodes.again.onclick();frame(performance.now()+6000)
 assert.equal(nodes.clock.textContent,'00:00')
 const input=[record('event_msg',{type:'task_started'}),JSON.stringify({type:'assistant',timestamp:stamp,message:{content:[{type:'tool_use',name:'Agent'}]}})]
 await sandbox.ingest(input.map(s=>new Blob([s])))
 frame(performance.now())
 assert.match(nodes.stats.textContent,/2 sessions.*2 events/);assert.equal(nodes.badge.textContent,'LOCAL')
 const helper=new Blob([record('session_meta',{source:{subagent:{thread_spawn:{}}}})+'\n'+input[0]])
 await sandbox.ingest([new Blob([input[0]]),helper,helper])
 frame(performance.now())
 assert.equal(nodes.agentPeak.hidden,false)
 assert.match(nodes.agentPeak.textContent,/3 working/)
 nodes.agentPeak.onclick();frame(performance.now())
 assert.equal(nodes.play.textContent,'▶')
 assert.match(nodes.pinnedEvent.textContent,/Gnome 03/)
 nodes.seek.oninput({target:{value:0}})
 assert.equal(nodes.nextHelper.hidden,false)
 assert.match(nodes.nextHelper.textContent,/\(2\)/)
 nodes.nextHelper.onclick();frame(performance.now())
 assert.match(nodes.pinnedEvent.textContent,/Gnome 02/)
 assert.equal(nodes.play.textContent,'▶')
 nodes.nextHelper.onclick();frame(performance.now())
 assert.match(nodes.pinnedEvent.textContent,/Gnome 03/)
 assert.match(nodes.feed.children[0].children[1].textContent,/Sub-agent/)
 sandbox.load([{agent:0,t:Date.now(),kind:'File change',src:'Work Mode',station:2}],false)
 frame(performance.now())
 assert.equal(nodes.agentPeak.hidden,true)
 assert.equal(nodes.nextHelper.hidden,true)
 assert.equal(nodes.coverage.hidden,false)
 assert.match(nodes.coverage.textContent,/One gnome per workspace/)
 const files=Array.from({length:875},(_,i)=>{
   const day=new Date(2026,2,1+i%31,12,Math.floor(i/31))
   const event=JSON.parse(input[i%2]);event.timestamp=day.toISOString()
   const f=new Blob([JSON.stringify(event)])
   return Object.assign(f,{name:i+'.jsonl',lastModified:Date.now(),webkitRelativePath:'folder/'+i+'.jsonl'})
 })
 await sandbox.addLocal({files:files.slice(0,500)})
 await sandbox.addLocal({files:files.slice(500)})
 assert.match(nodes.count.textContent,/875 of 875/)
 nodes.month.value='2026-03';nodes.period.value='month';nodes.period.onchange()
 assert.match(nodes.selection.textContent,/875 sessions/)
 assert.equal(nodes.rangeOverview.hidden,false)
 assert.deepEqual(nodes.selectionCounts.children.map(row=>row.children.map(cell=>cell.textContent)),
   [['Sessions','875'],['Events','875']])
 const days=nodes.calendar.children.filter(b=>b.onclick)
 assert.equal(days[0].children[0].textContent,'29')
 days[1].onclick()
 assert.match(nodes.selection.textContent,/29 sessions/)
 days[0].onclick()
 assert.match(nodes.selection.textContent,/58 sessions/)
 assert.equal(nodes.selectionCounts.children[0].children[1].textContent,'58')
 nodes.through.value='2026-02-28';nodes.through.onchange()
 assert.equal(nodes.rangeOverview.hidden,true)
 assert.equal(nodes.import.disabled,true)
 assert.match(nodes.selection.textContent,/chronological order/)
 nodes.period.value='month';nodes.period.onchange()
 assert.equal(nodes.rangeOverview.hidden,false)
 await nodes.import.onclick()
 nodes.seek.value=9999;nodes.seek.oninput({target:nodes.seek});frame(performance.now())
 assert.match(nodes.stats.textContent,/875 sessions.*875 events/)
 assert.match(nodes.context.textContent,/31 active day/)
 assert.equal(nodes.day.selectedIndex,30)
 assert.equal(nodes.speed.selectedIndex,6)
 nodes.day.value='0';nodes.day.onchange();frame(performance.now())
 assert.equal(nodes.day.selectedIndex,0)
 // Files may have grown after the calendar scan. Never replace a working replay with a partial one.
 const crowded=new Blob([(input[0]+'\n').repeat(25001)])
 await sandbox.ingest([crowded,crowded,crowded,crowded])
 assert.match(nodes.note.textContent,/limit exceeded/)
 assert.match(nodes.stats.textContent,/875 sessions.*875 events/)
 assert.equal(nodes.import.disabled,false)
 // Exercise automatic discovery from the same application code.
 const today=new Date(),key=[today.getFullYear(),today.getMonth()+1,today.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
 const requests=[]
 const auto={...sandbox,fetch:async url=>{
   if(url==='/live/auto')return {ok:true,json:async()=>({id:'boot',rev:0,events:[],config:{provider:'both'}})}
   if(url==='/stop')return {ok:true,json:async()=>({})}
   requests.push(url)
   if(url==='/discover/codex')return {ok:true,json:async()=>[{id:'big',size:123,days:{[key]:100001}}]}
   if(url==='/discover/claude')return {ok:true,json:async()=>[{id:'a',size:90},{id:'b',size:100}]}
   if(url==='/days')return {ok:true,json:async()=>[{days:{[key]:1}},{days:{'2001-01-01':1}}]}
   return {ok:true,body:new Blob([JSON.stringify([{t:Date.now(),kind:'Launch',src:'Claude Code'}])+'\n{"skipped":0}\n']).stream()}
 }}
 const autoSource=source.replace('const standalone=true','const standalone=false')
 await vm.runInNewContext(autoSource,auto)
 assert.equal(nodes.liveMode['aria-pressed'],'true')
 assert.equal(nodes.badge.textContent,'LIVE')
 for(const view of ['classic','tower']){
   nodes.cameraView.value=view
   nodes.cameraView.onchange()
   frame(performance.now())
   assert.equal(nodes.liveMode['aria-pressed'],'true')
   assert.equal(nodes.badge.textContent,'LIVE')
 }
 nodes.demoMode.onclick()
 assert.equal(nodes.demoMode['aria-pressed'],'true')
 assert.equal(nodes.period.value,'1')
 await nodes.codex.onclick()
 assert.equal(nodes.import.disabled,true)
 assert.match(nodes.note.textContent,/limit exceeded/)
 await nodes.import.onclick()
 assert.deepEqual(requests,['/discover/codex'])
 const autoFetch=auto.fetch
 auto.fetch=async url=>{
   if(url==='/discover/codex')return {ok:true,json:async()=>[
     {id:'workspace',src:'Work Mode',days:{[key]:58},size:0},
     {id:'old',mtime:new Date(2001,0,1).getTime(),size:100}
   ]}
   assert.equal(url,'/days')
   return {ok:true,json:async()=>[{days:{'2001-01-01':2}}]}
 }
 await nodes.historyMode.onclick()
 assert.equal(nodes.period.value,'1')
 nodes.period.value='1';await nodes.period.onchange()
 assert.match(nodes.selection.textContent,/1 workspace · 58 events.*No agent identities/)
 assert.equal(nodes.filesOnly.hidden,false)
 assert.equal(nodes.selectionCounts.children[0].children[0].textContent,'Workspaces')
 assert.equal(nodes.import.disabled,false)
 nodes.month.value='2001-01';nodes.period.value='month';await nodes.period.onchange()
 assert.match(nodes.selection.textContent,/1 session · 0 sub-agents .*2 events/)
 assert.equal(nodes.filesOnly.hidden,true)
 assert.equal(nodes.selectionCounts.children[0].children[0].textContent,'Sessions')
 auto.fetch=autoFetch
 requests.length=0
 nodes.period.value='7'
 await nodes.claude.onclick();nodes.period.value='30';nodes.period.onchange()
 await nodes.import.onclick()
 frame(performance.now())
 assert.equal(requests.length,3);assert.match(requests[2],/^\/a\?/);assert.equal(nodes.open.textContent,'Choose dates')
 assert.match(nodes.stats.textContent,/1 session.*1 event/)
 assert.equal(nodes.sector.textContent,'CLAUDE CODE')
 let tick,rev=0
 auto.setTimeout=fn=>{tick=fn;return 0}
 auto.fetch=async url=>({ok:true,json:async()=>{
   if(url==='/stop')return {}
   assert.equal(url,'/live/auto')
   rev++
   if(rev===4||rev===5)return {id:'watch',rev,events:Array.from({length:14-rev},(_,agent)=>({
     t:Date.now()+agent,agent,kind:'Request',src:agent%2?'Codex':'Claude Code',child:agent>1
   }))}
   return {id:'watch',rev,events:Array.from({length:rev-1},(_,i)=>({t:Date.now()+i,agent:0,kind:'Request',excerpt:'Fix tax',src:'Claude Code'}))}
 }})
 nodes.play.onclick()
 nodes.seek.oninput({target:{value:6000}});frame(performance.now())
 const priorClock=nodes.clock.textContent
 const checkMode=mode=>assert.deepEqual(['live','history','demo'].filter(key=>nodes[key+'Mode']['aria-pressed']==='true'),[mode])
 checkMode('history')
 nodes.demoMode.onclick();frame(performance.now())
 checkMode('demo')
 assert.equal(nodes.badge.textContent,'DEMO')
 nodes.historyMode.onclick();frame(performance.now())
 checkMode('history')
 assert.equal(nodes.clock.textContent,priorClock)
 await nodes.liveMode.onclick();frame(performance.now())
 checkMode('live')
 assert.equal(nodes.badge.textContent,'LIVE')
 assert.match(nodes.liveNote.textContent,/Waiting/)
 assert.equal(nodes.sessionCount.textContent,'0')
 assert.equal(nodes.eventCount.textContent,'0')
 assert.equal(nodes.dispatchCount.textContent,'0')
 assert.equal(nodes.awaiting.hidden,true)
 assert.equal(nodes.open.textContent,'Paths & feed')
 nodes.open.onclick();assert.equal(nodes.historyOptions.hidden,true);nodes.close.onclick()
 assert.equal(nodes.viewAll.disabled,true)
 await tick();frame(performance.now())
 assert.equal(nodes.viewAll.disabled,false)
 assert.equal(nodes.sector.textContent,'CLAUDE CODE')
 assert.equal(nodes.sessionUnit.textContent,'session')
 assert.equal(nodes.eventUnit.textContent,'event')
 assert.equal(nodes.eventCount.textContent,'1')
 nodes.monitor.onclick()
 assert.equal(nodes.monitor.textContent,'Collapse Journal')
 assert.equal(nodes.monitor['aria-expanded'],'true')
 nodes.monitor.onclick()
 assert.equal(nodes.monitor.textContent,'Expand Journal')
 assert.equal(nodes.monitor['aria-expanded'],'false')
 nodes.monitor.onclick()
 nodes.play.onclick();await tick();assert.equal(rev,2)
 nodes.play.onclick();await tick();frame(performance.now())
 assert.equal(rev,3);assert.match(nodes.stats.textContent,/2 events/)
 await tick();frame(performance.now())
 assert.equal(nodes.towerSwitch.hidden,false)
 assert.equal(nodes.towerClaude.textContent,'Claude 5')
 nodes.towerClaude.onclick();frame(performance.now())
 assert.equal(nodes.towerClaude['aria-pressed'],'true')
 assert.equal(nodes.dispatchUnit.textContent,'working')
 assert.equal(nodes.dispatchCount.textContent,'5')
 assert.equal(nodes.feed.children.length,5)
 assert.ok(nodes.feed.children.every(row=>row.children[1].textContent.startsWith('Claude Code')))
 nodes.towerCodex.onclick();frame(performance.now())
 assert.equal(nodes.towerCodex['aria-pressed'],'true')
 assert.ok(nodes.feed.children.every(row=>row.children[1].textContent.startsWith('Codex')))
 nodes.viewAll.onclick()
 assert.equal(nodes.filterTeam.value,'Codex')
 assert.equal(nodes.rows.children.length,5)
 nodes.back.onclick()
 await tick();frame(performance.now())
 assert.equal(nodes.towerSwitch.hidden,true)
 assert.equal(nodes.towerBoth['aria-pressed'],'true')
 assert.equal(nodes.dispatchUnit.textContent,'dispatches')
 nodes.historyMode.onclick();frame(performance.now())
 assert.equal(nodes.clock.textContent,priorClock)
 assert.equal(nodes.play.textContent,'▶')
 assert.match(nodes.stats.textContent,/1 session.*1 event/)
 await nodes.liveMode.onclick();frame(performance.now())
 nodes.historyMode.onclick();frame(performance.now());assert.equal(nodes.badge.textContent,'LOCAL')
 assert.equal(nodes.liveNote.hidden,true)
 await nodes.liveMode.onclick();frame(performance.now())
 nodes.demoMode.onclick();frame(performance.now())
 checkMode('demo')
 assert.equal(nodes.stop,undefined)
 nodes.historyMode.onclick();frame(performance.now())
 checkMode('history')
})
import {makeHandler} from '../server.js'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('local discovery and import only expose filtered records and reject cross-origin calls',async t=>{
 const home=await mkdtemp(join(tmpdir(),'replay-'))
 t.after(()=>rm(home,{recursive:true,force:true}))
 const path=join(home,'.codex','sessions')
 await mkdir(path,{recursive:true})
 await writeFile(join(path,'sensitive.jsonl'),record('response_item',{type:'function_call',name:'exec_command',arguments:'sensitive'}))
 const handler=makeHandler(4173,home,{})
 async function post(url,origin='http://127.0.0.1:4173'){
   let status,result
   await handler({url,method:'POST',headers:{origin,host:'127.0.0.1:4173','x-replay':'1'}},{setHeader(){},writeHead(s){status=s},end(buf){result=JSON.parse(buf)}})
   assert.ok(!JSON.stringify(result).includes('sensitive'))
   return {status,result}
 }
 assert.equal((await post('/discover','https://example.org')).status,403)
 const {result}=await post('/discover')
 assert.equal(result.length,1)
 assert.equal((await post('/'+result[0].id)).result.events[0].kind,'Execute')
 assert.equal((await post('/../../bad')).status,404)
})
import {last30Days,monthRange} from '../web/parse.js'
test('30 local calendar days and exact month boundaries, including a month with a DST change',async()=>{
 const now=new Date(2026,2,30,14,15)
 const {start,end}=last30Days(now)
 assert.equal(start,+new Date(2026,2,1));assert.equal(end,+now+1)
 const range=monthRange('2026-03')
 assert.equal(range.start,start);assert.equal(range.end,+new Date(2026,3,1))
 const timestamps=[start-1,start,+now,end,range.end-1,range.end]
 const log=timestamps.map(t=>JSON.stringify({timestamp:new Date(t),type:'assistant',message:{content:'done'}})).join('\n')
 assert.deepEqual((await readEvents([log],0,{start,end})).events.map(e=>e.t),[start,+now])
 assert.deepEqual((await readEvents([log],0,range)).events.map(e=>e.t),timestamps.slice(1,5))
})
test('long sessions have no 30k event cutoff',async()=>{
 const line=record('event_msg',{type:'task_started'})+'\n'
 const {events}=await readEvents([line.repeat(30001)],0)
 assert.equal(events.length,30001)
})
test('provider selection discovers nested logs and filters by event time',async t=>{
 const home=await mkdtemp(join(tmpdir(),'daemonshire-month-'))
 t.after(()=>rm(home,{recursive:true,force:true}))
 for(const root of ['.codex/sessions/2026/01/01','.claude/projects/example/id/subagents']){
   const dir=join(home,root);await mkdir(dir,{recursive:true})
   await writeFile(join(dir,'session.jsonl'),record('event_msg',{type:'task_started'}))
 }
 const handler=makeHandler(4173,home,{})
 async function send(url){
   let result
   await handler({url,method:'POST',headers:{origin:'http://127.0.0.1:4173',host:'127.0.0.1:4173','x-replay':'1'}},{setHeader(){},writeHead(n){assert.equal(n,200)},end(buf){result=JSON.parse(buf)}})
   return result
 }
 assert.deepEqual((await send('/discover/codex')).map(f=>f.src),['Codex'])
 assert.deepEqual((await send('/discover/claude')).map(f=>f.src),['Claude Code'])
 const both=await send('/discover/both')
 assert.equal(both.length,2)
 const time=Date.parse(stamp)
 assert.equal((await send('/'+both[0].id+'?start='+time+'&end='+(time+1))).events.length,1)
 assert.equal((await send('/'+both[0].id+'?start=0&end='+time)).events.length,0)
})
test('Daemonshire counts responses, faults and edits separately',()=>{
 const records=['Request','Construct','Fault','Response','Return'].map((kind,i)=>({kind,t:i,agent:i%2,day:0}))
 const report=Object.fromEntries(production(records))
 assert.equal(report.Responses,1);assert.equal(report['Session files'],2)
 assert.equal(report.Faults,1);assert.equal(report['Edit calls'],1)
 assert.deepEqual(records.map(r=>r.packages),[0,0,0,1,1])
})
test('local server keeps excerpts and filenames independently selectable',async t=>{
 const home=await mkdtemp(join(tmpdir(),'daemonshire-options-'))
 t.after(()=>rm(home,{recursive:true,force:true}))
 const dir=join(home,'.claude/projects/test')
 await mkdir(dir,{recursive:true})
 const line=(type,content)=>JSON.stringify({type,timestamp:stamp,cwd:'/test/Tower',message:{content}})
 await writeFile(join(dir,'log.jsonl'),[line('user','Check the chimes'),line('assistant',[{type:'tool_use',name:'Read',input:{file_path:'/test/Tower/wheels.js'}}])].join('\n'))
 const handler=makeHandler(4173,home,{})
 async function send(url,headers={}){
   let result
   await handler({url,method:'POST',headers:{origin:'http://127.0.0.1:4173',host:'127.0.0.1:4173','x-replay':'1',...headers}},{setHeader(){},writeHead(n){assert.equal(n,200)},end(buf){result=JSON.parse(buf)}})
   return result
 }
 const [{id}]=await send('/discover/claude')
 for(const names of ['0','1'])for(const excerpts of ['0','1']){
   const {events}=await send('/'+id,{'x-names':names,'x-excerpts':excerpts})
   assert.equal(events[0].excerpt,excerpts==='1'?'Check the chimes':undefined)
   assert.equal(events[1].project,names==='1'?'Tower':undefined)
   assert.equal(events[1].file,names==='1'?'wheels.js':undefined)
 }
})
