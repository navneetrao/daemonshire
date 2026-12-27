import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCutaway,towerCamera} from '../web/diorama.js'
import {initTower} from '../web/tower.js'

const rooms=[[32,12],[608,12],[32,398],[608,398]]
const names=['stars','dock','forge','lab']
const selector=()=>({value:'tower'})
const noop=()=>{}
const grad=()=>({addColorStop:noop})

test('the four projected floors meet their walls and separate all five workstations',()=>{
 for(const yaw of [-.46,0,.46])for(const pitch of [.36,.6]){
  const camera=towerCamera(yaw,pitch)
  const scene=createCutaway({},rooms,[],selector())
  scene.rotate([yaw,pitch],0,0)
  scene.layout(1200,780,0)
  for(const [inside,[a,b]] of rooms.entries()){
   assert.deepEqual(camera.floor(a,b+215,b),camera.wall(a,b+215))
   assert.equal(scene.pick(...camera.wall(a+253,b+95)),inside)
   const workers=[0,112,-112,220,-220].map((offset,i)=>({
    inside,x:a+280+offset,y:b+[287,296,292,258,266][i],s:102
   }))
   const sorted=scene.actors(workers).sort((p,q)=>p.x-q.x)
   for(const [i,p] of sorted.entries()){
    assert.ok(p.s>=90&&p.s<115)
    if(i)assert.ok(p.x-sorted[i-1].x>68)
   }
  }
 }
})
test('the standalone ships the exact paintings, sprite sheets and camera code',()=>{
 const html=readFileSync('daemonshire.html','utf8')
 const menu=html.match(/<select id="cameraView"[^>]*>([\s\S]*?)<\/select>/)[1]
 assert.deepEqual([...menu.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(m=>m[1]),['3D Tower','2D Tower'])
 const images=[...html.matchAll(/'data:image\/png;base64,([^']+)'/g)]
 const files=[...names,'gnomes','trades','rook','props','rest','brewers','honors']
 assert.equal(images.length,files.length)
 for(const [i,file] of files.entries()){
  assert.ok(readFileSync('web/'+file+'.png').equals(Buffer.from(images[i][1],'base64')),file)
 }
 for(const file of ['interiors.js','diorama.js']){
  const bundled=readFileSync('web/'+file,'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')
  assert.ok(html.includes(bundled),file)
 }
})
test('rotation, focus, medals, worker and overflow clicks share the camera transform',t=>{
 const doc=globalThis.document
 t.after(()=>{globalThis.document=doc})
 globalThis.document={createElement:()=>({naturalWidth:1585,naturalHeight:992})}
 const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1340,clientHeight:1056,setPointerCapture:noop}
 const menu=selector(),scene=initTower(surface,ctx,menu)
 const mirror=createCutaway(ctx,rooms,[],selector())
 let agent,medal,group
 scene.controls(id=>agent=id,index=>medal=index,ids=>group=ids)
 const actors=rooms.map((_,station)=>({station,agent:station+1,kind:'Survey'}))
 function draw(){
  scene.drawStage({actors,hidden:[[],[],[{agent:57}],[]],playing:false,delta:.05,
    jump:true,cinema:true,rate:10,moments:{effects:[],earned:[8,9,10,11]}})
  const {scale,x,y}=mirror.layout(1340,900,0)
  return ([u,v])=>({clientX:670+(u-x)*scale,clientY:528+(v-y)*scale})
 }
 function click(e){
  surface.onpointerdown(e);surface.onpointerup(e);surface.onlostpointercapture()
 }
 draw()
 surface.onpointerdown({clientX:300,clientY:300})
 surface.onpointermove({clientX:123,clientY:255})
 surface.onpointerup({clientX:123,clientY:255})
 surface.onlostpointercapture()
 mirror.rotate(mirror.angles(),-177,-45)
 assert.equal(menu.value,'tower')
 const screen=draw()
 click(screen(mirror.badge(1)))
 assert.equal(medal,9)
 const [gx,gy]=mirror.wall(32+525,398+17)
 click(screen([gx-20,gy+16]))
 assert.deepEqual([...group],[57])
 click(screen(mirror.wall(32+278,398+97)))
 assert.equal(menu.value,'tower')
 mirror.open(2)
 const focused=draw()
 const [p]=mirror.actors([{inside:2,x:312,y:685,s:102}])
 click(focused([p.x,p.y-40]))
 assert.equal(agent,3)
 // At higher zoom the grabbed point should follow the pointer, including
 // when both the camera and the worker are off-center.
 agent=undefined
 const original=focused([p.x,p.y-40])
 let stopped=false
 surface.onwheel({...original,deltaY:-90,preventDefault(){stopped=true}})
 assert.equal(stopped,true)
 assert.ok(scene.zoom>1)
 draw()
 click(original)
 assert.equal(agent,3)
 agent=undefined
 scene.fit()
 scene.magnify(2)
 draw()
 const shifted={clientX:670+(original.clientX-670)*2+72,clientY:528+(original.clientY-528)*2-115}
 surface.onpointerdown({clientX:600,clientY:400})
 surface.onpointermove({clientX:672,clientY:285})
 surface.onpointerup({clientX:672,clientY:285})
 surface.onlostpointercapture()
 draw()
 click(shifted)
 assert.equal(agent,3)
 scene.magnify(10)
 assert.equal(scene.zoom,3)
 scene.overview()
 assert.equal(scene.zoom,1)
 assert.equal(menu.value,'tower')
 menu.value='classic';menu.onchange();draw()
 assert.equal(menu.value,'classic')
})

