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
