import test from 'node:test'
import assert from 'node:assert/strict'
import {stationPath,createRoomTraffic} from '../web/tower-routes.js'
import * as T from '../web/three.module.min.js'
import {forgeKit,batchForge} from '../web/forge-kit.js'
import {createRoomWorker} from '../web/forge-workers.js'
import {buildObservatory} from '../web/observatory.js'
import {buildSkyport} from '../web/skyport.js'
import {buildForge} from '../web/forge.js'
import {buildAlchemy} from '../web/alchemy.js'

test('route sampling follows stair elevation, reverses direction and settles at the working yaw',()=>{
 const path=stationPath([[0,0,0],[3,4,0],[3,4,4]])
 assert.equal(path.length,9)
 assert.deepEqual(path.sample(-1,false,0).position,[0,0,0])
 const climb=path.sample(2.5,false,0)
 assert.deepEqual(climb.position,[1.5,2,0])
 assert.ok(Math.abs(climb.yaw-Math.PI/2)<1e-8)
 assert.deepEqual(path.sample(5,false,0).position,[3,4,0])
 const there=path.sample(7,false,0),back=path.sample(7,true,0)
 assert.deepEqual(there.position,[3,4,2])
 assert.deepEqual(there.position,back.position)
 assert.ok(Math.abs(Math.abs(there.yaw-back.yaw)-Math.PI)<1e-8)
 assert.deepEqual(path.sample(10,false,-1.2),{position:[3,4,4],yaw:-1.2,stride:0})
})

test('foot samples follow a rounded, reversible turn inside the permitted aisle',()=>{
 const path=stationPath([[0,0,0],[0,0,2],[2,0,2]])
 const d=path.length/2,mid=path.sample(d,false,0)
 const [x,y,z]=mid.position
 assert.ok(x>0&&x<.2&&z<2&&z>1.8&&y===0)
 assert.ok(Math.abs(mid.yaw-Math.PI/4)<1e-6)
 for(const offset of [-.35,0,.35]){
  const a=path.sample(d+offset,false,0),b=path.sample(d+offset,true,0)
  assert.deepEqual(a.position,b.position)
  assert.ok(Math.abs(Math.cos(a.yaw-b.yaw)+1)<1e-6)
 }
 // The last bend straddles the +/- pi seam opposite the seat. The
 // observer must not spin the long way as the yaw settles at the bench.
 const bend=stationPath([[0,0,0],[.08,0,-1.5],[-.05,0,-2]])
 let previous=bend.sample(0,false,0).yaw
 for(let d=.02;d<bend.length;d+=.02){
  const {yaw}=bend.sample(d,false,0)
  assert.ok(Math.cos(yaw-previous)>.95,'smooth heading across the seam')
  previous=yaw
 }
})

test('walks accelerate and brake at the ends, slowing on stairs without losing the stride',()=>{
 const flat=stationPath([[0,0,0],[0,0,7]]),stairs=stationPath([[0,0,0],[0,4.2,5.6]])
 const speed=p=>p.distanceAt(2)-p.distanceAt(1)
 assert.ok(speed(flat)>1.9&&speed(flat)<2.3)
 assert.ok(speed(stairs)>1.3&&speed(stairs)<speed(flat))
 for(const path of [flat,stairs]){
  const {duration,length,distanceAt,sample}=path
  assert.equal(distanceAt(-1),0)
  assert.equal(distanceAt(duration+1),length)
  assert.ok(distanceAt(.2)>3*distanceAt(.1))
  assert.ok(length-distanceAt(duration-.2)>3*(length-distanceAt(duration-.1)))
  assert.equal(sample(0,false,0).stride,0)
  assert.equal(sample(length/2,true,0).stride,1)
  const settling=sample(length-.2,false,0).stride
  assert.ok(settling>0&&settling<1)
 }
})

