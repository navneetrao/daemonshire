import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeHandler} from '../server.js'
import * as T from '../web/three.module.min.js'
import {forgeKit,batchForge} from '../web/forge-kit.js'
import {buildStations} from '../web/forge-stations.js'
import {createRoomWorker} from '../web/forge-workers.js'

const engine='three.module.min.js'
const modules=[engine,'rooms.js','tower-shell.js','tower-foundation.js','tower-camera.js','tower-routes.js','tower-birds.js','tower-effects.js','observatory-dome.js','observatory.js','skyport.js','alchemy.js','forge.js','forge-kit.js','forge-hall.js','forge-hearth.js','forge-stations.js','gnome-faces.js','gnome-head.js','forge-workers.js']
const textures=['room-night.jpg','room-wood.jpg','forge-floor.jpg','forge-stone.jpg','forge-metal.jpg','gnome-faces.jpg','gnome-fabric.jpg']
const asset=name=>readFileSync(new URL('../web/'+name,import.meta.url))

test('the local tower serves all room modules and textures with browser-compatible MIME types',async()=>{
 const handler=makeHandler(4173)
 for(const name of [...modules,...textures,'room-sunset.jpg','forge-vista.jpg']){
  let status,type,body
  await handler({method:'GET',url:'/'+name,headers:{host:'127.0.0.1:4173'}},{
   setHeader(){},
   writeHead(code,headers){status=code;type=headers['Content-Type']},
   end(data){body=data}
  })
  assert.equal(status,200,name)
  assert.equal(type,name.endsWith('.js')?'text/javascript':'image/jpeg',name)
  assert.ok(asset(name).equals(body),name)
 }
})

test('the standalone lazy room module loads with the local Three.js engine and all textures',async()=>{
 // Search the HTML as bytes to avoid expanding every embedded painting to UTF-16.
 const page=readFileSync(new URL('../daemonshire.html',import.meta.url))
 const prefix="import('data:text/javascript;base64,"
 const start=page.indexOf(prefix)
 assert.notEqual(start,-1,'expected a lazy module import')
 const end=page.indexOf("')",start+prefix.length)
 assert.ok(end>start)
 const rooms=Buffer.from(page.toString('ascii',start+prefix.length,end),'base64')
 assert.ok(rooms.includes('export function createRoomRenderer'))
 const faces=rooms.indexOf('function createGnomeFace(')
 assert.ok(faces>=0&&faces<rooms.indexOf('function sculptGnome('),'gnome-faces.js precedes gnome-head.js')
 assert.ok(rooms.includes('data:text/javascript;base64,'+asset(engine).toString('base64')),engine)
 const bundle=await import(page.toString('ascii',start+"import('".length,end))
 assert.equal(typeof bundle.createRoomRenderer,'function')
 for(const name of textures)assert.ok(rooms.includes('data:image/jpeg;base64,'+asset(name).toString('base64')),name)
})

test('the smith and quencher reach the batched workstations and stop producing effects when idle',()=>{
 const scene=new T.Scene()
 const maps=Object.fromEntries(['stone','floor','metal','vista'].map(name=>[name,new T.Texture()]))
 const kit=forgeKit(T,scene,maps)
 kit.quenchBay=kit.group(scene)
 kit.quenchBay.rotation.y=-.38
 const update=buildStations(kit)
 batchForge(T,scene)
 scene.updateMatrixWorld(true)
 const surfaces=[]
 scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)surfaces.push(o)})
 function surfaceAt(x,z){
  const ray=new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0))
  const [hit]=ray.intersectObjects(surfaces,false)
  assert.ok(hit,'missing workstation surface')
  return hit.point
 }
 function hotMetal(worker,t,state){
  worker.update(t,state)
  worker.root.updateMatrixWorld(true)
  const bounds=new T.Box3()
  worker.root.traverseVisible(o=>{
   if(o.isMesh&&o.material.emissive?.getHex())bounds.expandByObject(o,true)
  })
  return bounds
 }
 const smith=createRoomWorker(T,0),quencher=createRoomWorker(T,2)
 smith.root.position.set(.15,0,.12)
 quencher.root.position.set(4.05,0,2.65)
 kit.quenchBay.add(quencher.root)
 const target=kit.quenchBay.localToWorld(new T.Vector3(5.25,0,2.65))
 const anvil=surfaceAt(-.36,.89),water=surfaceAt(target.x,target.z)
 const billet=hotMetal(smith,.6)
 assert.ok(billet.clone().expandByScalar(.005).containsPoint(anvil),'billet rests on the anvil at impact')
 assert.ok(hotMetal(quencher,.6).min.y>water.y,'tooth raised above the water')
 const submerged=hotMetal(quencher,2.35)
 assert.ok(submerged.max.y<water.y,'tooth submerged')
 assert.ok(submerged.containsPoint(target.setY(submerged.getCenter(new T.Vector3()).y)),'tooth reaches the trough')
 assert.ok(hotMetal(smith,.6,{moving:true}).isEmpty(),'walking smith puts away the hot billet')

 function effects(active){
  update(2.68,active)
  let sparks=false,mist=false
  scene.traverseVisible(o=>{
   if(o.isInstancedMesh&&o.material.blending===T.AdditiveBlending&&o.count>0)sparks=true
  })
  kit.quenchBay.traverseVisible(o=>{
   if(o.isSprite&&o.material.opacity>0)mist=true
  })
  return {sparks,mist}
 }
 assert.deepEqual(effects([true,false,true]),{sparks:true,mist:true})
 assert.deepEqual(effects([]),{sparks:false,mist:false})
})
