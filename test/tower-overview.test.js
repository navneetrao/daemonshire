import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {towerOpenings,towerSizes,towerProjection,towerKeeps,lowerFloor} from '../web/tower-camera.js'
import {buildTowerShell} from '../web/tower-shell.js'
import {buildFoundation} from '../web/tower-foundation.js'
import {buildSkyport} from '../web/skyport.js'
import {forgeKit,batchForge} from '../web/forge-kit.js'

const views=[
 {width:1440,height:900,angles:[-.24,.49],zoom:1,panX:0,panY:0},
 {width:320,height:740,angles:[-.46,.36],zoom:1,panX:0,panY:0},
 {width:1900,height:680,angles:[.46,.6],zoom:1,panX:0,panY:0},
 {width:1097,height:701,angles:[-.24,.49],zoom:2.35,panX:268,panY:-135}
]

test('the larger Skyport sits above the Forge and the raised Observatory above Alchemy',()=>{
 assert.deepEqual(towerOpenings.map(([x])=>x),[9.9,-11.5,-11.5,9.9])
 assert.deepEqual(towerSizes,[[16.5,12],[19.8,10.6],[17.8,9.4],[14.6,9.4]])
 for(const [upper,lower,deck] of [[0,3,1.5],[1,2,.4]]){
  assert.ok(Math.abs(towerOpenings[upper][1]-towerSizes[upper][1]/2-deck)<1e-6)
  assert.ok(Math.abs(towerOpenings[lower][1]+5.1)<1e-6,'common lower hall center')
  assert.ok(Math.abs(towerOpenings[lower][1]+towerSizes[lower][1]/2+.4)<1e-6,'lower halls meet the bridge beam')
 }
})

