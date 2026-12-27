import test from 'node:test'
import assert from 'node:assert/strict'
import {roomFor,initTower} from '../web/tower.js'
import {readFileSync} from 'node:fs'

test('trades follow the action and matched results stay with their owner',()=>{
 for(const [i,group] of [['Request','Survey'],['Response','Transmit','Deploy drone'],['Construct','Fault'],['Execute','Tool call']].entries()){
   for(const kind of group){
     assert.equal(roomFor({kind}),i)
     assert.equal(roomFor({kind:'Tool result',action:kind}),i)
   }
 }
})
test('full tower stays fixed on room clicks and drags while gnomes remain clickable',()=>{
 const nodes={},noop=()=>{},ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
 const surface={clientWidth:1220,clientHeight:922,setPointerCapture:noop}
 globalThis.document={getElementById:id=>nodes[id]??={},createElement:()=>({})}
 try{
   const scene=initTower(surface,ctx),inspected=[]
   scene.controls(id=>inspected.push(id))
   const e={agent:8,src:'Codex',kind:'Construct'}
   const draw=()=>scene.drawStage({cinema:true,actors:[e],packages:0,delta:.04,playing:true,focus:8})
   const click=(x,y,drag=0)=>{
     surface.onpointerdown({clientX:x,clientY:y})
     surface.onpointermove({clientX:x+drag,clientY:y})
     surface.onpointerup({clientX:x,clientY:y});surface.onlostpointercapture()
   }
   draw();click(304,716)
   assert.deepEqual(inspected,[8])
   click(304,716,50);assert.deepEqual(inspected,[8])
   draw();click(200,212)
   assert.equal(nodes.floor,undefined)
   assert.equal(surface.onwheel,undefined)
   assert.deepEqual(inspected,[8])
   e.kind='Execute'
   for(let i=0;i<40;i++)draw()
   click(916,715);assert.deepEqual(inspected,[8,8])
 }finally{delete globalThis.document}
})
test('standalone embeds the room paintings and both character sheets',()=>{
 const html=readFileSync('daemonshire.html','utf8')
 assert.equal(html.split('data:image/png;base64,').length-1,11)
 assert.doesNotMatch(html,/<script[^>]*src=/)
})

import {shortAction,assignLenses,lensColor} from '../web/tower.js'
test('captions are concise and honor privacy and tool outcomes',()=>{
 const e={kind:'Survey',label:'Read file',file:'cart.ts',excerpt:'Sensitive request'}
 assert.deepEqual(shortAction(e),['Reading','cart.ts'])
 assert.deepEqual(shortAction(e,true),['Reading file'])
 assert.deepEqual(shortAction({kind:'Tool result',label:'Run tests'}),['Tests finished'])
 assert.deepEqual(shortAction({kind:'Fault',label:'Run tests'}),['Tests failed'])
 assert.deepEqual(shortAction({kind:'Construct',label:'Edit file',file:'config.js'}),['Editing','config.js'])
})
test('goggles distinguish simultaneous agents and stay with them across rooms',()=>{
 const group=[0,16,32,48].map(agent=>({agent,kind:'Survey'}))
 assignLenses(group,true)
 const first=group.map(e=>lensColor(e.agent))
 assert.equal(new Set(first).size,4)
 assignLenses(group.map(e=>({...e,kind:'Construct'})).reverse())
 assert.deepEqual(group.map(e=>lensColor(e.agent)),first)
})
test('new arrivals walk in separately while occupied benches stay put',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),drawn=[],sizes=new Set()
 let tx
 const ctx=new Proxy({createRadialGradient:grad,createLinearGradient:grad,translate(x){tx=x},drawImage(img,...args){
   if(img.src==='rest.png'){drawn.push(tx);sizes.add(args[6]);sizes.add(args[7])}
   if(['gnomes.png','trades.png'].includes(img.src)){drawn.push(args[4]+args[6]/2);sizes.add(args[6]);sizes.add(args[7])}
 }},{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const w=initTower({clientWidth:1220,clientHeight:922},ctx)
   function draw(ids,jump=false){
     drawn.length=0
     w.drawStage({actors:ids.map(agent=>({agent,kind:'Survey',src:'Codex'})),delta:.05,playing:true,jump,packages:0})
     return drawn.slice()
   }
   const [bench]=draw([4],true)
   for(let i=0;i<4;i++)draw([1,2,4])
   const entry=draw([1,2,4])
   assert.equal(entry.length,2)
   assert.ok(entry.includes(bench))
   assert.equal(bench,888)
   assert.ok(entry.some(x=>x>1026&&x<=1060))
   for(let j=0;j<45;j++)draw([1,2,4])
   const settled=draw([4,2,1])
   assert.ok(settled.includes(bench))
   assert.equal(new Set(settled).size,3)
   for(let j=0;j<45;j++)draw([4,2,1,0])
   assert.equal(draw([4]).length,4)
   for(let j=0;j<40;j++)draw([4])
   assert.deepEqual(draw([4]),[bench])
   assert.deepEqual([...sizes],[102])
 }finally{delete globalThis.document}
})

