import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {forgeKit,batchForge} from '../web/forge-kit.js'
import {createRoomWorker} from '../web/forge-workers.js'
import {buildObservatory} from '../web/observatory.js'
import {buildSkyport} from '../web/skyport.js'
import {buildAlchemy} from '../web/alchemy.js'

// Artwork such as the engraved star charts uses Canvas2D. Render no pixels
// in Node, but run the same scene builders, batching, poses and transforms.
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{
 get:(obj,key)=>obj[key]??(()=>{})
})
function buildScene(t,build){
   const original=globalThis.document
   globalThis.document={createElement:()=>({getContext:()=>ctx})}
   t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
   const scene=new T.Scene()
   const maps=Object.fromEntries(['stone','floor','metal','vista','wood'].map(key=>[key,new T.Texture()]))
   const kit=forgeKit(T,scene,maps)
   kit.shadow=()=>{}
   const room=build(kit)
   batchForge(T,scene)
   return {room,scene}
}

test('Observatory shutters give the telescope clearance and reverse, pause and seek with playback',t=>{
 const {room,scene}=buildScene(t,buildObservatory)
 const tube=scene.getObjectByName('Observatory telescope')
 const shutters=[1,2,3].map(i=>scene.getObjectByName('Dome shutter '+i))
 const angles=()=>shutters.map(o=>o.rotation.y)
 // The barrel and eyepiece must stay on the pivot after static batching.
 const bounds=()=>new T.Box3().setFromObject(tube,true)
 room.update(0,[])
 assert.deepEqual(angles(),[0,0,0])
 assert.equal(tube.rotation.x,-.162)
 const parked=bounds()
 assert.ok(parked.max.x-parked.min.x>4)
 room.update(.5,[true])
 assert.ok(angles().every(a=>a>0))
 assert.equal(tube.rotation.x,-.162)
 room.update(3,[true])
 const open=angles()
 assert.ok(Math.abs(tube.rotation.x+.426)<1e-6)
 assert.ok(bounds().max.y>parked.max.y+.5)
 room.update(3,[])
 assert.deepEqual(angles(),open)
 room.update(4,[])
 const closing=angles()
 assert.ok(closing.every((a,i)=>a>0&&a<open[i]))
 room.update(4.4,[true])
 assert.ok(angles().every((a,i)=>a>closing[i]&&a<open[i]))
 room.update(7,[])
 assert.deepEqual(angles(),[0,0,0])
 assert.equal(tube.rotation.x,-.162)
 room.update(7,[true],true)
 assert.deepEqual(angles(),open)
 room.update(1,[])
 assert.deepEqual(angles(),[0,0,0])
})

test('the Observatory eyepiece clears the hat and nose, then lines up with the scaled eye',t=>{
 const {room,scene}=buildScene(t,buildObservatory)
 const tube=scene.getObjectByName('Observatory telescope')
 let rig
 const worker=createRoomWorker(T,0,{...room,equip:(_,bones)=>{rig=bones}})
 const [x,y,z,yaw]=room.seats[0]
 worker.root.position.set(x,y,z)
 worker.root.rotation.y=yaw
 scene.add(worker.root)
 const ray=new T.Raycaster()
 for(const [time,identity] of [[0,0],[1.85,1],[2.28,2],[2.4,2],[2.6,0],[3.1,1],[4,2],[4.08,2],[4.63,0]]){
  const waiting=time>4
  worker.update(time,{identity,waiting})
  room.update(time,[!waiting])
  scene.updateMatrixWorld(true)
  const axis=tube.getWorldDirection(new T.Vector3())
  const head=[]
  rig.head.traverseVisible(o=>{if(o.isMesh)head.push(o)})
  // Cast towards the glass and towards the face from opposite ends of
  // the same metre. Overlap would make the two hit distances sum to < 1.
  for(const [u,v] of [[0,0],[0,.04],[.03,-.03],[.08,-.065]]){
   const start=tube.localToWorld(new T.Vector3(u,v,-3))
   ray.set(start,axis)
   const [glass]=ray.intersectObject(tube,true)
   ray.set(start.add(axis),axis.clone().negate())
   const [skin]=ray.intersectObjects(head,false)
   assert.ok(glass&&(!skin||glass.distance+skin.distance>1),`eyecup clearance at ${time}s`)
  }
  if(time>=2.6&&!waiting){
   const eye=rig.head.localToWorld(rig.rightEye.clone())
   ray.set(eye,rig.head.getWorldDirection(new T.Vector3()))
   const [hit]=ray.intersectObject(tube,true)
   assert.ok(hit&&hit.distance>.04&&hit.distance<.09,'eye relief')
   const center=tube.worldToLocal(hit.point)
   assert.ok(Math.hypot(center.x,center.y)<.005,'gaze through the center of the eyepiece')
  }
 }
})