test('the visible Skyport roof covers the Forge from jamb to jamb throughout rotation',()=>{
 const scene=new T.Scene()
 const maps=Object.fromEntries(['stone','floor','metal','wood','vista'].map(k=>[k,new T.Texture()]))
 const kit=forgeKit(T,scene,maps)
 kit.shadow=()=>{}
 const berth=buildSkyport(kit)
 batchForge(T,scene)
 scene.updateMatrixWorld(true)
 const decks=[]
 // Exclude the transparent backdrop, ship and overhead rigging. A hit must
 // come from the built, opaque roof at foot level, not the portal rectangle.
 // A ray through a bevel or mortar joint can reach the solid substrate
 // 12.5 cm below the upper faces of the paving stones.
 const floorBand=new T.Box3(new T.Vector3(-12,-.16,1.6),new T.Vector3(12,.12,12))
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.material.transparent||o.isInstancedMesh)return
  if(new T.Box3().setFromObject(o).intersectsBox(floorBand))decks.push(o)
 })
 decks.sort((a,b)=>a.geometry.attributes.position.count-b.geometry.attributes.position.count)
 const [w,h]=towerSizes[1],forgeWidth=towerSizes[2][0]
 const target=new T.Vector3(...berth.target)
 // Match the unzoomed room lens used to render the Skyport texture.
 const halfFov=Math.max(berth.minHalfFov??.234,.415*h/w)
 const lens=new T.PerspectiveCamera(2*Math.atan(halfFov)*180/Math.PI,w/h,.1,80)
 const ray=new T.Raycaster()
 for(const [yaw,tilt] of [[-.24,.49],[0,.48],[-.46,.36],[-.46,.6],[.46,.36],[.46,.6]]){
  const az=berth.azimuth+(yaw+.24)*berth.turnScale,pitch=berth.elevation+(tilt-.49)*1.16
  lens.position.setFromSphericalCoords(berth.distance,Math.PI/2-pitch,az).add(target)
  lens.lookAt(target)
  lens.updateMatrixWorld(true)
  // The lower hall spans only part of the larger terrace. Probe its full
  // footprint along the seam and slightly higher up on both shoulders.
  for(const y of [-1,-.93])for(const offset of [-1,-.83,-.55,0,.55,.83,1]){
   const x=offset*forgeWidth/w
   ray.setFromCamera(new T.Vector2(x,y),lens)
   const roof=decks.some(mesh=>ray.intersectObject(mesh,false).some(hit=>
    floorBand.containsPoint(hit.point)&&hit.face.normal.y>.5))
   assert.ok(roof,`missing roof at yaw ${yaw}, tilt ${tilt}, aperture (${x}, ${y})`)
  }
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

test('both halls and their plinths stay level on screen as the tower turns, zooms and pans',()=>{
 for(const view of views){
  const {layout,screen}=cameraFor(view)
  // Compare both jambs of both portals with the same pixel row of the
  // rendered tower. Checking projection parity alone misses a shared slant.
  for(const [v,y] of [[0,-.4],[.5,-5.1],[1,-9.8]]){
   const row=screen(0,y)[1]
   for(const room of [2,3])for(const u of [0,1]){
    const x=towerOpenings[room][0]+(u-.5)*towerSizes[room][0]
    const corner=screen(x,y)
    assert.ok(Math.abs(corner[1]-row)<1e-6,`hall ${room} at y=${y} is tilted at ${view.angles}`)
    near(layout.roomPoint(room,u,v),corner)
   }
  }
  // At the front and back edges of the plinth, depth may shift the
  // entire course vertically, but never one end relative to the other.
  for(const z of [.36,-4.05]){
   const left=screen(-20.4,-11.6,z),right=screen(17.2,-11.6,z)
   assert.ok(Math.abs(left[1]-right[1])<1e-6,'continuous horizontal plinth')
   near(layout.project(-20.4,-11.6,z),left)
   near(layout.project(17.2,-11.6,z),right)
  }
 }
})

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

test('batched masonry leaves the four rooms open and the central clock still runs and seeks',async t=>{
 const scene=new T.Scene()
 const maps=Object.fromEntries(['stone','floor','metal','wood','vista'].map(k=>[k,new T.Texture()]))
 const kit=forgeKit(T,scene,maps)
 const tick=buildTowerShell(kit)
 batchForge(T,scene)
 scene.updateMatrixWorld(true)
 const foundation=new T.Scene()
 buildFoundation(forgeKit(T,foundation,maps))
 batchForge(T,foundation)
 foundation.updateMatrixWorld(true)
 const solid=[],supports=[],hands=[],moving=[]
 foundation.traverseVisible(o=>{
  if(o.isMesh&&!o.material.transparent)supports.push(o)
 })
 scene.traverseVisible(o=>{
  if(o.isMesh&&!o.material.transparent)solid.push(o)
  if(o.userData.dynamic){
   moving.push(o)
   const {x,y}=o.getWorldPosition(new T.Vector3())
   if(Math.hypot(x,y)<.001&&o.getObjectByProperty('isMesh',true))hands.push(o)
  }
 })
 function front(x,y,meshes=solid){
  const ray=new T.Raycaster(new T.Vector3(x,y,3),new T.Vector3(0,0,-1))
  return ray.intersectObjects(meshes,false)[0]
 }
 const blocked=(x,y,meshes)=>!!front(x,y,meshes)
 await t.test('the turret and bridge panes sit behind the stone reveals and metal mullions',()=>{
  for(const {s,edge} of towerKeeps){
   for(const [x,y,pane,jamb] of [[s*(edge+.895),-7,.12,.29],[s*2.138,1.66,.07,.18]]){
    const bar=front(x,y)
    for(const side of [-1,1]){
     const glass=front(x+side*pane,y),stone=front(x+side*jamb,y)
     assert.ok(glass&&stone&&bar,'window in the built facade')
     assert.ok(glass.object.material.emissive.getHex()>0&&!glass.object.castShadow,'visible lit pane')
     assert.ok(glass.uv.x>0&&glass.uv.x<1&&glass.uv.y>0&&glass.uv.y<1,'local glass coordinates')
     assert.ok(bar.point.z>glass.point.z+.02,'mullion in front of the glass')
     assert.ok(stone.point.z>glass.point.z+.07,'deep stone reveal')
     assert.ok(stone.object.castShadow&&stone.object.receiveShadow,'shadowed masonry')
    }
   }
  }
 })
 await t.test('the moon caches static shadows without the moving clock',()=>{
  const moon=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
  assert.ok(moon&&moon.shadow.needsUpdate,'initial shadow pass requested')
  assert.equal(moon.shadow.autoUpdate,false)
  for(const part of moving)part.traverse(o=>{
   if(o.isMesh)assert.equal(o.castShadow,false,'no frozen silhouettes of hands or gears')
  })
  moon.shadow.needsUpdate=false // Simulate the renderer consuming the first pass.
  tick(2)
  assert.equal(moon.shadow.needsUpdate,false,'animation reuses the map')
 })
 await t.test('the medal hit targets stay on the raised centers of the four sculpted rosettes',()=>{
  const ray=new T.Raycaster()
  const mounts=[-3.2,-1.9,1.9,3.2].map(x=>{
   const hub=front(x,0),petal=front(x,.185),back=front(x+.075,.185)
   assert.ok(hub&&petal&&back&&hub.point.z>petal.point.z&&petal.point.z>back.point.z+.035,
     'raised hub and folded petal over a recessed plate')
   return hub.point
  })
  for(const view of views){
   const {layout,camera}=cameraFor(view)
   for(const [i,[u,v]] of layout.medals.entries()){
    ray.setFromCamera(new T.Vector2(2*u/view.width-1,1-2*v/view.height),camera)
    const [hit]=ray.intersectObjects(solid,false)
    assert.ok(hit&&hit.point.distanceTo(mounts[i])<.05,'projected center lands on its metal hub')
   }
  }
 })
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
 // Separate the rock from the shell so a raised foundation cannot mask
 // a shortened plinth. Both keeps share the same bottom course.
 for(const x of [west,east]){
  assert.ok(blocked(x,-11.6+.085),'base of the shell')
  assert.equal(blocked(x,-11.6-.085),false,'plinth ends at the common baseline')
  assert.ok(blocked(x,-11.6-.085,supports),'mountain foundation meets the shell')
  assert.equal(blocked(x,-11.6+.085,supports),false,'no rock above the plinth')
 }
 assert.ok(blocked(0,0),'clock face on the bridge')
 for(const y of [-16,-6,5])assert.equal(blocked(0,y,[...solid,...supports]),false,'the bridge leaves the ravine open')
 for(const x of [-1.28,0,1.28])for(const y of [1.83,2.15]){
  assert.equal(blocked(x,y),false,`walker clearance at (${x}, ${y})`)
 }
 for(const x of [-2.138,2.138])assert.ok(blocked(x,2),'upper bridge pier')
 assert.ok(blocked(0,3.934),'lantern arch over the crossing')
 // Check the built walkway from above, then look straight through both
 // open passages along each walking lane, from boots to hat.
 assert.equal(lowerFloor,towerOpenings[2][1]-towerSizes[2][1]/2)
 for(const z of [-.52,-1.22]){
  for(const y of [.46,1.3,2.15]){
   const path=new T.Raycaster(new T.Vector3(-1.6,y,z),new T.Vector3(1,0,0),0,3.2)
   assert.equal(path.intersectObjects(solid,false).length,0,'clear between the clock bridge piers')
  }
  for(const x of [-1.58,-.147,.147,1.58]){
   const down=new T.Raycaster(new T.Vector3(x,lowerFloor+1,z),new T.Vector3(0,-1,0),0,1.1)
   const deck=down.intersectObjects(solid,false)[0]
   assert.ok(deck&&Math.abs(deck.point.y-lowerFloor)<1e-5,'planks meet the common floor')
  }
  for(const y of [.05,.81,1.76]){
   const path=new T.Raycaster(new T.Vector3(-2.58,lowerFloor+y,z),new T.Vector3(1,0,0),0,5.16)
   assert.equal(path.intersectObjects(solid,false).length,0,'lower passage is clear')
  }
 }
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