function traffic(){
 const paths=Array.from({length:4},()=>Array.from({length:5},(_,i)=>stationPath([[0,0,0],[0,0,6+i]])))
 const advance=createRoomTraffic(paths)
 return (clock,assignments,options={})=>{
  const wanted=paths.map(()=>[])
  for(const [agent,room,slot,event] of assignments)wanted[room].push({slot,e:{agent,...event}})
  const {rooms:frame}=advance(wanted,{clock,...options})
  const all=frame.flat()
  assert.equal(new Set(all.map(p=>p.e.agent)).size,all.length,'one worker per agent')
  for(const list of frame)assert.equal(new Set(list.map(p=>p.slot)).size,list.length,'one worker per station')
  return frame
 }
}

test('opening staggers arrivals at each door independently and a paused clock freezes the queue',()=>{
 const advance=traffic(),crew=[[1,0,0],[2,0,1],[3,1,0]]
 const first=advance(0,crew,{jump:true,opening:true})
 assert.deepEqual(first.flat().map(p=>p.e.agent),[1,3])
 assert.ok(first.flat().every(p=>p.moving&&!p.outbound&&p.distance===0))
 const step=advance(.2,crew)
 assert.ok(step[0][0].distance>0)
 assert.deepEqual(advance(.2,crew),step)
 const [lead,second]=advance(.84,crew)[0]
 assert.ok(second.moving&&lead.distance>second.distance&&second.distance>0)
 assert.ok(advance(6,crew).flat().every(p=>!p.moving&&!p.outbound))
})

test('new arrivals turn around on the same path and ended sessions leave through the door',()=>{
 const advance=traffic(),worker=[[4,2,0]]
 advance(0,[])
 const [arriving]=advance(1,worker)[2]
 assert.ok(arriving.moving&&!arriving.outbound)
 const [inside]=advance(2,worker)[2]
 const [leaving]=advance(2.5,[])[2]
 assert.ok(leaving.outbound&&leaving.moving&&leaving.distance<inside.distance)
 const [returning]=advance(3,[[4,2,0,{waiting:true}]])[2]
 assert.ok(!returning.outbound&&returning.distance>leaving.distance)
 assert.equal(returning.e.waiting,true)
 const [seated]=advance(7,worker)[2]
 assert.equal(seated.moving,false)
 const [departing]=advance(7.3,[])[2]
 assert.ok(departing.outbound&&departing.distance<seated.distance)
 assert.deepEqual(advance(11,[]).flat(),[])
})

test('a reversal brakes and pivots without snapping, including a second change while turning',()=>{
 const path=stationPath([[0,0,0],[0,0,6]]),worker=[[1,0,0]]
 function run(substeps){
  const advance=traffic()
  const frame=(t,wanted)=>{
   const [{distance,outbound,turn}]=advance(t,wanted)[0]
   return path.sample(distance,outbound,0,turn)
  }
  advance(0,worker,{opening:true})
  const before=frame(1,worker)
  assert.deepEqual(frame(1,[]),before,'same instant as the assignment change')
  for(let k=1;k<substeps;k++)frame(1+.19*k/substeps,[])
  const middle=frame(1.19,[])
  assert.ok(middle.stride<.01&&Math.abs(Math.cos(middle.yaw))<.01)
  const resumed=frame(1.19,worker)
  assert.ok(Math.abs(resumed.yaw-middle.yaw)<1e-8)
  assert.deepEqual(resumed.position,middle.position)
  for(let k=1;k<substeps;k++)frame(1.19+.48*k/substeps,worker)
  return frame(1.67,worker)
 }
 const sparse=run(1),frequent=run(12)
 assert.ok(Math.abs(sparse.position[2]-frequent.position[2])<1e-8,'independent of redraw rate')
 assert.equal(sparse.stride,1)
 assert.equal(sparse.yaw,0)
})

test('a transfer keeps the original station reserved until departure and takes only the latest destination',()=>{
 const advance=traffic()
 advance(0,[[1,0,0]])
 const departure=advance(.4,[[1,1,1],[2,0,0]])
 assert.deepEqual(departure.flat().map(p=>p.e.agent),[1])
 assert.ok(departure[0][0].outbound)
 const next=[[1,3,3],[2,0,0]]
 assert.ok(advance(.75,next)[0][0].outbound)
 const doorstep=advance(4,next)
 assert.deepEqual(doorstep.flat().map(p=>p.e.agent),[2])
 assert.equal(doorstep[0][0].distance,0)
 const entered=advance(4.5,next)
 assert.equal(entered[1].length,0)
 assert.equal(entered[3][0].slot,3)
 assert.ok(entered[3][0].moving&&!entered[3][0].outbound)
 const final=advance(10,next)
 assert.ok(final.flat().every(p=>!p.moving))
 assert.equal(final[3][0].e.agent,1)
 assert.equal(final[0][0].e.agent,2)
})

