import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {forgeKit,surfaceNormals} from '../web/forge-kit.js'
import {createTowerBird} from '../web/tower-birds.js'
import {createRoomEffects,owlFlight} from '../web/tower-effects.js'

test('room finishes keep bump relief without pixels and preserve roughness with normal maps',()=>{
 const textures=Object.fromEntries(['stone','floor','wood','metal'].map(key=>[key,new T.Texture()]))
 const materials=()=>forgeKit(T,new T.Scene(),textures).mat
 const fallback=materials()
 for(const map of Object.values(textures)){
  assert.equal(surfaceNormals(T,map),null)
  map.surfaceNormals=new T.Texture()
 }
 const mapped=materials()
 for(const [name,key] of [['stone','stone'],['floor','floor'],['wood','wood'],['brass','metal']]){
  assert.ok(fallback[name].bumpMap&&fallback[name].bumpScale>0,name)
  assert.equal(fallback[name].normalMap,null)
  assert.equal(mapped[name].normalMap,textures[key].surfaceNormals)
  assert.equal(mapped[name].normalMapType,T.TangentSpaceNormalMap)
  assert.equal(mapped[name].roughness,fallback[name].roughness)
 }
 for(const name of ['floor','brass']){
  assert.equal(mapped[name].roughnessMap.source,fallback[name].roughnessMap.source)
  assert.equal(mapped[name].roughnessMap.colorSpace,T.NoColorSpace)
 }
})

test('tiled normal maps encode unit vectors with the slope and V direction of the source',()=>{
 const size=8,data=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const gray=16*(x+y)
  data.set([gray,gray,gray,255],4*(y*size+x))
 }
 const map=new T.DataTexture(data,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 for(const flip of [true,false]){
  map.flipY=flip
  const normal=surfaceNormals(T,map)
  assert.equal(normal.colorSpace,T.NoColorSpace)
  assert.equal(normal.wrapS,T.RepeatWrapping)
  assert.equal(normal.wrapT,T.RepeatWrapping)
  const pixels=normal.image.data
  const slope=(x,y)=>new T.Vector3().fromArray(pixels,4*(y*size+x)).divideScalar(127.5).subScalar(1)
  const center=slope(4,4),seam=slope(0,0)
  assert.ok(center.x<0&&center.z>0)
  assert.ok(flip?center.y>0:center.y<0)
  assert.ok(seam.x>0&&seam.y*center.y<0,'height wraps to the opposite edge')
  for(let i=0;i<size*size;i++)assert.ok(Math.abs(slope(i%size,Math.floor(i/size)).length()-1)<.01)
 }
})

test('perched birds stay grounded while a second bird spreads and beats its wings independently',()=>{
 // Precise bounds include the current deformed vertices, even for shared geometry.
 const bounds=bird=>new T.Box3().setFromObject(bird.root,true)
 for(const phoenix of [false,true]){
  const still=createTowerBird(T,phoenix),flying=createTowerBird(T,phoenix)
  still.pose(.29,0)
  const perched=bounds(still)
  assert.ok(Math.abs(perched.min.y)<.005,'feet touch the perch')
  const spans=[0,.08,.16,.24,.32,.4].map(t=>{
   flying.pose(t,1)
   return bounds(flying).getSize(new T.Vector3()).x
  })
  assert.ok(Math.max(...spans)>perched.getSize(new T.Vector3()).x+.5,'wings open')
  assert.ok(Math.max(...spans)-Math.min(...spans)>.1,'wings flap')
  assert.deepEqual(bounds(still),perched,'another bird cannot move the perched one')
  flying.pose(.29,0)
  assert.deepEqual(bounds(flying),perched,'landing restores the same pose')
 }
})

test('only a stationary waiting session gets a perched owl hit and clear cancels live effects',()=>{
 const scene=new T.Scene(),perches=[[-2,1,3,0],[2,1.5,-1,.43]]
 const room={perches,routes:[[[0,0,0],[-2,0,2]],[[0,0,0],[1,0,-1]]]}
 const effects=createRoomEffects({T,scene},room,0)
 const e={agent:42,waiting:true},actor={slot:1,e,moving:false}
 function frame(t,occupants){
  const hits=[]
  effects.update(t,occupants,(...args)=>hits.push(args))
  return hits
 }
 function visible(){
  const bounds=new T.Box3()
  scene.updateMatrixWorld()
  scene.traverseVisible(o=>{if(o.geometry)bounds.expandByObject(o,true)})
  return bounds
 }
 assert.deepEqual(frame(0,[{...actor,moving:true}]),[])
 assert.ok(visible().isEmpty())
 assert.deepEqual(frame(.1,[actor]),[[1,e,2,1.5,-1]])
 assert.ok(Math.abs(visible().min.y-1.5)<.005)
 assert.deepEqual(frame(.2,[{...actor,e:{...e,waiting:false}}]),[])
 assert.ok(visible().isEmpty())
 effects.cue(1,1,'send',e.agent)
 effects.cue(1,0,'phoenix',7)
 assert.deepEqual(frame(1.3,[actor]),[],'a flying owl has no perch hit')
 assert.ok(!visible().isEmpty())
 effects.clear()
 assert.ok(visible().isEmpty())
 assert.deepEqual(frame(1.4,[]),[])
 assert.ok(visible().isEmpty(),'cancelled flights and sparks stay cleared')
 assert.deepEqual(frame(1.5,[actor]),[[1,e,2,1.5,-1]])
})