test('switching to 2D mid-walk carries the gnome and its route to the new upper room',t=>{
 const doc=globalThis.document
 t.after(()=>{globalThis.document=doc})
 globalThis.document={createElement:()=>({naturalWidth:1585,naturalHeight:992})}
 const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1180,clientHeight:922,setPointerCapture:noop}
 const menu=selector(),scene=initTower(surface,ctx,menu,null)
 const actors=[{agent:7,kind:'Survey'}]
 let inspected
 scene.controls(id=>inspected=id)
 const draw=(playing=true)=>scene.drawStage({actors,playing,delta:.05,cinema:true})
 const at=(x,y)=>{
   inspected=undefined
   // The classic canvas at this size has unit scale and an offset of (-10, 81).
   const point={clientX:x-10,clientY:y+81}
   surface.onpointerdown(point);surface.onpointerup(point);surface.onlostpointercapture()
   return inspected
 }
 draw()
 actors[0].kind='Response'
 draw()
 menu.value='classic';menu.onchange();draw(false)
 assert.equal(at(909,248),7,'leaving the right-hand Observatory')
 assert.equal(at(333,248),undefined)
 const crossing=Array.from({length:16},()=>{draw();return at(1060,204)})
 assert.ok(crossing.includes(7),'following the route to the arch on the right')
 for(let i=0;i<24;i++)draw()
 assert.equal(at(312,250),7,'settled at the left-hand Skyport')
})

test('focus uses wall time while paused and respects reduced motion',t=>{
 const media=globalThis.matchMedia
 t.after(()=>{if(media)globalThis.matchMedia=media;else delete globalThis.matchMedia})
 for(const reduced of [true,false]){
  globalThis.matchMedia=()=>({matches:reduced})
  const menu=selector(),scene=createCutaway({},rooms,[],menu)
  const layout=()=>scene.layout(1200,780,0,.1)
  const before=layout().scale
  scene.open(2)
  assert.equal(menu.value,'tower')
  assert.equal(scene.focusedRoom,2)
  const first=layout().scale
  layout()
  const middle=layout().scale
  for(let i=0;i<8;i++)layout()
  const final=layout().scale
  assert.ok(first>before)
  assert.equal(first===final,reduced)
  assert.ok(reduced||middle<final,'room focus continues beyond the first 300 ms')
  scene.open(-1)
  for(let i=0;i<10;i++)layout()
  assert.ok(Math.abs(layout().scale-before)<1e-8)
 }
})

test('each landmark passes across its wall and its animated effects follow it',()=>{
 const art=rooms.map(()=>({naturalWidth:560,naturalHeight:350}))
 // Capture the origin of each artwork plane when its source crop is drawn.
 // Only relative horizontal displacement matters for this camera sweep.
 const crops=[[60,13],[190,9],[218,0],[246,17]]
 for(const yaw of [-.36,0,.36]){
  const dx=[],layers={},stack=[]
  let tx=0
  const ctx=new Proxy({
   createLinearGradient:grad,createRadialGradient:grad,
   save(){stack.push(tx)},restore(){tx=stack.pop()},
   transform(a,b,c,d,x){tx+=x},
   drawImage(img,x,y){
    const n=art.indexOf(img)
    if(x===crops[n][0]&&y===crops[n][1])dx[n]=tx
   }
  },{get:(o,k)=>o[k]??noop})
  const scene=createCutaway(ctx,rooms,art,selector())
  scene.rotate([yaw,.425],0,0)
  scene.layout(1200,780,0)
  scene.structure((n,layer)=>{layers[layer]=tx})
  assert.equal(stack.length,0)
  for(const [i,[x,y]] of rooms.entries()){
   const offset=dx[i]-scene.wall(x,y)[0]
   assert.ok(yaw===0?Math.abs(offset)<1e-7:offset*Math.sign(yaw)<-20,names[i])
  }
  assert.equal(layers.clock,dx[2])
  assert.equal(layers.glass,dx[3])
 }
})
