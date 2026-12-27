import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {createRoomWorker,walkingCycle} from '../web/forge-workers.js'
import {stationPath} from '../web/tower-routes.js'

function pose(worker,t,state){
 worker.update(t,state)
 worker.root.updateMatrixWorld(true)
 const visible=[]
 worker.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'finite joint transform'))
 worker.root.traverseVisible(o=>{if(o.isMesh)visible.push(o)})
 return visible
}

function checkGeometry({attributes,index}){
 const {position,normal}=attributes
 assert.ok(position.count>0)
 for(const [name,attr] of Object.entries(attributes)){
  assert.equal(attr.count,position.count,name+' per vertex')
  assert.ok(attr.array.every(Number.isFinite),'finite '+name)
 }
 const n=new T.Vector3()
 for(let i=0;i<normal.count;i++){
  const length=n.fromBufferAttribute(normal,i).length()
  assert.ok(Math.abs(length-1)<.001,'unit surface normal')
 }
 assert.equal((index?.count??position.count)%3,0,'complete triangles')
 if(index)assert.ok(index.array.every(i=>Number.isInteger(i)&&i>=0&&i<position.count),'valid vertex indices')
}

test('all five gnomes have valid geometry and fit the walkway without their bench tools',()=>{
 for(let slot=0;slot<5;slot++){
  const worker=createRoomWorker(T,slot)
  const working=pose(worker,.36,{})
  for(const mesh of working)checkGeometry(mesh.geometry)
  for(const stridePhase of [0,Math.PI/2,-Math.PI/2]){
   const walking=pose(worker,.7,{moving:true,stridePhase})
   assert.ok(walking.length>0&&walking.length<35,'batched walking rig')
   const bounds=new T.Box3()
   for(const mesh of walking)bounds.expandByObject(mesh,true)
   assert.ok(Math.abs(bounds.min.y)<.08,'a boot stays at floor level')
   assert.ok(bounds.max.y>1.5&&bounds.max.y<2.55,'head and cap fit the passage')
   for(const axis of ['x','z'])assert.ok(bounds.min[axis]>-1&&bounds.max[axis]<1,'compact stride')
  }
 }
})

test('a planted boot stays in world space on a bend, an incline and a scaled bridge',()=>{
 const worker=createRoomWorker(T,0,{pose(){}})
 const {root}=worker
 const bend=stationPath([[0,0,0],[0,0,2.35],[2.4,0,2.35]])
 const climb=stationPath([[0,0,0],[0,1.8,4.2]])
 for(const path of [bend,climb,null])for(const outbound of [false,true]){
  const sign=outbound?-1:1
  const boot=root.getObjectByName(outbound?'Right boot':'Left boot')
  const scale=path?1:.81
  root.scale.setScalar(scale)
  let planted
  for(const p of [.11,.17,.24,.30,.36,.42]){
   // Use opposite lead feet on the way back through the same corner.
   const progress=outbound?4.5-2*p:2.5+2*p
   const distance=progress*(path?path.length/Math.round(2*path.length/walkingCycle):walkingCycle/2)
   const gait=path?.gait(distance,outbound,0)
   root.position.set(...(gait?.position??[distance*scale,0,0]))
   root.rotation.y=gait?.yaw??sign*Math.PI/2
   worker.update(p,{moving:true,...gait,stridePhase:gait?.stridePhase??sign*progress*Math.PI})
   const sole=boot.localToWorld(new T.Vector3(0,0,.15))
   planted??=sole
   assert.ok(sole.distanceTo(planted)<1e-6,'no slip or pivot while the sole is flat')
  }
 }
})

test('boots land on each stair even while the body moves between levels',()=>{
 const worker=createRoomWorker(T,0)
 const stairs=Array.from({length:12},(_,i)=>[0,i*.164,i*.335])
 const path=stationPath(stairs),run=path.length/(stairs.length-1)
 for(const outbound of [false,true])for(let i=2;i<10;i++){
  const boot=worker.root.getObjectByName(i%2?'Left boot':'Right boot')
  for(const offset of [-.21,0,.21]){
   const gait=path.gait((i+offset)*run,outbound,outbound?Math.PI:0)
   worker.root.position.set(...gait.position)
   worker.root.rotation.y=gait.yaw
   worker.update(i,{moving:true,...gait})
   const foot=boot.getWorldPosition(new T.Vector3())
   assert.ok(Math.abs(foot.y-stairs[i][1])<1e-6,'fixed on the tread')
   assert.ok(Math.abs(foot.z-stairs[i][2])<1e-6,'one step per riser')
  }
 }
})

