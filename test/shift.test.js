import test from 'node:test'
import assert from 'node:assert/strict'
import {readEvents,timeline} from '../web/parse.js'
import {createShift,initTower} from '../web/tower.js'
const line=(t,type,payload)=>JSON.stringify({timestamp:new Date(t),type,payload})
const read=async rows=>timeline((await readEvents([rows.join('\n')],3)).events)
test('Codex keeps a waiting worker at the bench until that developer replies',async()=>{
 const log=await read([
  line(0,'response_item',{type:'function_call',name:'apply_patch',call_id:'a'}),
  line(100,'response_item',{type:'function_call_output',call_id:'a'}),
  line(150,'event_msg',{type:'task_complete'}),
  line(200,'event_msg',{type:'task_started'}),
  line(250,'event_msg',{type:'user_message',message:'Continue'})
 ])
 const shift=createShift()
 assert.equal(shift(log,0,300)[0].pending,true)
 assert.equal(shift(log,2,300)[0].waiting,true)
 assert.equal(shift(log,2,300)[0].station,2)
 assert.equal(shift(log,3,300)[0].waiting,true)
 assert.equal(shift(log,4,.3)[0].waiting,false)
 assert.equal(shift(log,2,.15)[0].waiting,true)
})
test('parallel helper completion differs from a session requesting input',async()=>{
 const log=await read([line(0,'session_meta',{source:{subagent:{thread_spawn:{}}}}),line(10,'event_msg',{type:'task_complete'})])
 const shift=createShift()
 assert.equal(shift(log,0,0)[0].offDuty,true)
 assert.equal(shift(log,0,3).length,0)
 const cc=(t,role,content,stop_reason)=>JSON.stringify({timestamp:new Date(t),type:role,message:{content,stop_reason}})
 const messages=await read([
  cc(0,'assistant',[{type:'text',text:'Inspecting'},{type:'tool_use',name:'Read',id:'r'}],'tool_use'),
  cc(1,'user',[{type:'tool_result',tool_use_id:'r'}]),
  cc(2,'assistant',[{type:'tool_use',name:'AskUserQuestion',id:'q'}],'tool_use'),
  cc(3,'user',[{type:'tool_result',tool_use_id:'q'}]),
  cc(4,'assistant','Done','end_turn')
 ])
 assert.equal(shift(messages,1,1)[0].waiting,false)
 assert.equal(shift(messages,3,1)[0].waiting,true)
 assert.equal(shift(messages,4,1)[0].waiting,false)
 assert.equal(shift(messages,5,1)[0].waiting,true)
})
test('empty tower sleeps, wakes on input, and only the addressed agent wakes',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),poses=[]
 const c=new Proxy({createRadialGradient:grad,createLinearGradient:grad,fillText(text){
   assert.ok(!['Z','!','Waking up!'].includes(text))
 },drawImage(img,col,row){
   if(img.src==='rest.png')poses.push([col,row])
 }},{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const scene=initTower({clientWidth:1200,clientHeight:900},c)
   const draw=(actors,jump=false)=>{
     poses.length=0
     scene.drawStage({actors,jump,delta:.1,packages:0,playing:true})
     return poses.slice()
   }
   const a={agent:1,kind:'Request',src:'Codex'},b={...a,agent:2,src:'Claude Code'}
   assert.deepEqual(draw([]),[[0,0]])
   assert.deepEqual(draw([a]),[[512,0]])
   const sleepers=[{...a,waiting:true},{...b,waiting:true}]
   draw(sleepers,true)
   assert.deepEqual(draw([sleepers[0],b]),[[0,0],[512,512]])
   for(let i=0;i<12;i++)draw([sleepers[0],b])
   assert.deepEqual(draw([sleepers[0],b]),[[0,0]])
 }finally{delete globalThis.document}
})

test('a fast follow-up still wakes the gnome if its answer is in the same snapshot',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),poses=[]
 const c=new Proxy({createRadialGradient:grad,createLinearGradient:grad,drawImage(img,col){if(img.src==='rest.png')poses.push(col)}},{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const scene=initTower({clientWidth:1200,clientHeight:900},c)
   const draw=requestAt=>scene.drawStage({actors:[{agent:1,kind:'Return',requestAt,waiting:true}],playing:true,packages:0,delta:.1})
   draw(1);draw(2)
   assert.deepEqual(poses,[0,512])
   for(let i=0;i<12;i++)draw(2)
   assert.equal(poses.at(-1),0)
 }finally{delete globalThis.document}
})