test('changing slots within a room walks out and back, while grouping removes the agent immediately',()=>{
 const advance=traffic()
 advance(0,[[9,3,1]])
 const target=[[9,3,4]]
 const [out]=advance(.3,target)[3]
 assert.equal(out.slot,1)
 assert.ok(out.outbound)
 assert.deepEqual(advance(4,target).flat(),[])
 const [back]=advance(5,target)[3]
 assert.equal(back.slot,4)
 assert.ok(back.moving&&!back.outbound)
 const hidden=[[],[],[],[{agent:9}]]
 const wanted=[[10,3,4]]
 assert.ok(!advance(5.3,wanted,{hidden}).flat().some(p=>p.e.agent===9))
 const [replacement]=advance(5.8,wanted,{hidden})[3]
 assert.equal(replacement.e.agent,10)
 assert.deepEqual(advance(6,[],{hidden:[[],[],[],[{agent:10}]]}).flat(),[])
})

test('seeking, rewinding and instant playback clear stale walkers and seat the requested cast',()=>{
 const advance=traffic()
 const initial=advance(0,[[1,0,0]])
 assert.equal(initial[0][0].moving,false)
 assert.ok(advance(.2,[[2,0,0]])[0][0].outbound)
 for(const [clock,options,agent] of [[4,{jump:true},2],[1,{},3],[1.2,{instant:true,opening:true},4]]){
  const frame=advance(clock,[[agent,0,0]],options)
  assert.deepEqual(frame.flat().map(p=>p.e.agent),[agent])
  assert.equal(frame[0][0].distance,6)
  assert.equal(frame[0][0].moving,false)
 }
})

function checkSpiralLanding(route,path,solids){
 const worker=createRoomWorker(T,0)
 const down=new T.Vector3(0,-1,0)
 let distance=0
 for(let i=1;i<route.length;i++){
  const point=route[i]
  distance+=new T.Vector3(...point).distanceTo(new T.Vector3(...route[i-1]))
  if(point[1]<-.3)continue
  const boot=worker.root.getObjectByName(i%2?'Left boot':'Right boot')
  for(const outbound of [false,true]){
   const gait=path.gait(distance,outbound,0)
   worker.root.position.set(...gait.position)
   worker.root.rotation.y=gait.yaw
   worker.update(0,{moving:true,...gait})
   const sole=boot.localToWorld(new T.Vector3(0,0,.03))
   sole.y+=.04
   const [hit]=new T.Raycaster(sole,down,0,.08).intersectObjects(solids,false)
   assert.ok(hit&&Math.abs(hit.distance-.04)<.01,'ground under the planted foot at spiral step '+i)
  }
  if(point[1]>=0)break
 }
}

