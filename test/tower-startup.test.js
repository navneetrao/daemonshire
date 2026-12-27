import test from 'node:test'
import assert from 'node:assert/strict'
import {initTower} from '../web/tower.js'

const flush=()=>new Promise(resolve=>setImmediate(resolve))
const noop=()=>{}
function stage(t,loadRenderer,initial='tower'){
 const old=globalThis.document
 globalThis.document={createElement:()=>({naturalWidth:1585,naturalHeight:992})}
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
 const images=[],fills=[]
 const gradient=()=>({addColorStop:noop})
 const ctx=new Proxy({
  createLinearGradient:gradient,createRadialGradient:gradient,
  drawImage(image){images.push(image.src??image)},
  fillRect(...args){fills.push(args)}
 },{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1240,clientHeight:800}
 const selector={value:initial}
 const tower=initTower(surface,ctx,selector,loadRenderer)
 function draw(){
  images.length=fills.length=0
  tower.drawStage({actors:[],playing:false,delta:.016,cinema:true})
  return images.slice()
 }
 function select(value){selector.value=value;selector.onchange()}
 return {tower,draw,select,images,fills}
}

const renderedRoom=()=>({
 canvas:{},interiors:[],traffic:rooms=>({rooms,crossings:[]}),draw:()=>[]
})

test('startup draws only the loading mark until the first WebGL frame',async t=>{
 let finish
 const waiting=new Promise(resolve=>{finish=resolve}),calls=[]
 const {tower,draw,images,fills,select}=stage(t,async()=>({
  load(index){calls.push(index);return waiting}
 }))
 tower.drawLoading({left:256,top:53,bottom:78})
 assert.ok(fills.length>0)
 assert.deepEqual(images,[])
 assert.deepEqual(draw(),[])
 await flush()
 assert.deepEqual(draw(),[])
 select('classic')
 assert.ok(draw().includes('stars.png'),'2D remains available while 3D loads')
 select('tower')
 assert.deepEqual(draw(),[])
 const room=renderedRoom()
 finish(room);await flush()
 assert.deepEqual(draw(),[room.canvas])
 assert.deepEqual(calls,[-1])
})

test('a direct room link reveals its WebGL frame while the overview is still loading',async t=>{
 const room=renderedRoom(),calls=[]
 const {tower,draw}=stage(t,async()=>({
  load(index){calls.push(index);return index===2?room:new Promise(noop)}
 }))
 tower.enterRoom(2)
 assert.deepEqual(draw(),[])
 await flush()
 assert.deepEqual(calls,[2,-1])
 assert.deepEqual(draw(),[room.canvas])
})

test('a failed renderer falls back to the painting and does not retry every frame',async t=>{
 t.mock.method(console,'warn',noop)
 let attempts=0
 const {draw}=stage(t,async()=>{attempts++;throw new Error('no WebGL context')})
 assert.deepEqual(draw(),[])
 await flush()
 assert.ok(draw().includes('stars.png'))
 assert.ok(draw().includes('stars.png'))
 assert.equal(attempts,1)
})

test('a failed first draw leaves the painted fallback usable',async t=>{
 t.mock.method(console,'warn',noop)
 let attempts=0
 const room=renderedRoom()
 room.draw=()=>{attempts++;throw new Error('render failed')}
 const {draw}=stage(t,async()=>({load:()=>room}))
 assert.deepEqual(draw(),[])
 await flush()
 assert.ok(draw().includes('stars.png'))
 assert.ok(draw().includes('stars.png'))
 assert.equal(attempts,1)
})

test('unavailable WebGL can paint immediately',t=>{
 assert.ok(stage(t,null).draw().includes('stars.png'))
})

test('an explicit 2D selection never starts WebGL',t=>{
 let started=false
 const classic=stage(t,async()=>{started=true},'classic')
 assert.ok(classic.draw().includes('stars.png'))
 assert.equal(started,false)
})