test('each room has a door and agents can change destinations in transit',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop}),drawn=[]
 let position,at
 const stack=[]
 const ctx=new Proxy({createRadialGradient:grad,createLinearGradient:grad,
   save(){stack.push(at)},restore(){at=stack.pop()},
   translate(x,y){at=[x,y]},
   drawImage(img,...a){
     drawn.push([img.src,...a,at])
     if(img.src==='rest.png')position=at
   }},{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const w=initTower({clientWidth:1220,clientHeight:922},ctx)
   function frame(kind,options={}){
     drawn.length=0
     position=null
     w.drawStage({actors:[{agent:0,kind,src:'Codex'}],delta:.05,playing:true,packages:0,...options})
     assert.ok(!drawn.some(a=>a[0]==='door.png'))
     assert.ok(!drawn.some(([src,x,y])=>src==='props.png'&&x===1024&&y===512),'no train on the divider')
     return position
   }
   frame('Survey',{jump:true})
   const paintings=Object.fromEntries(drawn.filter(a=>a[3]===560&&a[4]===350).map(a=>[a[0],a.at(-1)]))
   assert.deepEqual(paintings,{
     'dock.png':[32,12],'stars.png':[608,12],'forge.png':[32,398],'lab.png':[608,398]
   })
   const across=Array.from({length:40},()=>frame('Response'))
   assert.ok(across.some(p=>p?.[0]===1060),'leave the Observatory through its painted arch')
   assert.ok(across.some(p=>p?.[0]===188),'arrive through the Skyport entrance')
   assert.ok(across.every(p=>!p||p[0]<=312||p[0]>=888))
   for(let i=0;i<9;i++)frame('Construct')
   const redirected=Array.from({length:40},()=>frame('Execute')).filter(Boolean)
   assert.ok(redirected.some(([x,y])=>x===782&&y>500))
   assert.ok(redirected.every(([x,y])=>y<320&&x<=312||y>500&&x>=782))
   const forge=Array.from({length:40},()=>frame('Construct'))
   assert.ok(forge.some(p=>p?.[0]===462&&p[1]>600))
   frame('Transmit',{moments:{earned:[-1,-1,-1,-1],effects:new Map([[0,'send']]),medals:[]}})
   for(let i=0;i<6;i++)frame('Transmit')
   const owls=()=>drawn.filter(a=>a[0]==='rook.png'&&a[1]<8*320).map(a=>a[7])
   assert.deepEqual(owls(),[48])
   for(let i=0;i<25;i++)frame('Transmit')
   const post=drawn.find(a=>a[0]==='rook.png'&&a[1]<8*320).at(-1)
   assert.ok(Math.abs(post[0]-188)<2&&Math.abs(post[1]-124)<14,'courier lands at the Skyport post')
   for(let i=0;i<10;i++)frame('Transmit')
   assert.deepEqual(owls(),[])
   frame('Survey',{jump:true})
   assert.deepEqual(owls(),[])
 }finally{delete globalThis.document}
})

test('both alchemists stir, lift a sample and stop brewing on pause, sleep or departure',()=>{
 const noop=()=>{},grad=()=>({addColorStop:noop})
 let poses,tips
 const ctx=new Proxy({createRadialGradient:grad,createLinearGradient:grad,
   drawImage(img,sx,sy,sw,sh,x,y,w,h){
     if(img.src==='brewers.png')poses.push([sx,w,h])
   },
   translate(x,y){if(x>0&&x<30&&y<-24&&y>-44)tips.push([x,y])}
 },{get:(o,k)=>o[k]??noop})
 globalThis.document={createElement:()=>({})}
 try{
   const w=initTower({clientWidth:1220,clientHeight:922},ctx)
   function frame(playing=true,kind='Execute',waiting=false){
     poses=[];tips=[]
     const actors=['Codex','Claude Code'].map((src,agent)=>({agent,src,kind,waiting}))
     w.drawStage({actors,playing,delta:.05,packages:0})
     return tips
   }
   const first=frame()
   assert.deepEqual(poses.filter(([,w])=>w===102),[[100,102,102],[720,102,102]])
   const arms=()=>poses.filter(([sx])=>sx===410)
   assert.deepEqual(arms(),[[410,34,18],[410,34,18]])
   assert.equal(first.length,2)
   assert.deepEqual(frame(false),first)
   const cycle=Array.from({length:120},()=>{
     const [tip]=frame()
     assert.deepEqual(arms(),[[410,34,18],[410,34,18]])
     return tip
   })
   assert.ok(cycle.some(([x])=>x<11))
   assert.ok(cycle.some(([x])=>x>24))
   assert.ok(cycle.some(([,y])=>y<-38))
   assert.deepEqual(frame(true,'Execute',true),[])
   assert.deepEqual(frame(true,'Survey'),[])
 }finally{delete globalThis.document}
})
