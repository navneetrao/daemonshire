import test from 'node:test'
import assert from 'node:assert/strict'
import {readEvents} from '../web/parse.js'
import {describe,logPanel,durationLabel} from '../web/activity.js'

const time=Date.parse('2026-04-11T00:12:12Z')
const line=(i,type,payload)=>JSON.stringify({type,payload,timestamp:new Date(time+i)})
const cc=(i,type,content)=>JSON.stringify({type,message:{content},timestamp:new Date(time+i),cwd:'/private/client/Example'})
const load=async (logs,opt={})=>(await readEvents([logs.join('\n')],7,{details:true,...opt})).events

test('interleaved calls keep the correct edit, tool, elapsed time and exit code',async()=>{
  const events=await load([
    line(0,'session_meta',{cwd:'/private/Project'}),
    line(1,'response_item',{type:'custom_tool_call',name:'apply_patch',input:'*** Begin Patch\n*** Update File: /private/editor.ts\n+SECRET_CONTENT',call_id:'a'}),
    line(2,'response_item',{type:'function_call',name:'exec_command',arguments:'{"cmd":"npm test --token=SECRET_CONTENT"}',call_id:'b'}),
    line(82,'response_item',{type:'function_call_output',call_id:'b',output:'Process exited with code 1\nSECRET_CONTENT'}),
    line(1201,'response_item',{type:'custom_tool_call_output',call_id:'a',output:'SECRET_CONTENT'})
  ])
  assert.equal(events[2].kind,'Fault');assert.equal(events[2].code,1)
  assert.equal(events[2].action,'Execute');assert.equal(events[2].label,'Run tests')
  assert.equal(events[3].file,'editor.ts');assert.equal(events[3].project,'Project')
  assert.equal(durationLabel(events[3]),'1.2 s')
  assert.equal(describe(events[3],true),'Edit file · returned')
  assert.doesNotMatch(JSON.stringify(events),/private|SECRET_CONTENT/)
})
test('Claude thinking, context and tool outputs do not appear as messages or excerpts',async()=>{
 const logs=[
  cc(0,'user','Can you update the checkout?'),
  cc(1,'assistant',[{type:'thinking',thinking:'INTERNAL'}]),
  cc(2,'assistant',[{type:'tool_use',name:'Read',id:'r',input:{file_path:'/private/cart.ts'}}]),
  cc(3,'user',[{type:'tool_result',tool_use_id:'r',is_error:true,content:'INTERNAL'}]),
  cc(4,'assistant',[{type:'text',text:'The file could not be opened.'}]),
  line(5,'response_item',{type:'message',role:'user',content:[{type:'input_text',text:'<environment_context>INTERNAL'}]}),
  line(6,'response_item',{type:'reasoning',summary:'INTERNAL'})
 ]
 const normal=await load(logs),optional=await load(logs,{excerpts:true})
 assert.deepEqual(normal.map(e=>e.kind),['Request','Survey','Fault','Response'])
 assert.equal(normal[2].file,'cart.ts');assert.equal(normal[2].elapsed,1)
 assert.doesNotMatch(JSON.stringify(normal),/checkout|INTERNAL|private/)
 assert.equal(optional[0].excerpt,'Can you update the checkout?')
 assert.doesNotMatch(JSON.stringify(optional),/INTERNAL/)
})
test('sensitive filenames and common secret formats are filtered',async()=>{
 const out=await load([
  cc(0,'user','Issue in /private/code.js token=DO_NOT_SHARE'),
  cc(1,'assistant',[{type:'tool_use',name:'Edit',input:{file_path:'/root/.env'}}])
 ],{excerpts:true})
 assert.doesNotMatch(JSON.stringify(out),/private|DO_NOT_SHARE|\.env/)
})
test('terminal input and thread creation are not edits, and browser context stays out of excerpts',async()=>{
 const events=await load([
  line(0,'response_item',{type:'function_call',name:'write_stdin'}),
  line(1,'response_item',{type:'function_call',name:'create_thread'}),
  line(2,'response_item',{type:'message',role:'user',content:[{type:'input_text',text:'<in-app-browser-context source="ambient">HIDDEN</in-app-browser-context>\n## My request:\nCheck cart totals'}]})
 ],{excerpts:true})
 assert.deepEqual(events.map(e=>e.kind),['Execute','Tool call','Request'])
 assert.equal(events[2].excerpt,'Check cart totals')
})
test('log links tools to requests, applies exact gnome filter, hides personal details and pauses at the selected record',async()=>{
 const noop=()=>{},nodes={}
 const element=()=>({value:'',style:{setProperty:noop},setAttribute:noop,children:[],append(n){this.children.push(n)},replaceChildren(){this.children=[]},showModal:noop,close:noop})
 globalThis.document={getElementById:id=>nodes[id]??=element(),createElement:element}
 let selected
 const panel=logPanel({jump:i=>selected=i,play:noop,clock:()=>'01:00'})
 const events=[{agent:0,kind:'Request',excerpt:'Replace logo'},{agent:100,kind:'Response'},{agent:0,kind:'Construct',file:'header.ts',label:'Edit file'}].map(e=>({...e,src:'Codex',project:'Site',at:1}))
 panel.bind(events,true);panel.feed(2)
 assert.equal(events[2].assignment,'Replace logo')
 const recent=nodes.feed.children[0]
 assert.deepEqual(recent.children.slice(0,5).map(child=>child.textContent),
   ['Edit file','Codex · Gnome 01','Forge','header.ts','01:00'])
 assert.match(recent.title,/Site/)
 recent.onclick();assert.equal(selected,2)
 panel.open(true,0)
 assert.equal(nodes.rows.children.length,2)
 nodes.rows.children[1].onclick();assert.equal(selected,2)
 nodes.privacy.checked=true;nodes.privacy.onchange()
 assert.doesNotMatch(JSON.stringify(nodes.rows),/header.ts|Replace logo|Site/)
 assert.doesNotMatch(JSON.stringify(nodes.feed),/header.ts|Replace logo|Site/)
 assert.equal(nodes.feed.children[0].children[2].textContent,'Forge')
 assert.equal(nodes.rows.children.length,2)
 panel.open(true,new Set([100,101]))
 assert.equal(nodes.rows.children.length,1)
 assert.match(nodes.rows.children[0].children[1].textContent,/Gnome 101/)
 nodes.privacy.onchange()
 assert.equal(nodes.rows.children.length,1)
 nodes.search.value='Edit';nodes.search.oninput()
 await new Promise(resolve=>setTimeout(resolve,175))
 assert.equal(nodes.rows.children.length,1)
 delete globalThis.document
})
test('journal follows a single task through interleaved activity, rewind, privacy and live refresh',()=>{
 const noop=()=>{},nodes={}
 const element=()=>({value:'',style:{setProperty:noop},setAttribute:noop,children:[],append(n){this.children.push(n)},replaceChildren(){this.children=[]},showModal:noop,close:noop})
 globalThis.document={getElementById:id=>nodes[id]??=element(),createElement:element}
 try{
   const panel=logPanel({jump:noop,play:noop,clock:()=>'00:01'})
   const records=[
     {agent:0,kind:'Request',excerpt:'Implement checkout'},
     {agent:0,kind:'Construct',file:'checkout.ts'},
     {agent:0,kind:'Execute',purpose:'Verify checkout',detail:'npm test',command:true},
     {agent:1,kind:'Request',excerpt:'Other agent task'},
     {agent:0,kind:'Tool result',action:'Execute',outcome:'8 passed',code:0,elapsed:230},
     {agent:0,kind:'Response',excerpt:'Checkout ready',final:true},
     {agent:0,kind:'Return'},
     {agent:1,kind:'Construct',file:'other.ts'},
     {agent:0,kind:'Request',excerpt:'Next turn'}
   ].map(e=>({...e,src:'Claude Code',project:'Store',at:1}))
   const summary=()=>JSON.stringify(nodes.workDetails)
   panel.bind(records,true);panel.feed(3);panel.expand(true)
   assert.match(summary(),/Other agent task/)
   nodes.followAgent.value='0';nodes.followAgent.onchange()
   for(const text of ['Implement checkout','checkout.ts','Verify checkout','npm test'])assert.ok(summary().includes(text))
   assert.doesNotMatch(summary(),/Other agent task|8 passed|Next turn/)
   panel.bind(records,true,true);panel.feed(7)
   for(const text of ['8 passed','Checkout ready','Exit 0','230 ms'])assert.ok(summary().includes(text))
   assert.doesNotMatch(JSON.stringify(nodes.feed),/other.ts|Other agent task/)
   nodes.hideDetails.onclick()
   assert.doesNotMatch(summary()+JSON.stringify(nodes.feed),/checkout|npm test|8 passed|Store|Checkout ready/)
   nodes.hideDetails.onclick()
   panel.feed(8)
   assert.match(summary(),/Next turn/)
   assert.doesNotMatch(summary(),/8 passed|Checkout ready|checkout.ts/)
   panel.expand(false)
   assert.equal(nodes.workPanel.hidden,true)
 }finally{delete globalThis.document}
})

test('journal retains both tool purpose and safe command with results, without copying raw output',async()=>{
 const lines=[
   cc(0,'assistant',[{type:'tool_use',name:'Bash',id:'a',input:{description:'Run unit tests',command:'npm test'}}]),
   cc(100,'user',[{type:'tool_result',tool_use_id:'a',content:'PRIVATE LOG\n6 passed'}]),
   cc(200,'assistant',[{type:'tool_use',name:'Read',id:'b',input:{file_path:'/tmp/file.js',offset:10,limit:20}}])
 ]
 const events=await load(lines,{excerpts:true})
 for(const e of events.slice(0,2)){
   assert.equal(e.detail,'npm test')
   assert.equal(e.command,true)
   assert.equal(e.purpose,'Run unit tests')
 }
 assert.equal(events[1].outcome,'6 passed')
 assert.equal(events[2].detail,'Requested lines 10–29')
 assert.doesNotMatch(JSON.stringify(events),/PRIVATE LOG/)
 assert.doesNotMatch(JSON.stringify(await load(lines)),/npm test|Run unit tests|6 passed|Requested lines/)
})
