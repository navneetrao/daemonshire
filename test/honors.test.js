import test from 'node:test'
import assert from 'node:assert/strict'
import {towerStory,towerFrame,initTower} from '../web/tower.js'

const log=[
  {agent:1,kind:'Construct'},
  {agent:1,kind:'Deploy drone'},
  {agent:2,kind:'Fault',label:'Run tests'},
  {agent:1,kind:'Tool result',label:'Run tests',code:0},
  {agent:2,kind:'Tool result',label:'Run tests'},
  {agent:2,kind:'Tool result',label:'Build project',code:0},
  {agent:2,kind:'Tool result',label:'Run tests',code:0},
  {agent:2,kind:'Response'}
].map((e,i)=>({...e,seq:i+1}))
test('phoenix requires a later successful test command in the session that failed',()=>{
 const story=towerStory(log)
 assert.deepEqual(story.earned,[0,1,3,6])
 assert.equal(story.cues.get(2),'fizzle')
 assert.equal(story.cues.get(3),'bloom')
 assert.equal(story.cues.get(6),'phoenix')
 assert.equal(towerFrame(story,log,7,5).effects.get(2),'phoenix')
 assert.equal(towerFrame(story,log,7,6).effects.get(2),'dispatch')
})
test('seek and repeated live polls restore only known honors and suppress duplicate cues',()=>{
 const story=towerStory(log)
 const jump=towerFrame(story,log,2,2)
 assert.deepEqual(jump.earned,[0,1,-1,-1])
 assert.equal(jump.effects.size,0)
 assert.deepEqual(jump.medals,[])
 assert.deepEqual(towerFrame(story,log,7,-1,6).medals,[3])
 const poll=towerFrame(story,log,7,-1,8)
 assert.equal(poll.effects.size,0)
 assert.deepEqual(poll.medals,[])
 const messages=towerStory([{kind:'Request'},{kind:'Response',label:'Progress update'},{kind:'Transmit'},{answered:true}])
 assert.deepEqual([...messages.cues],[[0,'deliver'],[2,'send'],[3,'deliver']])
})
test('perched owls inspect waiting workers and the beam links to the exact event',()=>{
 const drawn=[],noop=()=>{},grad=()=>({addColorStop:noop})
 const ctx=new Proxy({createRadialGradient:grad,createLinearGradient:grad,drawImage(img,...a){
   if(img.src==='honors.png')drawn.push(a)
 }},{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1220,clientHeight:922,setPointerCapture:noop}
 globalThis.document={createElement:()=>({})}
 try{
   const tower=initTower(surface,ctx)
   let inspected,jumped
   tower.controls(id=>inspected=id,i=>jumped=i)
   const click=(clientX,clientY)=>{
     surface.onpointerdown({clientX,clientY})
     surface.onpointerup({clientX,clientY})
   }
   const moments=towerFrame(towerStory(log),log,7,7)
   const render=actors=>tower.drawStage({actors,delta:.05,playing:false,cinema:true,jump:true,moments})
   render([])
   assert.equal(drawn.length,4)
   render([{agent:7,kind:'Survey',waiting:true,needsInput:true}])
   assert.ok(drawn.some(([x,y])=>x===512&&y===512))
   click(356,361);assert.equal(inspected,undefined)
   click(932,361);assert.equal(inspected,7)
   click(688,461);assert.equal(jumped,6)
 }finally{delete globalThis.document}
})