test('a reversal on the last bend keeps the swinging boot on the same turn',()=>{
 const worker=createRoomWorker(T,0)
 const path=stationPath([[0,0,0],[0,0,2],[.4,0,2.25]])
 const boot=worker.root.getObjectByName('Right boot')
 let previous
 for(let i=0;i<=50;i++){
  const gait=path.gait(path.length-.75,false,.8,Math.PI*(1-i/50))
  worker.root.position.set(...gait.position)
  worker.root.rotation.y=gait.yaw
  worker.update(i/120,{moving:true,...gait})
  const rotation=boot.getWorldQuaternion(new T.Quaternion())
  if(previous)assert.ok(previous.angleTo(rotation)<.22,'no half-turn as the relative heading crosses pi')
  previous=rotation
 }
})

test('walking rolls from heel to toe with continuous knee motion and floor contact',()=>{
 const worker=createRoomWorker(T,0)
 const {root}=worker
 const boots=['Left boot','Right boot'].map(name=>root.getObjectByName(name))
 const knee=root.getObjectByName('Left thigh').position
 const last=knee.clone()
 let highest=0,lowest=1
 for(let i=0;i<=240;i++){
  worker.update(i/360,{moving:true,stridePhase:2*Math.PI*i/240})
  if(i)assert.ok(knee.distanceTo(last)<.02,'no knee jump, including at toe-off and heel strike')
  last.copy(knee)
  const soles=boots.map(boot=>Math.min(...[-.16,.281].map(z=>boot.localToWorld(new T.Vector3(0,0,z)).y)))
  assert.ok(Math.abs(Math.min(...soles))<1e-6,'at least one contact and no floor penetration')
  highest=Math.max(highest,soles[0])
  lowest=Math.min(lowest,knee.y)
 }
 assert.ok(highest>.09,'swinging boot clears the ground')
 assert.ok(lowest<.46,'knee extends on push-off')
})

test('the last step blends into the bench pose with the same knees and hands',()=>{
 for(const slot of [0,1,2,3,4]){
  const worker=createRoomWorker(T,slot)
  const joints=['Left thigh','Right thigh','Left hand','Right hand','Gnome portrait']
  function transforms(state){
   pose(worker,.28,state)
   return joints.flatMap(name=>worker.root.getObjectByName(name).matrixWorld.toArray())
  }
  const settled=transforms({moving:true,stridePhase:3.4,strideWeight:0,benchBlend:1})
  const working=transforms({})
  assert.ok(working.every((n,i)=>Math.abs(n-settled[i])<1e-6),'no snap at station '+slot)
 }
})

test('a grip opposite the swinging hand keeps the same wrist rotation arc',()=>{
 let rig
 const worker=createRoomWorker(T,2,{equip:(_,r)=>{rig=r}})
 // A pair of quenching tongs can point almost exactly opposite the
 // resting palm. Vary the lead foot while keeping the same grip.
 for(const t of [.36,1.35,11.76]){
  const previous=new T.Quaternion()
  for(let i=0;i<=120;i++){
   worker.update(t,{moving:true,benchBlend:.46,strideWeight:.7,stridePhase:2*Math.PI*i/120})
   if(i)assert.ok(previous.angleTo(rig.right.quaternion)<.09,'no flip at the half-turn')
   previous.copy(rig.right.quaternion)
  }
 }
})

test('all three portraits fit the shoulders and the projected standing height',()=>{
 let rig
 const worker=createRoomWorker(T,0,{
  equip(_,bones){rig=bones},
  pose(_,t,{root,torso,head}){
   root.rotation.y=0
   torso.rotation.set(0,0,0)
   head.rotation.set(0,0,0)
  }
 })
 for(const identity of [0,1,2]){
  const visible=pose(worker,.2,{identity})
  const body=new T.Box3(),chest=new T.Box3()
  for(const m of visible)body.expandByObject(m,true)
  // Measure just the dressed torso, without the arms or the head joint.
  for(const m of rig.torso.children)if(m.isMesh)chest.expandByObject(m,true)
  const portrait=new T.Box3().setFromObject(rig.head.getObjectByName('Gnome portrait'),true)
  const ratio=(portrait.max.x-portrait.min.x)/(chest.max.x-chest.min.x)
  assert.ok(ratio>.5&&ratio<.69,'ear-to-ear span relative to the shoulders')
  assert.ok(Math.abs(worker.height-body.max.y)<.06,'selection extends to the cap')
 }
})

