import test from 'node:test'
import assert from 'node:assert/strict'
import {planTower,initTower} from '../web/tower.js'
import {watchState,snapshot} from '../live.js'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const team=n=>Array.from({length:n},(_,agent)=>({agent,src:agent%2?'Claude Code':'Codex',station:2,kind:'Construct',child:agent>0}))
const ids=list=>list.map(e=>e.agent)
test('five seats, room-local grouping, automatic return and pinned helper inspection',()=>{
 const workers=team(7)
 workers[6].station=3
 const plan=planTower(workers)
 assert.deepEqual(ids(plan.visible),[0,6])
 assert.deepEqual(ids(plan.hidden[2]),[1,2,3,4,5])
 assert.deepEqual(ids(planTower(workers,'',3).visible),[3,0,6])
 workers[5].waiting=true
 assert.deepEqual(ids(planTower(workers).visible),[0,1,2,3,4,6])
 workers[5].offDuty=true
 assert.equal(planTower(workers).hidden[2].length,0)
})
test('provider counts precede grouping and exclude waiting, finished and file-only activity',()=>{
 const workers=team(10)
 const plan=planTower(workers,'Claude Code')
 assert.equal(plan.split,true)
 assert.deepEqual(ids(plan.visible),[1,3,5,7,9])
 assert.equal(plan.hidden.flat().length,0)
 assert.equal(planTower(workers,'Codex').visible.length,5)
 for(const change of [{waiting:true},{offDuty:true},{src:'Work Mode'}]){
   const combined=planTower([...workers.slice(0,9),{...workers[9],...change}],'Codex')
   assert.equal(combined.provider,'')
   assert.equal(combined.split,false)
 }
 assert.equal(planTower(workers.map(e=>({...e,src:'Codex'}))).split,false)
})
test('large primary crews keep stable seats and expose every overflow ID',()=>{
 const workers=team(50).map(e=>({...e,child:false}))
 const a=planTower(workers),b=planTower(workers.reverse())
 assert.deepEqual(ids(a.visible),ids(b.visible))
 assert.equal(new Set(ids([...b.visible,...b.hidden.flat()])).size,50)
 assert.ok(planTower(workers,'',45).visible.some(e=>e.agent===45))
})
test('the fifth gnome renders and a grouped room count opens its exact workers',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),labels=[]
 const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad,fillText:t=>labels.push(t)},{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1180,clientHeight:922,setPointerCapture:noop}
 globalThis.document={createElement:()=>({})}
 try{
   const tower=initTower(surface,ctx)
   let inspected
   tower.controls(noop,noop,ids=>inspected=[...ids])
   const draw=n=>{
     const {visible,hidden}=planTower(team(n))
     labels.length=0
     tower.drawStage({actors:visible,hidden,playing:false,cinema:true,delta:0})
   }
   draw(5)
   assert.deepEqual(labels.filter(l=>/^0\d$/.test(l)).sort(),['01','02','03','04','05'])
   draw(6)
   assert.ok(labels.includes('+5 helpers  ↗'))
   const point={clientX:520,clientY:508}
   surface.onpointerdown(point);surface.onpointerup(point)
   assert.deepEqual(inspected,[1,2,3,4,5])
 }finally{delete globalThis.document}
})
test('live tail preserves Codex sub-agent metadata outside the last two MiB',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'daemonshire-adapt-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const path=join(dir,'helper.jsonl'),now=Date.now()
 const head={type:'session_meta',payload:{source:{subagent:{thread_spawn:{}}}}}
 const event={timestamp:new Date(now),type:'event_msg',payload:{type:'task_started'}}
 await writeFile(path,[JSON.stringify(head),'x'.repeat(2200000),JSON.stringify(event),''].join('\n'))
 const {realpath}=await import('node:fs/promises')
 const data=await snapshot(watchState({},now),[{path:await realpath(path),meta:{src:'Codex',mtime:now}}],-1)
 assert.equal(data.events.length,1)
 assert.equal(data.events[0].child,true)
})

test('file estimates show four separate groups, skip numbered copies and defer to reported helpers',async()=>{
 const {groupWorkspaceFiles,timeline}=await import('../web/parse.js')
 const {fileGroupPeak,createShift}=await import('../web/tower.js')
 const make=()=>['alpha','beta','gamma','delta','copy'].flatMap((name,i)=>
   (name==='copy'?['','2','3','4']:['Gen','test','-run','']).map((suffix,j)=>({
     t:Date.UTC(2026,1,1,12)+[0,3000,5000,20000,21000][i]+j*90000,src:'Work Mode',
     file:name+suffix+'.js',agent:0,workspaceId:1,kind:'File change',station:2
   })))
 const events=timeline(make())
 groupWorkspaceFiles(events)
 const peak=fileGroupPeak(events)
 assert.deepEqual(peak,{count:4,index:3})
 assert.equal(new Set(events.map(e=>e.agent)).size,5)
 assert.ok(events.every(e=>!e.child))
 assert.ok(events.filter(e=>e.file.startsWith('copy')).every(e=>e.fileGroup===''))
 const slice=createShift()(events,peak.index,events[peak.index].at)
 assert.equal(planTower(slice).visible.length,4)
 const real=make()
 real.push({...real[0],child:true,agent:1,marker:true})
 groupWorkspaceFiles(real)
 assert.ok(real.every(e=>e.fileGroup===undefined))
})
