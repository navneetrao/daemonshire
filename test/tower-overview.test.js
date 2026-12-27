import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {towerOpenings,towerSizes,towerProjection} from '../web/tower-camera.js'
import {buildTowerShell} from '../web/tower-shell.js'
import {buildFoundation} from '../web/tower-foundation.js'
import {forgeKit,batchForge} from '../web/forge-kit.js'

const views=[
 {width:320,height:740,angles:[-.46,.36],zoom:1,panX:0,panY:0},
 {width:1900,height:680,angles:[.46,.6],zoom:1,panX:0,panY:0},
 {width:1097,height:701,angles:[-.24,.49],zoom:2.35,panX:268,panY:-135}
]

test('the larger Skyport sits above the Forge and the raised Observatory above Alchemy',()=>{
 assert.deepEqual(towerOpenings.map(([x])=>x),[9.9,-11.5,-11.5,9.9])
 assert.deepEqual(towerSizes,[[16.5,12],[19.8,10.6],[17.8,9.4],[14.6,8.4]])
 for(const [upper,lower,deck] of [[0,3,1.5],[1,2,.4]]){
  assert.ok(Math.abs(towerOpenings[upper][1]-towerSizes[upper][1]/2-deck)<1e-6)
  assert.ok(Math.abs(towerOpenings[lower][1]+towerSizes[lower][1]/2+.4)<1e-6,'lower halls meet the bridge beam')
 }
})

function near([x,y],[u,v]){
 assert.ok(Math.hypot(x-u,y-v)<1e-6,`expected (${u}, ${v}), got (${x}, ${y})`)
}

// Use the renderer’s actual orthographic lens as an independent reference for
// the CSS-pixel coordinates used by the canvas labels and pointer handlers.
function cameraFor(options){
 const layout=towerProjection(options)
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,120)
 layout.aim(camera)
 function screen(x,y,z=0){
  const p=new T.Vector3(x,y,z).project(camera)
  return [(p.x+1)*options.width/2,(1-p.y)*options.height/2]
 }
 return {layout,screen,camera}
}

test('tower apertures agree with the Three.js lens and pick the correct room after rotation, zoom and pan',()=>{
 for(const view of views){
  const {layout,screen,camera}=cameraFor(view)
  for(const [room,[x,y]] of towerOpenings.entries()){
   const [w,h]=towerSizes[room]
   near(layout.roomSize(room),[w*view.width/(camera.right-camera.left),h*view.height/(camera.top-camera.bottom)])
   for(const [u,v] of [[.01,.99],[.5,.5],[.99,.01]]){
    const point=screen(x+(u-.5)*w,y+(.5-v)*h)
    near(layout.roomPoint(room,u,v),point)
    assert.equal(layout.pick(...point),room)
   }
   assert.equal(layout.pick(...screen(0,y)),-1,'ravine between towers')
   for(const side of [-1,1]){
    assert.equal(layout.pick(...screen(x+side*(w/2+.04),y)),-1,'past the jamb')
    assert.equal(layout.pick(...screen(x,y+side*(h/2+.04))),-1,'past the sill or lintel')
   }
  }
 }
})

test('each projected medal selects its own event even when narrow-screen hit areas overlap',()=>{
 for(const view of views){
  const {layout,screen}=cameraFor(view)
  for(const [i,x] of [-3.2,-1.9,1.9,3.2].entries()){
   const center=screen(x,0,.51)
   near(layout.medals[i],center)
   assert.equal(layout.badgeAt(...center),i)
  }
  assert.equal(layout.badgeAt(...screen(0,0,.51)),-1,'tower clock')
 }
})

test('travel starts at the current overview and ends with the selected room filling the viewport',()=>{
 for(const view of views){
  const overview=towerProjection(view)
  for(const [room,[x,y]] of towerOpenings.entries()){
   const [w,h]=towerSizes[room]
   const at=fraction=>cameraFor({...view,travel:{room,fraction}})
   const start=at(0),middle=at(.51),end=at(1)
   near(start.layout.roomSize(room),overview.roomSize(room))
   near(end.layout.roomSize(room),[view.width,view.height])
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,1],[.5,.5]]){
    near(start.layout.roomPoint(room,u,v),overview.roomPoint(room,u,v))
    near(middle.layout.roomPoint(room,u,v),middle.screen(x+(u-.5)*w,y+(.5-v)*h))
    near(end.screen(x+(u-.5)*w,y+(.5-v)*h),[view.width*u,view.height*v])
   }
   assert.equal(middle.layout.pick(...middle.screen(x,y)),room)
   assert.equal(end.layout.pick(view.width/2,view.height/2),room)
  }
 }
})

test('batched masonry leaves the four rooms open and the central clock still runs and seeks',()=>{
 const scene=new T.Scene()
 const maps=Object.fromEntries(['stone','floor','metal','wood','vista'].map(k=>[k,new T.Texture()]))
 const kit=forgeKit(T,scene,maps)
 const tick=buildTowerShell(kit)
 buildFoundation(kit)
 batchForge(T,scene)
 scene.updateMatrixWorld(true)
 const solid=[],hands=[]
 scene.traverseVisible(o=>{
  if(o.isMesh&&!o.material.transparent)solid.push(o)
  if(o.userData.dynamic){
   const {x,y}=o.getWorldPosition(new T.Vector3())
   if(Math.hypot(x,y)<.001&&o.getObjectByProperty('isMesh',true))hands.push(o)
  }
 })
 function blocked(x,y){
  const ray=new T.Raycaster(new T.Vector3(x,y,3),new T.Vector3(0,0,-1))
  return ray.intersectObjects(solid,false).length>0
 }
 for(const [i,[x,y]] of towerOpenings.entries()){
  const [w,h]=towerSizes[i]
  for(const dx of [-.39,0,.39])assert.equal(blocked(x+w*dx,y),false,'clear opening '+i)
  const sill=y-h/2
  assert.ok(blocked(x,sill-.04),'stone or timber under room '+i)
  assert.equal(blocked(x,sill+.04),false,'room '+i+' clears its sill')
  if(i<2)assert.equal(blocked(x,y+h/2+.29),false,'open sky over the terrace')
 }
 // A ray between the two deck heights must pass through the airship landing
 // on the left, but hit the raised observatory platform on the right.
 const [[east],[west]]=towerOpenings
 assert.equal(blocked(west,.86),false)
 assert.ok(blocked(east,.86))
 // The lower sills step in the opposite direction at the same two X values.
 assert.equal(blocked(west,-9.3),false)
 assert.ok(blocked(east,-9.3))
 for(const [x,base] of [[west,-11.6],[east,-10.6]]){
  assert.ok(blocked(x,base+.085),'base of the shell')
  assert.ok(blocked(x,base-.085),'mountain foundation meets the shell')
 }
 assert.ok(blocked(0,0),'clock face on the bridge')
 for(const y of [-16,-6,5])assert.equal(blocked(0,y),false,'the bridge leaves the ravine open')
 assert.ok(hands.length>=2,'both hands survived static batching')
 function clock(t){
  tick(t)
  scene.updateMatrixWorld(true)
  return hands.map(hand=>hand.matrixWorld.toArray())
 }
 const before=clock(1.2),later=clock(4.8)
 for(const [i,pose] of later.entries()){
  assert.ok(pose.every(Number.isFinite))
  assert.notDeepEqual(pose,before[i])
 }
 assert.deepEqual(clock(1.2),before)
})