test('the smith swings, stows the equipment while walking and resumes the same grip',()=>{
 let rig
 const worker=createRoomWorker(T,0,{equip:(_,r)=>{rig=r}})
 const working=pose(worker,.36,{})
 const equipment=[]
 rig.tool.traverse(o=>{if(o.isMesh)equipment.push(o)})
 assert.ok(equipment.length&&equipment.every(o=>working.includes(o)),'separate workpiece and tongs')
 const lifted=rig.right.position.clone()
 pose(worker,.6,{})
 assert.ok(lifted.y-rig.right.position.y>.2,'hammer hand descends on impact')
 const walking=pose(worker,.6,{moving:true,stridePhase:Math.PI/2})
 assert.ok(walking.length>0&&equipment.every(o=>!walking.includes(o)),'equipment can hide independently of the body')
 assert.equal(rig.tool.visible,false)
 const swing=rig.left.position.z-rig.right.position.z
 pose(worker,.6,{moving:true,stridePhase:-Math.PI/2})
 assert.ok(swing*(rig.left.position.z-rig.right.position.z)<0,'arms exchange the lead on opposite strides')
 pose(worker,1.2,{waiting:true})
 assert.equal(pose(worker,.36,{}).length,working.length)
 assert.ok(rig.right.position.distanceTo(lifted)<1e-6)
 assert.equal(rig.tool.visible,true)
})

test('a pooled bridge rig and a different bench preserve the same worker’s dyes across swaps',()=>{
 // Wear varies between slots. Compare the chromaticity of the vertices that
 // actually change identity, independent of brightness and triangle order.
 function dyes(worker,moving){
  const colors=[]
  worker.root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.color)colors.push(o.geometry.attributes.color)})
  pose(worker,0,{identity:7,moving})
  const original=colors.map(a=>a.array.slice()),versions=colors.map(a=>a.version)
  pose(worker,.25,{identity:8,moving})
  const palette=new Set()
  for(const [i,attr] of colors.entries()){
   const a=original[i],b=attr.array
   for(let k=0;k<a.length;k+=3){
    if(Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])<1e-5)continue
    assert.ok(attr.version>versions[i],'changed colors scheduled for upload')
    const sum=a[k]+a[k+1]+a[k+2]
    palette.add([a[k],a[k+1],a[k+2]].map(c=>(c/sum).toFixed(3)).join(','))
   }
  }
  assert.ok(palette.size>1,'the new worker has distinct dyes')
  for(const state of [{waiting:true},{moving:true},{}]){
   pose(worker,.5,{identity:7,...state})
   for(const [i,attr] of colors.entries())
    assert.ok(attr.array.every((c,j)=>Math.abs(c-original[i][j])<1e-6),'restored identity after reassignment')
  }
  return palette
 }
 const bridge=dyes(createRoomWorker(T,0,{pose(){}}),true)
 const bench=dyes(createRoomWorker(T,4),false)
 assert.deepEqual(bridge,bench)
})

test('the same seat can change provider and journal tint independently on replay',()=>{
 let rig
 const worker=createRoomWorker(T,0,{equip:(_,r)=>{rig=r}})
 const colors=[]
 rig.head.traverse(o=>{if(o.isMesh)colors.push(o.geometry.attributes.color)})
 function snapshot(provider,lensHue){
  pose(worker,.5,{identity:2,provider,lensHue})
  return colors.map(a=>a.array.slice())
 }
 const original=snapshot('Codex','#ff487e')
 const blue=snapshot('Codex','#03dfef')
 const copper=snapshot('Claude Code','#03dfef')
 const changed=(a,b)=>a.reduce((count,values,i)=>count+Number(values.some((v,k)=>v!==b[i][k])),0)
 assert.equal(changed(original,blue),1,'only the glass batch changes with the journal tint')
 assert.ok(changed(blue,copper)>1,'the cap, hair and complexion change with the provider')
 assert.equal(changed(original,snapshot('Codex','#ff487e')),0,'returning to the session restores its appearance')
})

test('all three head sculpts follow their session between work, travel and pooled stations',()=>{
 const faces=new T.Texture(),fabric=new T.Texture()
 const bench=createRoomWorker(T,4,{faces,fabric})
 const bridge=createRoomWorker(T,0,{faces,fabric,pose(){}})
 function costume(worker,id,moving){
   const parts=pose(worker,.35,{moving,identity:id})
   const head=worker.root.getObjectByName('Gnome portrait')
   assert.ok(parts.includes(head))
   assert.equal(head.material.map,faces)
   assert.ok(parts.some(m=>m.material.map===fabric))
   assert.ok(parts.length<35)
   const uv=head.geometry.attributes.uv
   for(let i=0;i<uv.count;i++){
     assert.equal(Math.floor(uv.getX(i)*3),id%3,'the face stays inside its atlas panel')
     assert.ok(uv.getY(i)>0&&uv.getY(i)<1)
   }
   return head.geometry
 }
 const sculpts=[0,1,2].map(id=>costume(bench,id,false))
 assert.equal(new Set(sculpts).size,3)
 for(const id of [2,0,1,8,6,4]){
   assert.equal(costume(bridge,id,true),sculpts[id%3])
   assert.equal(costume(bench,id,false),sculpts[id%3])
 }
})

