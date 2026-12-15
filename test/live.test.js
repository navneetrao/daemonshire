import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,appendFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeHandler} from '../server.js'
import {dateRange,readEvents} from '../web/parse.js'

test('inclusive local dates, single day, DST changes and invalid dates',()=>{
  assert.deepEqual(dateRange('2026-03-08',''),{start:+new Date(2026,2,8),end:+new Date(2026,2,9)})
  assert.deepEqual(dateRange('2026-10-31','2026-11-01'),{start:+new Date(2026,9,31),end:+new Date(2026,10,2)})
  assert.throws(()=>dateRange('2026-02-29'))
  assert.throws(()=>dateRange('2026-03-08','2026-03-07'))
})
const now=Date.now()
const row=(offset,type,payload)=>JSON.stringify({timestamp:new Date(now+offset),type,payload})+'\n'
const claude=(offset,type,content)=>JSON.stringify({timestamp:new Date(now+offset),type,cwd:'/demo/Cart',message:{content}})+'\n'
const codex=(offset,payload)=>row(offset,'response_item',payload)
test('live watches match tool results, handle split writes, new files, providers, truncation and stop',async t=>{
  const home=await mkdtemp(join(tmpdir(),'daemonshire-'))
  t.after(()=>rm(home,{recursive:true,force:true}))
  const folder=join(home,'.codex/sessions/2026/03/08')
  await mkdir(folder,{recursive:true})
  const file=join(folder,'test.jsonl')
  const handler=makeHandler(4173,home,{})
  async function send(url,extra={},expected=200){
    let body,status
    await handler({method:'POST',url,headers:{host:'127.0.0.1:4173',origin:'http://127.0.0.1:4173','x-replay':'1','x-names':'1','x-excerpts':'1',...extra}},
      {setHeader(){},writeHead(n){status=n},end(s){body=JSON.parse(s)}})
    assert.equal(status,expected)
    return body
  }
  const initial=await send('/live/both')
  assert.deepEqual(initial.events,[])
  const watch={'x-watch':initial.id,'x-revision':String(initial.rev)}
  const msg='Repair the cart 🛒'
  const input=Buffer.from(row(0,'event_msg',{type:'user_message',message:msg}))
  await writeFile(file,row(-7200000,'event_msg',{type:'task_started'}))
  const split=input.indexOf('🛒')+1
  await appendFile(file,input.subarray(0,split))
  assert.equal((await send('/live/both',watch)).events,undefined)
  await appendFile(file,input.subarray(split))
  await appendFile(file,codex(0,{type:'message',role:'user',content:msg})+
    codex(1,{type:'function_call',call_id:'a',name:'exec_command',arguments:'{"cmd":"npm test -- cart"}'}))
  const first=await send('/live/both',watch)
  assert.deepEqual(first.events.map(e=>e.kind),['Request','Execute'])
  assert.equal(first.events[0].excerpt,msg)
  assert.equal(first.events[1].detail,'npm test -- cart')
  watch['x-revision']=String(first.rev)
  assert.equal((await send('/live/both',watch)).events,undefined)
  await appendFile(file,codex(102,{type:'function_call_output',call_id:'a',output:'Process exited with code 1\nFAIL cart.test.js\n# fail 1\n'}))
  const cc=join(home,'.claude/projects/demo/subagents')
  await mkdir(cc,{recursive:true})
  await writeFile(join(cc,'claude.jsonl'),claude(14,'assistant',[{type:'text',text:'The cart rounds tax twice.'}]))
  const next=await send('/live/both',watch)
  assert.equal(next.events.length,4)
  const result=next.events.at(-1)
  assert.equal(result.elapsed,101);assert.equal(result.kind,'Fault')
  assert.match(result.outcome,/cart.test.js/)
  assert.equal(result.agent,first.events[0].agent)
  assert.notEqual(next.events[2].agent,result.agent)
  const only=await send('/live/claude',{'x-excerpts':'0','x-names':'0'})
  assert.equal(only.events.length,1)
  assert.doesNotMatch(JSON.stringify(only),/rounds tax|Cart/)
  await writeFile(file,row(200,'event_msg',{type:'agent_message',message:'Fixed rounding.'}))
  const changed=await send('/live/both',watch)
  assert.equal(changed.events.at(-1).excerpt,'Fixed rounding.')
  await send('/stop',watch)
  await send('/live/both',watch,410)
  await send('/live/both',{origin:'https://example.com'},403)
})
test('journal shows real edits and task updates without storing patch contents or reasoning',async()=>{
  const logs=claude(0,'user','Calculate sales tax once')+
    claude(1,'assistant',[{type:'thinking',thinking:'INTERNAL'},{type:'tool_use',id:'x',name:'Edit',input:{file_path:'/demo/Cart/tax.js',old_string:'INTERNAL',new_string:'private code\nsecond line'}}])+
    claude(2,'user',[{type:'tool_result',tool_use_id:'x',content:'INTERNAL'}])+
    claude(3,'assistant',[{type:'text',text:'Fixed rounding. '+('Tests are passing. '.repeat(15))}])
  const {events}=await readEvents([logs],0,{details:true,excerpts:true})
  assert.equal(events[1].file,'tax.js')
  assert.match(events[2].detail,/1 → 2/)
  assert.ok(events[3].excerpt.length>145)
  assert.doesNotMatch(JSON.stringify(events),/INTERNAL|private code/)
})