test('the Skyport spyglass follows the right eye without touching the face',t=>{
 const {room}=buildScene(t,buildSkyport)
 let rig
 const worker=createRoomWorker(T,1,{...room,equip(i,bones){
  rig=bones
  room.equip(i,bones)
 }})
 for(const [identity,time] of [[0,0],[1,2],[2,6]]){
  worker.update(time,{identity})
  worker.root.updateMatrixWorld(true)
  const eye=rig.head.localToWorld(rig.rightEye.clone())
  const ray=new T.Raycaster(eye,rig.head.getWorldDirection(new T.Vector3()))
  const [rim]=ray.intersectObject(rig.tool,true)
  assert.ok(rim&&rim.distance>.05&&rim.distance<.09,'eye relief')
  const center=rig.tool.worldToLocal(rim.point)
  assert.ok(Math.hypot(center.x,center.y)<.001,'gaze through the spyglass axis')
  const inverse=rig.tool.matrixWorld.clone().invert(),point=new T.Vector3()
  rig.head.traverseVisible(mesh=>{
   if(!mesh.isMesh)return
   const local=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)
   const positions=mesh.geometry.attributes.position
   for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i).applyMatrix4(local)
    if(Math.hypot(point.x,point.y)<.06)assert.ok(point.z<center.z,'face behind the rim')
   }
  })
 }
})

test('Alchemy batches its glass and six elixirs and switches transmission for the overview',t=>{
 const {room,scene}=buildScene(t,buildAlchemy)
 const fixed=[],liquids=[],held=[]
 scene.traverseVisible(o=>{
   if(!o.isMesh)return
   if(o.material.name==='Apothecary glass')fixed.push(o)
   if(o.material.name?.startsWith('Elixir '))liquids.push(o)
 })
 // The pouring flask moves with its owner, outside the fixed shelf batch.
 const tool=new T.Group()
 room.equip(2,{tool})
 tool.traverse(o=>{if(o.isMesh&&o.material.name==='Apothecary glass')held.push(o)})
 assert.equal(fixed.length,1,'one glass draw for the shelves and benches')
 const bounds=new T.Box3().setFromObject(fixed[0])
 assert.ok(bounds.min.x<-6&&bounds.max.x>6,'the batch spans both apothecary racks')
 assert.equal(held.length,1,'one independently moving flask')
 const glass=fixed[0].material
 assert.ok(glass.isMeshPhysicalMaterial)
 assert.equal(held[0].material,glass)
 assert.equal(fixed[0].castShadow,false)
 assert.equal(held[0].castShadow,false)
 assert.equal(liquids.length,6,'one batched draw per liquid')
 assert.equal(new Set(liquids.map(o=>o.material.color.getHex())).size,6)
 for(const {geometry,material} of [...fixed,...held,...liquids]){
   const {position,normal,uv}=geometry.attributes
   assert.ok(position.count>0&&normal.count===position.count&&uv.count===position.count)
   for(const attr of Object.values(geometry.attributes))
     assert.ok(attr.array.every(Number.isFinite),'finite geometry for '+material.name)
   if(material===glass)continue
   assert.equal(material.transparent,false)
   // A filled vessel needs an upward-facing surface as well as side walls.
   // Height is stored locally in the UVs even after world-space batching.
   let low=1,high=0,surface=false
   for(let i=0;i<uv.count;i++){
     const h=uv.getY(i)
     low=Math.min(low,h);high=Math.max(high,h)
     if(h>.1&&normal.getY(i)>.9)surface=true
   }
   assert.ok(low>=0&&high<=1&&high>low,'normalized height for '+material.name)
   assert.ok(surface,'meniscus on '+material.name)
 }
 const transmission=glass.transmission
 assert.ok(transmission>=.96&&transmission<=.99)
 for(const overview of [true,false]){
   room.setOverview(overview)
   assert.equal(fixed[0].material,glass)
   assert.equal(held[0].material,glass)
   assert.equal(glass.transparent,overview)
   assert.equal(glass.transmission,overview?0:transmission)
 }
})

for(const build of [buildObservatory,buildSkyport,buildAlchemy]){
 test(build.name+' animates all five benches and lets workers rest and walk',t=>{
   const {room,scene}=buildScene(t,build)
   assert.equal(room.seats.length,5)
   assert.equal(typeof room.pose,'function')
   assert.ok(scene.children.some(o=>o.isLight||o.getObjectByProperty('isLight',true)))
   const crew=room.seats.map(([x,y,z,yaw],i)=>{
     let rig
     const worker=createRoomWorker(T,i,{...room,equip(slot,bones){
       rig=bones
       room.equip?.(slot,bones)
     }})
     worker.root.position.set(x,y,z)
     worker.root.rotation.y=yaw
     scene.add(worker.root)
     return {worker,rig}
   })
   function frame(time,state={}){
     room.update(time,state.waiting||state.moving?[]:crew.map(()=>true))
     for(const {worker} of crew)worker.update(time,state)
     scene.updateMatrixWorld(true)
     scene.traverseVisible(obj=>{
       assert.ok(obj.matrixWorld.elements.every(Number.isFinite),'finite transform in '+build.name)
     })
     return crew.map(({rig})=>[rig.left,rig.right,rig.head,rig.torso].flatMap(o=>o.matrix.toArray()))
   }
   const a=frame(.31),b=frame(1.46)
   for(const [i,pose] of a.entries())assert.notDeepEqual(pose,b[i],'animation at station '+i)
   frame(1.46,{waiting:true})
   for(const {rig} of crew)assert.equal(rig.tool.visible,false)
   frame(1.46,{moving:true})
   for(const {rig} of crew)assert.equal(rig.tool.visible,false)
   assert.deepEqual(frame(.31),a,'seeking after a walk restores the original work pose')
   room.update(8.3,[])
 })
}
