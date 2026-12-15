import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,appendFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {dateRange,summarize,indexDays,recentDays} from '../web/parse.js'
import {makeHandler} from '../server.js'

function line(day){
  return JSON.stringify({type:'assistant',timestamp:new Date(2026,2,day,0,2),message:{content:'private text'}})+'\n'
}
test('calendar counts local sessions once per active day and once per range',async()=>{
  const a=await indexDays([line(8)+line(8)+'bad line\n',line(9)])
  assert.equal(a.skipped,1)
  const files=[{...a,size:120},{...await indexDays([line(8)]),size:51}]
  const both=summarize(files,dateRange('2026-03-08','2026-03-09'))
  assert.deepEqual([...both.daily],[['2026-03-08',2],['2026-03-09',1]])
  assert.equal(both.events,4);assert.equal(both.bytes,171);assert.equal(both.matches.length,2)
  const one=summarize(files,dateRange('2026-03-09'))
  assert.equal(one.events,1);assert.equal(one.matches.length,1);assert.equal(one.bytes,120)
})
test('large session streams in bounded batches, caches counts and refreshes after append',async t=>{
  const home=await mkdtemp(join(tmpdir(),'daemonshire-scan-'))
  t.after(()=>rm(home,{recursive:true,force:true}))
  const dir=join(home,'.claude','projects')
  await mkdir(dir,{recursive:true})
  const file=join(dir,'session.jsonl')
  await writeFile(file,line(8).repeat(50000)+line(9))
  const handler=makeHandler(4173,home,{})
  async function post(url,headers={}){
    const host='127.0.0.1:4173'
    let code,body='',count=0
    await handler({url,method:'POST',headers:{host,origin:'http://'+host,'x-replay':'1',...headers}},
      {setHeader(){},writeHead(n){code=n},write(data){
        const batch=JSON.parse(data)
        assert.ok(batch.length<=256)
        assert.ok(!data.includes('private text'));count+=batch.length
      },end(data){body=data}})
    assert.equal(code,200)
    return {data:JSON.parse(body),count}
  }
  const discover=async()=> (await post('/discover/claude')).data[0]
  const {id}=await discover()
  const index=async()=> (await post('/days',{'x-files':id})).data[0]
  const first=await index()
  assert.deepEqual(first.days,{'2026-03-08':50000,'2026-03-09':1})
  assert.deepEqual((await discover()).days,first.days)
  assert.ok(!JSON.stringify(first).includes('private text'))
  const {start,end}=dateRange('2026-03-08')
  const replay=await post('/'+id+'?start='+start+'&end='+end,{'x-stream':'1'})
  assert.equal(replay.count,50000);assert.equal(replay.data.skipped,0)
  await appendFile(file,line(9))
  assert.equal((await discover()).days,undefined)
  assert.equal((await index()).days['2026-03-09'],2)
})

import {readEvents,replayBudget,replayLimits,replayWarning,ReplayLimit} from '../web/parse.js'

test('replay limits include the boundary and reject excess files, events and encoded bytes',()=>{
  assert.equal(replayWarning(2000,100000),'')
  assert.ok(replayWarning(2001,1))
  assert.ok(replayWarning(1,100001))
  const accept=replayBudget()
  for(let n=0;n<100000;n++)accept({t:n})
  assert.throws(()=>accept({t:0}),ReplayLimit)
  const text=replayBudget()
  const event={excerpt:'🍵'.repeat(1024)}
  assert.throws(()=>{for(let i=0;i<8192;i++)text(event)},/32 MiB/)
})

test('oversized split lines are skipped once and limit errors escape the parser',async()=>{
  const huge='x'.repeat(replayLimits.line/2)
  const data=await indexDays([huge,huge,'y','z\n'+line(9)])
  assert.deepEqual(data,{days:{'2026-03-09':1},skipped:1})
  await assert.rejects(readEvents([line(9)],0,{onEvent(){throw new ReplayLimit('stop')}}),ReplayLimit)
})

test('seven-day default includes today and six previous local dates across DST and month boundaries',()=>{
  for(const now of [new Date(2026,2,10,14),new Date(2026,10,4,12),new Date(2027,0,2,13)]){
    const first=new Date(now.getFullYear(),now.getMonth(),now.getDate()-6)
    assert.deepEqual(recentDays(7,now),{start:+first,end:+now+1})
    assert.deepEqual(recentDays(1,now),{start:+new Date(now).setHours(0,0,0,0),end:+now+1})
  }
})

test('calendar counts Codex helpers once per active day using session metadata',async()=>{
  const meta=JSON.stringify({type:'session_meta',payload:{source:{subagent:{thread_spawn:{}}}}})
  const event=JSON.stringify({type:'event_msg',timestamp:new Date(2026,2,8,12),payload:{type:'task_started'}})
  const indexed=await indexDays([[meta,event,event].join('\n')])
  assert.equal(indexed.child,true)
  const report=summarize([indexed,await indexDays([event])],dateRange('2026-03-08'))
  assert.equal(report.helpers.get('2026-03-08'),1)
  assert.equal(report.daily.get('2026-03-08'),2)
})