test('all twenty routes reach the real world-space benches and every owl has a solid perch',t=>{
 // The observatory draws its chart texture on a canvas. Geometry needs no GPU.
 const previous=globalThis.document
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 for(const build of [buildObservatory,buildSkyport,buildForge,buildAlchemy]){
  const scene=new T.Scene()
  const maps=Object.fromEntries(['stone','floor','metal','vista','wood'].map(k=>[k,new T.Texture()]))
  const kit=forgeKit(T,scene,maps)
  kit.shadow=()=>{}
  const room=build(kit)
  batchForge(T,scene)
  scene.updateMatrixWorld(true)
  const solids=[]
  scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent)solids.push(o)})
  assert.equal(room.routes.length,5)
  assert.equal(room.perches.length,5)
  for(const [i,route] of room.routes.entries()){
   const label=build.name+' station '+i
   assert.ok(route.every(p=>p.length===3&&p.every(Number.isFinite)),label)
   const path=stationPath(route)
   assert.ok(path.length>0,label)
   if(build===buildForge){
    if(i===0)checkSpiralLanding(route,path,solids)
    const first=path.sample(0,false,0)
    assert.deepEqual(first.position,route[0],'complete spiral retained')
    assert.ok(path.sample(path.distanceAt(1.5),false,0).position[1]>-2.5,'reaches the visible stair quickly')
   }
   const [x,y,z,yaw=0]=room.seats[i]
   const seat=(room.parentFor?.(i)??scene).localToWorld(new T.Vector3(x,y,z))
   const end=path.sample(path.length,false,yaw)
   assert.ok(seat.distanceTo(new T.Vector3(...end.position))<1e-5,label+' route endpoint')
   const perch=room.perches[i]
   assert.ok(perch.length===4&&perch.every(Number.isFinite),label)
   const [u,h,v]=perch
   const ray=new T.Raycaster(new T.Vector3(u,h+.09,v),new T.Vector3(0,-1,0),0,.18)
   const [hit]=ray.intersectObjects(solids,false)
   assert.ok(hit&&Math.abs(hit.point.y-h)<.035,label+' perch support')
  }
 }
})

function bridgeTraffic(){
 const advance=createRoomTraffic(Array.from({length:4},()=>[stationPath([[0,0,0],[0,0,1]])]))
 return (clock,n,options={})=>advance(Array.from({length:4},(_,i)=>n===i?[{slot:0,e:{agent:2}}]:[]),{clock,...options})
}

test('only transfers between the Forge and Alchemy use the lower bridge in either direction',()=>{
 for(const [west,east,lower] of [[2,3,true],[2,0,false],[1,3,false],[1,0,false]]){
  for(const [from,to] of [[west,east],[east,west]]){
   const step=bridgeTraffic()
   step(0,from)
   const {crossings,rooms}=step(1,to)
   assert.equal(rooms.flat().length,0)
   assert.equal(crossings.length,1)
   assert.equal(crossings[0].lower,lower,`bridge from ${from} to ${to}`)
   assert.equal(step(3.5,to).rooms[to][0].distance,0)
  }
 }
})

test('walkers can choose a span in the turret but cannot switch spans mid-crossing',()=>{
 for(const [first,next,lower] of [[3,0,true],[0,3,false]]){
  const step=bridgeTraffic()
  step(0,2)
  assert.deepEqual(step(1,1).crossings,[],'still in the west turret')
  assert.equal(step(1.08,first).crossings[0].lower,lower)
  const midway=step(1.8,next).crossings[0]
  assert.equal(midway.direction,1)
  assert.equal(midway.lower,lower)
  assert.equal(step(3.5,next).rooms[next][0].distance,0)
 }
})

test('the bridge connects opposite towers and a gnome can turn back without duplicating',()=>{
 const step=bridgeTraffic()
 step(0,2)
 const start=step(1,3)
 assert.equal(start.rooms.flat().length,0)
 assert.ok(start.crossings[0].x<0)
 const midway=step(2.25,3)
 assert.equal(midway.crossings[0].direction,1)
 assert.ok(midway.crossings[0].x>0)
 assert.ok(Math.abs((midway.crossings[0].x-start.crossings[0].x)/1.25-1.8)<1e-6)
 assert.deepEqual(step(2.25,3),midway)
 const pivot=step(2.44,1).crossings[0]
 assert.ok(Math.abs(pivot.direction*Math.PI/2+pivot.turn)<1e-6,'turns through the center lane')
 const reverse=step(2.8,1)
 assert.equal(reverse.crossings[0].direction,-1)
 assert.equal(reverse.crossings[0].turn,0)
 assert.equal(reverse.crossings[0].lower,true,'return along the same lower span')
 assert.ok(reverse.crossings[0].x<midway.crossings[0].x)
 const landed=step(4.1,1)
 assert.deepEqual(landed.crossings,[])
 assert.equal(landed.rooms[1][0].distance,0)
 step(5.1,1)
 assert.equal(step(6.1,0).crossings[0].lower,false,'a new journey chooses its own span')
 assert.deepEqual(step(6.4,0,{jump:true}).crossings,[])
})
