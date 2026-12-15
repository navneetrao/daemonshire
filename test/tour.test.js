import test from 'node:test'
import assert from 'node:assert/strict'
import {replayTour,initTower,createShift,planTower} from '../web/tower.js'

const worker=(agent,at,kind='Survey')=>({agent,at,t:at*1000,kind,src:'Claude Code',child:true,day:0})
test('a short helper sharing a timestamp with its return still gets a full second',()=>{
 const events=[worker(0,0),worker(1,0),worker(1,0,'Return'),worker(0,8,'Return')]
 const tour=replayTour(events,13)
 assert.deepEqual(tour.peak,{count:2,index:1})
 assert.equal(tour.sample(tour.offset(0)+.99).index,1)
 assert.equal(tour.sample(1.01).index,2)
 assert.equal(tour.sample(tour.length).at,13)
})
test('smart time is reversible, gives parallel work extra time and skips quiet gaps',()=>{
 const events=[worker(0,0),worker(0,8),worker(1,9),worker(0,10),worker(1,11,'Return')]
 const tour=replayTour(events,16)
 const quiet=tour.offset(5)-tour.offset(4)
 const solo=tour.offset(8.75)-tour.offset(8.25)
 const busy=tour.offset(10.75)-tour.offset(10.25)
 assert.ok(busy>solo&&solo>quiet)
 for(const at of [0,2,8,9,9.8,10.5,12,16])assert.ok(Math.abs(tour.sample(tour.offset(at)).at-at)<1e-6)
})
test('peak respects bench capacity, day boundaries, sleepers and file estimates',()=>{
 const events=[worker(0,0),{...worker(1,1),needsInput:true},{...worker(2,2),src:'Work Mode',fileGroup:'group'},
   {...worker(3,3),day:1}]
 assert.equal(replayTour(events,8).peak,null)
 const group=Array.from({length:8},(_,i)=>worker(i,i))
 const {peak}=replayTour(group,12)
 assert.equal(peak.count,5)
 const shift=createShift()
 assert.equal(planTower(shift(group,peak.index,group[peak.index].at)).visible.length,5)
})
test('fast replay seats workers immediately and clears stale departures when speed changes',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),labels=[]
 const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad,fillText(s,x,y,w){if(w===17)labels.push(s)}},{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const scene=initTower({clientWidth:1220,clientHeight:860},ctx)
   function draw(rate,actors){
     labels.length=0
     scene.drawStage({actors,rate,delta:1/60,playing:true,opening:true})
     return labels.slice().sort()
   }
   assert.deepEqual(draw(1,[worker(1,0)]),[])
   assert.deepEqual(draw(50,[worker(1,0),worker(2,0)]),['02','03'])
   assert.deepEqual(draw(10,[worker(2,1,'Execute')]),['03'])
 }finally{delete globalThis.document}
})