test('blinks and beard movement are local to each worker sharing the head geometry',()=>{
 const a=createRoomWorker(T,0),b=createRoomWorker(T,0)
 const first=a.root.getObjectByName('Gnome portrait'),second=b.root.getObjectByName('Gnome portrait')
 assert.equal(first.geometry,second.geometry)
 const [hair,lids]=first.geometry.morphAttributes.position
 for(const attr of [hair,lids]){
   assert.equal(attr.count,first.geometry.attributes.position.count)
   assert.ok(attr.array.every(Number.isFinite))
   assert.ok(attr.array.some(n=>Math.abs(n)>.01))
 }
 pose(a,1.18,{identity:0})
 assert.equal(first.morphTargetInfluences[1],1)
 assert.equal(second.morphTargetInfluences[1],0)
 pose(a,1.5,{identity:0})
 assert.equal(first.morphTargetInfluences[1],0)
 assert.notEqual(first.morphTargetInfluences[0],second.morphTargetInfluences[0])
})

test('the three pairs of hands relax on the move and keep their own grip across swaps',()=>{
 const smith=createRoomWorker(T,0),walker=createRoomWorker(T,0,{pose(){}})
 const designs=new Set()
 function lowestVertex(mesh){
  let y=Infinity
  const p=new T.Vector3()
  for(let i=0;i<mesh.geometry.attributes.position.count;i++)
   y=Math.min(y,mesh.getVertexPosition(i,p).y)
  return y
 }
 for(const identity of [0,1,2,0]){
  pose(smith,.36,{identity})
  pose(walker,.36,{identity,moving:true})
  for(const name of ['Left hand','Right hand']){
   const closed=smith.root.getObjectByName(name),open=walker.root.getObjectByName(name)
   assert.equal(closed.geometry,open.geometry)
   assert.ok(lowestVertex(open)<lowestVertex(closed)-.06,'fingertips extend on release')
   const g=closed.geometry
   designs.add(g)
   for(const key of ['position','normal']){
    for(const attr of g.morphAttributes[key]){
     assert.equal(attr.count,g.attributes.position.count)
     assert.ok(attr.array.every(Number.isFinite))
    }
   }
   if(identity===1)assert.equal(g.groups.reduce((n,a)=>n+a.count,0),g.index.count,'both fingerless glove materials cover the mesh')
  }
 }
 assert.equal(designs.size,6,'a mirrored pair per character')
})

test('the hammer stays seated in the smith’s palm throughout wind-up, strike and recovery',()=>{
 let rig
 const smith=createRoomWorker(T,0,{equip:(_,bones)=>{rig=bones}})
 const hammer=smith.root.getObjectByName('Smith hammer')
 const reference=hammer.quaternion.clone().invert().multiply(rig.right.quaternion)
 for(let i=0;i<=60;i++){
  smith.update(i/60)
  assert.ok(rig.right.position.distanceTo(hammer.position)<1e-6)
  const relative=hammer.quaternion.clone().invert().multiply(rig.right.quaternion)
  assert.ok(relative.angleTo(reference)<1e-6,'no rolling around the haft')
 }
})

test('the bellows operator releases the beam and the file grip resets after a stride',()=>{
 for(const slot of [1,3]){
  let rig
  const worker=createRoomWorker(T,slot,{equip:(_,bones)=>{rig=bones}})
  worker.update(.43)
  const pose=rig.right.quaternion.clone()
  const fingers=rig.right.getObjectByName('Right hand')
  const hold=fingers.morphTargetInfluences.slice()
  if(slot===1){
   const {x,y,z}=rig.right.position
   assert.ok(Math.abs(Math.hypot(y-.89,z-1.31)-.64)<1e-6,'hand follows the hinge arc')
   assert.ok(Math.abs(x)>.33,'knuckles outside the board')
   worker.update(.43,{waiting:true})
   assert.notDeepEqual(fingers.morphTargetInfluences,hold)
  }
  worker.update(.59,{moving:true,stridePhase:1.2})
  worker.update(.43)
  assert.ok(rig.right.quaternion.angleTo(pose)<1e-6)
  assert.deepEqual(fingers.morphTargetInfluences,hold)
 }
})