test('couriers launch forward, follow their direction of travel, and slow down to land',()=>{
 for(const perch of [[-2,1,3,-.56],[2,1.5,-1,.43],[4,1.7,2.5,-.69],[-6,2,-3,.8]]){
  const origin=new T.Vector3(...perch.slice(0,3)),epsilon=.0001
  for(const inbound of [false,true]){
   const atPerch=owlFlight(perch,0,inbound?1:0,inbound)
   assert.ok(new T.Vector3(...atPerch.position).distanceTo(origin)<1e-8)
   assert.equal(atPerch.flight,0)
   for(let p=.01;p<1;p+=.02){
    const pose=owlFlight(perch,0,p,inbound)
    const a=new T.Vector3(...owlFlight(perch,0,p-epsilon,inbound).position)
    const b=new T.Vector3(...owlFlight(perch,0,p+epsilon,inbound).position)
    const travel=b.sub(a);travel.y=0;travel.normalize()
    assert.ok(travel.dot(new T.Vector3(Math.sin(pose.yaw),0,Math.cos(pose.yaw)))>.999,'the owl faces its path')
    assert.ok(Math.abs(pose.bank)<=.38,'bank stays controlled')
   }
  }
  const launch=new T.Vector3(...owlFlight(perch,0,.1).position).sub(origin)
  assert.ok(launch.z>0&&launch.y<Math.hypot(launch.x,launch.z),'clear the perch forward before climbing')
  const launchHeading=owlFlight(perch,0,0).yaw
  assert.ok(Math.abs(launchHeading-perch[3])<1e-8,'no yaw snap at takeoff')
  const approach=owlFlight(perch,0,.9999,true)
  const earlier=owlFlight(perch,0,.99,true)
  assert.ok(new T.Vector3(...approach.position).distanceTo(origin)<new T.Vector3(...earlier.position).distanceTo(origin)/1000,'landing velocity tends to zero')
 }
})

test('gliding quiets both wing beats and wingtip flex, while landing extends the feet',()=>{
 const bird=createTowerBird(T),wing=bird.root.getObjectByName('port'),feet=bird.root.getObjectByName('feet')
 function span(effort){
  const angles=[],tips=[]
  for(let i=0;i<30;i++){
   bird.pose(i/60,1,{effort})
   angles.push(wing.rotation.z);tips.push(wing.children[0].morphTargetInfluences[0])
  }
  return [Math.max(...angles)-Math.min(...angles),Math.max(...tips)-Math.min(...tips)]
 }
 const beating=span(1),gliding=span(.12)
 assert.ok(gliding.every((range,i)=>range<beating[i]*.25),'a glide holds the wings steady')
 bird.pose(.3,1)
 const tucked=feet.position.y
 bird.pose(.3,1,{brake:1})
 assert.ok(feet.position.y<tucked*.25,'feet lower before touchdown')
})

test('an active courier is not teleported back by another session event',()=>{
 const perch=[2,1.5,-1,.43],scene=new T.Scene()
 const effects=createRoomEffects({T,scene},{perches:[perch],routes:[[[0,0,0]]]},0)
 const occupants=[{slot:0,e:{agent:42}}]
 effects.cue(0,0,'send',42)
 effects.update(.9,occupants,()=>{})
 const bird=scene.getObjectByName('bird'),before=bird.position.clone()
 effects.cue(.9,0,'deliver',42)
 effects.update(.9,occupants,()=>{})
 assert.ok(bird.position.distanceTo(before)<1e-8)
 effects.update(2.81,occupants,()=>{})
 assert.equal(bird.visible,false,'the flight still finishes on its original schedule')
})

test('incoming mail touches down and turns on the perch before departing',()=>{
 const perch=[2,1.5,-1,.43],scene=new T.Scene()
 const effects=createRoomEffects({T,scene},{perches:[perch],routes:[[[0,0,0]]]},0)
 const occupants=[{slot:0,e:{agent:42}}],home=new T.Vector3(...perch.slice(0,3))
 effects.cue(0,0,'deliver',42)
 effects.update(2.7999,occupants,()=>{})
 const bird=scene.getObjectByName('bird'),approach=bird.quaternion.clone()
 assert.ok(bird.position.distanceTo(home)<1e-6)
 effects.update(2.8,occupants,()=>{})
 assert.ok(bird.quaternion.angleTo(approach)<.001,'touchdown does not snap orientation')
 effects.update(3.4499,occupants,()=>{})
 assert.ok(bird.position.distanceTo(home)<1e-8,'turning stays on the perch')
 const settled=bird.quaternion.clone()
 effects.update(3.4501,occupants,()=>{})
 assert.ok(bird.quaternion.angleTo(settled)<.001,'departure starts in the settled direction')
})
