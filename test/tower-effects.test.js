import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {forgeKit,surfaceNormals} from '../web/forge-kit.js'
import {createTowerBird} from '../web/tower-birds.js'
import {createRoomEffects} from '../web/tower-effects.js'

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
