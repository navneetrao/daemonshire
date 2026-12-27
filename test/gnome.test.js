import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../web/three.module.min.js'
import {createRoomWorker} from '../web/forge-workers.js'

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
