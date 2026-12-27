import {createCutaway,roomTransitionSeconds} from './diorama.js'
// Each station has a door in its own room. Scene units stay independent of pixel density.
export const roomNames=['Observatory','Skyport','Forge','Alchemy Lab']
export function roomFor(e){
 if(e.station!=null)return e.station
 const job=e.kind==='Tool result'?e.action:e.kind
 if(['Construct','Fault','Aborted'].includes(job))return 2
 if(['Execute','Tool call','Tool result'].includes(job)||!job)return 3
 if(['Response','Return','Transmit','Deploy drone'].includes(job))return 1
 return 0
}
const benches=[0,112,-112,220,-220]
export function planTower(actors,requested='',pin=null){
 const working=e=>!e.waiting&&!e.offDuty
 const counts={'Codex':0,'Claude Code':0}
 for(const e of actors)if(working(e)&&Object.hasOwn(counts,e.src))counts[e.src]++
 const split=counts.Codex>0&&counts['Claude Code']>0&&counts.Codex+counts['Claude Code']>=10
 const provider=split&&Object.hasOwn(counts,requested)?requested:''
 const rooms=roomNames.map(()=>[]),hidden=roomNames.map(()=>[]),visible=[]
 for(const e of actors)if(!provider||provider===e.src)rooms[roomFor(e)].push(e)
 for(const [n,group] of rooms.entries()){
   const crowded=group.filter(working).length>benches.length
   // Stable seats for primary sessions. A pinned journal event can reveal one hidden worker.
   const rank=e=>e.agent===pin?-1:e.offDuty?4:e.waiting?3:e.child?1:0
   if(group.length>benches.length)group.sort((a,b)=>rank(a)-rank(b)||a.agent-b.agent)
   let seated=0
   for(const e of group){
     if(seated>=benches.length||crowded&&e.child&&e.agent!==pin){
       if(!e.offDuty)hidden[n].push(e)
     }else{visible.push(e);seated++}
   }
 }
 return {counts,split,provider,visible,hidden}
}
// Lens centers in each 256-unit pose, measured against the brass frames.
const goggles=[
 [[145,43,10,9],[181,44,8,8]],[[120,43,10,10],[158,43,8,9]],
 [[117,40,10,8],[151,33,9,7]],[[65,86,7,9],[94,74,9,9]],
 [[143,68,9,9],[164,59,7,8]],
 [[130,40,8,8],[162,48,10,9]],[[94,41,8,9],[134,47,10,9]],
 [[111,32,9,7],[149,41,10,8]],[[64,86,7,10],[92,76,9,9]],
 [[141,68,9,9],[165,59,7,8]]
]
const lensPalette=['#03dfef','#ff487e','#a779ff','#a9ea31','#ffa91a','#529cff','#ff64de','#40ffab','#ff6545','#e0ecff','#499dad','#f0dc23','#7c83ff','#078eff','#f4a2ae','#2fc375']
const assignedLenses=new Map()
export function lensColor(agent){return assignedLenses.get(agent)??lensPalette[Math.abs(agent)%lensPalette.length]}
export function assignLenses(actors,reset=false){
 if(reset)assignedLenses.clear()
 // Keep established colors first. Resolve palette collisions when new sessions appear.
 const used=new Set()
 for(const e of actors)if(assignedLenses.has(e.agent))used.add(lensColor(e.agent))
 for(const e of actors){
   if(assignedLenses.has(e.agent))continue
   const preferred=lensColor(e.agent)
   const hue=used.has(preferred)?lensPalette.find(color=>!used.has(color))||preferred:preferred
   assignedLenses.set(e.agent,hue);used.add(hue)
 }
}
// Only structured labels and permitted filenames go on the public stage.
const actions={
 'Read file':['Reading','File read'],'Edit file':['Editing','Edit returned'],
 'Write file':['Writing','Write returned'],'Run tests':['Running tests','Tests finished'],
 'Search files':['Finding files','Files searched'],'Search the project':['Searching','Search done'],
 'Inspect Git changes':['Checking diff','Diff checked'],'Research online':['Researching','Search done'],
 'Build project':['Building','Build finished'],'Run Blender':['Rendering','Render finished'],
 'Check code quality':['Checking code','Check finished'],'Commit changes':['Committing','Git returned'],
 'Wait for a teammate':['Waiting','Wait finished'],'Continue terminal session':['In terminal','Terminal update']
}
export function shortAction(e,privateView=false){
 if(e.waiting)return e.agent<0?['Ready for work']:['Awaiting input']
 if(e.offDuty)return ['Finishing']
 const file=privateView?'':e.file||''
 const kind=e.kind==='Tool result'?e.action:e.kind
 const names={'File change':e.label,Request:'New request',Launch:'Starting',Return:'Turn ended',Aborted:'Cancelled',
   Construct:'Editing',Survey:'Reading',Execute:'Running task','Tool call':'Using tool',
   Response:e.label==='Progress update'?'Updating':'Replied',Transmit:'Messaging','Deploy drone':'Delegating'}
 let title=actions[e.label]?.[e.kind==='Tool result'?1:0]||names[kind]||'Tool returned'
 if(e.kind==='Tool result'&&!actions[e.label])title='Tool returned'
 if(e.kind==='Fault')title=e.label==='Run tests'?'Tests failed':e.label==='Build project'?'Build failed':e.code!=null?'Exit '+e.code:'Error'
 if(!file&&['Reading','Editing','Writing'].includes(title))title+=' file'
 return [title,file].filter(Boolean)
}
// Turn state belongs to one session. A silent console alone never means "waiting".
export function createShift(workingOnly=false){
 let source,through=-1
 const latest=new Map()
 return function roster(records,index,now,live=false){
   if(source!==records||index<through){
     source=records;through=-1;latest.clear()
   }
   for(let i=through+1;i<=index;i++){
     const e=records[i]
     if(!live&&i&&records[i-1].day!==e.day)latest.clear()
     const before=latest.get(e.agent)
     const finished=e.kind==='Return'||e.kind==='Aborted'||e.final
     const waiting=!!(e.needsInput||finished&&!e.child)
     const current=waiting||finished||e.kind==='Launch'&&before?.waiting
     const actor={...e,waiting,offDuty:!!(finished&&e.child),
       station:current&&before?roomFor(before):roomFor(e),
       requestAt:e.kind==='Request'||e.answered?e.t:before?.requestAt}
     // Launch can precede the developer message in the same poll.
     if(e.kind==='Launch'&&before?.waiting)actor.waiting=true
     latest.delete(e.agent)
     latest.set(e.agent,actor)
   }
   through=index
   const visible=[]
   for(const actor of latest.values()){
     const age=live?(now-actor.t)/1000:now-actor.at
     actor.age=age
     if(workingOnly){
       if(actor.waiting)continue
       if(actor.offDuty||(!actor.pending&&age>(actor.fileGroup?24:12))){
         latest.delete(actor.agent)
         continue
       }
     }
     if(actor.offDuty&&age>2.2)continue
     if(actor.fileGroup&&!live){
       if(age>24||records[index].t-actor.t>30000)continue
     }else if(!actor.waiting&&!actor.pending&&age>(live?90:12))continue
     if(!live&&actor.day!==records[index]?.day)continue
     visible.push(actor)
   }
   return workingOnly?visible:visible.reverse().sort((a,b)=>Number(a.waiting)-Number(b.waiting))
 }
}
// An honor always points to a particular record in the visible timeline.
export const honors=[
 ['First strike','An edit was requested.'],
 ['Double act','A session delegated work.'],
 ['Green light','A test command exited with code zero.'],
 ['Phoenix','A test command failed, then a later one exited with code zero in the same session.']
]
export function towerStory(records){
 const earned=honors.map(()=>-1),failed=new Set()
 const cues=new Map()
 function unlock(slot,i){if(earned[slot]<0)earned[slot]=i}
 records.forEach((e,i)=>{
   let cue
   if(e.kind==='Construct')unlock(0,i)
   if(e.kind==='Deploy drone'){unlock(1,i);cue='delegate'}
   if(e.kind==='Transmit')cue='send'
   if(e.kind==='Request'||e.answered)cue='deliver'
   if(e.kind==='Response'&&e.label!=='Progress update')cue='dispatch'
   if(e.label==='Run tests'){
     if(e.kind==='Fault'){failed.add(e.agent);cue='fizzle'}
     if(e.kind==='Tool result'&&e.code===0){
       unlock(2,i)
       if(failed.delete(e.agent)){unlock(3,i);cue='phoenix'}
       else cue='bloom'
     }
   }
   if(cue)cues.set(i,cue)
 })
 return {earned,cues}
}
// Rebuild medals when seeking. Only animate new arrivals, even when live polls
// replace the rolling window or several records share a timestamp.
export function towerFrame(story,records,index,from,sequence=null){
 const earned=story.earned.map(i=>i<=index?i:-1)
 const effects=new Map()
 const fresh=i=>sequence==null?i>from:records[i].seq>sequence
 const priority={phoenix:5,fizzle:4,bloom:4,deliver:3,delegate:2,send:2,dispatch:1}
 for(let i=index;i>=0&&i>from;i--){
   const cue=story.cues.get(i),e=records[i]
   if(!cue||!fresh(i))continue
   const previous=effects.get(e.agent)
   if(previous&&priority[cue]<=priority[previous])continue
   if(!previous&&effects.size>=4)continue
   effects.set(e.agent,cue)
 }
 const medals=earned.map((i,n)=>i>=0&&fresh(i)?n:-1).filter(n=>n>=0)
 return {earned,effects,medals}
}
// A tour has its own playback clock. The journal, scrubber and poses always use
// the original replay clock, including the order of events sharing a timestamp.
export function replayTour(records,duration){
 const roster=createShift(true),seen=new Set(),holds=new Set()
 const weights=new Float64Array(records.length),starts=new Float64Array(records.length)
 let peak=null,total=0,pending=null,peakHelpers=0
 function commit(){
   if(!pending)return
   holds.add(pending.index)
   for(const id of pending.ids)seen.add(id)
   pending=null
 }
 for(let i=0;i<records.length;i++){
   const e=records[i],workers=roster(records,i,e.at)
   const seated=workers.length<=benches.length?workers:planTower(workers).visible
   const active=seated.filter(a=>a.src!=='Work Mode'||a.marker)
   const count=active.length,helpers=active.filter(a=>a.child).length
   if(count>=2&&active.some(a=>a.agent===e.agent)&&
      (!peak||count>peak.count||count===peak.count&&helpers>peakHelpers)){
     peak={index:i,count}
     peakHelpers=helpers
   }
   // Batch nearby arrivals only when every newcomer is still on screen.
   if(pending&&(e.at-pending.at>4||pending.ids.some(id=>!active.some(a=>a.agent===id))))commit()
   const ids=active.filter(a=>!seen.has(a.agent)).map(a=>a.agent)
   if(ids.length&&(!pending||ids.length>pending.ids.length))pending={at:e.at,index:i,ids}
   const gap=(records[i+1]?.at??duration)-e.at
   weights[i]=Math.min(gap,1.5)*(count<2?1:Math.min(8,2+count))
   total+=weights[i]
 }
 commit()
 if(peak)holds.add(peak.index)
 // Keep time for travel even when there are more arrivals than fit in two minutes.
 const dwell=1,travel=Math.max(Math.min(15,duration),Math.min(120,duration)-holds.size*dwell)
 const scale=travel/(total||1)
 let length=0
 for(let i=0;i<records.length;i++){
   starts[i]=length
   length+=weights[i]*scale+(holds.has(i)?dwell:0)
 }
 function offset(at,index=null){
   if(at<=0&&index==null)return 0
   if(at>=duration)return length
   if(index==null){
     let lo=0,hi=records.length
     while(lo<hi){
       const mid=(lo+hi)>>>1
       if(records[mid].at<=at)lo=mid+1
       else hi=mid
     }
     index=Math.max(0,lo-1)
   }
   const gap=(records[index+1]?.at??duration)-records[index].at
   const elapsed=at-records[index].at
   return starts[index]+(elapsed>0&&holds.has(index)?dwell:0)+(gap>0?elapsed/gap*weights[index]*scale:0)
 }
 function sample(time){
   if(time>=length)return {at:duration,index:records.length-1}
   let lo=0,hi=starts.length
   while(lo<hi){
     const mid=(lo+hi)>>>1
     if(starts[mid]<=time)lo=mid+1
     else hi=mid
   }
   const index=Math.max(0,lo-1),at=records[index].at
   const elapsed=time-starts[index]-(holds.has(index)?dwell:0)
   if(elapsed<=0||!weights[index])return {at,index}
   const gap=(records[index+1]?.at??duration)-at
   return {at:at+gap*elapsed/(weights[index]*scale),index}
 }
 return {peak,length,sample,offset}
}

function loadTowerRenderer(){
 return import('./rooms.js').then(module=>module.createRoomRenderer(lensColor))
}

export function initTower(surface,c,selector,loadRenderer=typeof WebGL2RenderingContext==='undefined'?null:loadTowerRenderer){
 const art=['stars.png','dock.png','forge.png','lab.png','gnomes.png','trades.png','rook.png','props.png','rest.png','brewers.png','honors.png'].map(src=>{
   const img=document.createElement('img');img.src=src;return img
 })
 const {sin,cos,PI,min,max,abs,floor}=Math
 const gnomeSize=102
 // Keep station IDs and the cutaway's projection fixed. In the 2D paintings
 // the Skyport sits above the Forge and the Observatory above Alchemy.
 const cutawayRooms=[[32,12],[608,12],[32,398],[608,398]]
 const classicRooms=[cutawayRooms[1],cutawayRooms[0],cutawayRooms[2],cutawayRooms[3]]
 let rooms=classicRooms
 const doors=[[452,219],[156,223],[430,217],[174,208]]
 function roomPoint(n,x,y){return [rooms[n][0]+x,rooms[n][1]+y]}
 const model=selector?createCutaway(c,cutawayRooms,art,selector):null
 if(selector?.value==='classic')selector.onchange()
 let view=null,lastView
 const interiors=[],pending=new Set()
 let renderer,roomActive=false,hovered,overview,travel
 const animateTravel=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 function pickRoom(x,y){
   if(overview)return overview.pick(x,y)
   return roomActive?view.focusedRoom:view.pick(x,y)
 }
 function roomLabel(index){return index===-1?'tower':roomNames[index]}
 function usePainting(index,error){
   interiors[index]=null
   console.warn('Using the painted '+roomLabel(index)+'.',error)
 }
 function loadRoom(index){
   if(!loadRenderer||interiors[index]!==undefined||pending.has(index))return
   pending.add(index)
   renderer??=loadRenderer()
   renderer.then(engine=>engine.load(index)).then(room=>{
     interiors[index]=room
     if(index===-1)room.interiors.forEach((value,n)=>interiors[n]=value)
     else if(model.enabled)loadRoom(-1)
   }).catch(error=>usePainting(index,error)).finally(()=>pending.delete(index))
 }
 const crew=new Map(),entryTimes=rooms.map(()=>0)
 let previousFrame=false,roomHits=[],walkTime=0,pendingJump=false,pendingOpening=false
 function clearCrew(){crew.clear();entryTimes.fill(0);previousFrame=false}
 let t=0,ox=0,oy=0,k=1,drag,hits=[]
 // Keep camera zoom in screen pixels. The same final transform is used
 // by the painter, the gnomes, room selection and journal hit testing.
 let zoom=1,panX=0,panY=0,cx=0,cy=0
 function magnify(factor,x=cx,y=cy){
   const next=max(1,min(3,Math.round(zoom*factor*100)/100))
   const ratio=next/zoom
   panX=next===1?0:panX*ratio+(x-cx)*(1-ratio)
   panY=next===1?0:panY*ratio+(y-cy)*(1-ratio)
   zoom=next
 }
 function fit(){magnify(0)}
 function medalAt(x,y){
   if(!view&&model?.enabled)return -1
   if(overview){
     const i=overview.badgeAt(x,y)
     return badges[i]>=0?i:-1
   }
   if(roomActive)return -1
   if(view){
     const i=view.badgeAt(x,y)
     return badges[i]>=0?i:-1
   }
   const slot=Math.round((x-522)/52)
   return abs(y-380)<23&&badges[slot]>=0&&abs(x-522-slot*52)<22?slot:-1
 }
 function controls(inspect,revisit,inspectGroup){
   const groupAt=(x,y)=>roomHits.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+(r.h??32))
   function actorAt(x,y){
     return hits.findLast(h=>abs(h.x-x)<h.s*.4&&y>h.y-h.s&&y<h.y)||
       hits.findLast(h=>h.caption&&x>=h.caption.x&&x<=h.caption.x+h.caption.w&&y>=h.caption.y&&y<=h.caption.y+h.caption.h)
   }
   if(model)surface.onwheel=e=>{
     if(!view||e.ctrlKey||e.metaKey||!e.deltaY)return
     e.preventDefault()
     const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1)
     magnify(Math.exp(-max(-160,min(160,delta))*.002),e.clientX,e.clientY)
   }
   surface.onpointerdown=e=>{
     surface.setPointerCapture(e.pointerId)
     drag={x:e.clientX,y:e.clientY,angles:view?.angles(),pan:zoom>1&&!e.shiftKey,panX,panY}
   }
   surface.onpointermove=e=>{
     if(!drag){
       const i=medalAt((e.clientX-ox)/k,(e.clientY-oy)/k)
       const group=groupAt((e.clientX-ox)/k,(e.clientY-oy)/k)
       surface.title=group?'Open grouped workers in the journal':i<0?'':honors[i][0]+' · Click to revisit'
       if(view&&!group&&i<0){
         const x=(e.clientX-ox)/k,y=(e.clientY-oy)/k
         const actor=actorAt(x,y)
         hovered=actor?.id
         const room=pickRoom(x,y)
         surface.title=actor?'Inspect gnome':zoom>1?'Drag to pan · Shift-drag to rotate':room<0?'Drag to rotate':view.single?'Return to the tower':'Enter '+roomNames[room]+' · Drag to rotate'
         if(surface.style)surface.style.cursor=actor?'pointer':'grab'
       }else if(surface.style)surface.style.cursor=i<0&&!group?'':'pointer'
       return
     }
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(Math.hypot(dx,dy)>5)drag.moved=true
     if(drag.moved&&view&&drag.angles){
       if(drag.pan){panX=drag.panX+dx;panY=drag.panY+dy}
       else view.rotate(drag.angles,dx,dy)
       flights.clear();sparks.clear()
     }
   }
   surface.onlostpointercapture=()=>drag=null
   surface.onpointerleave=()=>hovered=undefined
   surface.onpointerup=e=>{
     if(travel||!drag||drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)return
     const x=(e.clientX-ox)/k,y=(e.clientY-oy)/k
     const group=groupAt(x,y)
     if(group){inspectGroup?.(group.ids);return}
     const slot=medalAt(x,y)
     if(slot>=0){revisit?.(badges[slot]);return}
     const who=actorAt(x,y)
     if(who)inspect(who.id)
     else if(view){
       const n=pickRoom(x,y)
       if(n>=0)view.open(n)
     }
   }
 }
 function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 // Start the selected hall while the paintings decode. Nothing behind the
 // loading mark should respond to clicks before the first rendered frame.
 function drawLoading({left=0,top=0,bottom=0}={}){
   if(!model?.enabled)return
   loadRoom(model.focusedRoom)
   view=overview=null;hits=[];roomHits=[]
   const w=surface.clientWidth,h=surface.clientHeight
   const x=(w+left)/2,y=(h+top-bottom)/2
   c.save()
   const sky=c.createRadialGradient(x,y,0,x,y,max(1,w*.58,h*.78))
   sky.addColorStop(0,'#211e30');sky.addColorStop(1,'#090b15')
   box(0,0,w,h,sky)
   c.translate(x,y)
   const glint=animateTravel?sin(performance.now()*.003)*.18:0
   for(const side of [-1,1]){
     box(side<0?-68:12,0,56,1,'#ae855374')
     box(side<0?-31:12,0,19,1,'#dbaf70a8')
   }
   c.globalAlpha=.8+glint
   c.rotate(PI/4)
   box(-5,-5,10,10,'#dfb270');box(-3,-3,6,6,'#312438');box(-1.5,-1.5,3,3,'#f1d397')
   c.restore()
 }
 function dot(x,y,r,col,ry=r){c.fillStyle=col;c.beginPath();c.ellipse(x,y,r,ry,0,0,PI*2);c.fill()}
 function light(x,y,r,col){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)
 }
 function part(i,x,y,size,angle=0){
   c.save();c.translate(x,y);c.rotate(angle);c.drawImage(art[6],i*320,0,320,320,-size/2,-size/2,size,size);c.restore()
 }
 function prop(i,x,y,s){
   c.drawImage(art[7],i%3*512,floor(i/3)*512,512,512,x-s/2,y-s,s,s)
 }
 function bird(x,y,s,u){
   s*=.5
   light(x,y,s*.36,'#ffe19877');part(floor(u*12)%8,x,y+sin(u*6)*3,s)
 }
 function emblem(slot,x,y,size){
   c.drawImage(art[10],slot%3*512,floor(slot/3)*512,512,512,x-size/2,y-size/2,size,size)
 }
 const flights=new Map(),sparks=new Map()
 let badges=[]
 function clearEffects(){
   flights.clear();sparks.clear();badges=[]
 }
 function startEffects(frame,render){
   if(!frame)return
   badges=frame.earned
   for(const [agent,kind] of frame.effects){
     const p=render.find(p=>p.e.agent===agent)||(!view&&crew.get(agent))
     if(!p)continue
     const n=crew.get(agent).inside
     if(['phoenix','bloom','fizzle'].includes(kind)){
       sparks.set(agent,{kind,x:p.x,y:p.y,start:t})
       continue
     }
     if(flights.has(agent)||flights.size>=3)continue
     const inbound=kind==='deliver'
     const origin=[p.x,p.y-96]
     // Unknown recipients use the tower post at the Skyport, never an invented agent.
     const port=(kind==='delegate'||kind==='send')&&!view?.single?
       roomPoint(1,156,112):roomPoint(n,n%2?70:490,70)
     const endpoint=view?view.wall(...port):port
     flights.set(agent,{kind,room:n,start:t,from:inbound?endpoint:origin,to:inbound?origin:endpoint})
   }
 }
 function courierScene(render){
   for(const p of render){
     if(!p.e.waiting||p.moving||p.e.agent<0)continue
     const id=p.e.agent,x=p.x+34,y=p.y-19
     dot(x,y+16,17,'#1b0c0eaa',4)
     light(x,y,23,'#ffb74e66')
     emblem(!p.e.needsInput&&(t+id*.71)%6>2?5:4,x,y+sin(t*2+id),40)
     hits.push({x,y:y+19,s:40,id})
   }
   for(const [id,f] of flights){
     const u=(t-f.start)/1.6
     if(u>=1){flights.delete(id);continue}
     if(f.kind==='deliver'&&crew.get(id)?.inside===f.room){
       const target=render.find(p=>p.e.agent===id)
       if(target)f.to=[target.x+22,target.y-84]
     }
     const [x,y]=f.from,[tx,ty]=f.to
     const arc=min(86,min(y,ty)-38,42+abs(tx-x)*.14)
     for(let i=6;i>=0;i--){
       const q=u-i*.022
       if(q<0)continue
       const v=q*q*(3-2*q),xx=x+(tx-x)*v,yy=y+(ty-y)*v-sin(q*PI)*arc
       if(i)mote(xx,yy,(7-i)*.43,lensColor(id))
       else bird(xx,yy,96*min(1,u*8,(1-u)*8),t)
     }
   }
   for(const [id,f] of sparks){
     const u=(t-f.start)/1.65
     if(u>=1){sparks.delete(id);continue}
     const bad=f.kind==='fizzle',rise=f.kind==='phoenix'
     const x=f.x+13,y=f.y-36
     light(x,y,12+sin(PI*u)*52,bad?'#ff582277':rise?'#f596ff77':'#85ff9266')
     for(let j=0;j<24;j++){
       const a=j*2.4,r=(28+j%5*8)*u
       const xx=x+r*cos(a),yy=y+sin(a)*r*.64-130*u+u*u*87
       if(bad)dot(xx,yy,2+u*5,'#61394e77')
       else mote(xx,yy,(1-u)*3,j%2?'#fff0a6':rise?'#fc90ff':'#6effaa')
     }
     if(rise){
       const spread=sin(PI*u),cy=y-126*Math.sqrt(u)
       // A pair of gold feather fans unfolds with the phoenix crest.
       for(const side of [-1,1])for(let j=0;j<6;j++){
         const r=(48-j*4)*spread
         const a=-.82+j*.23+.2*sin(u*PI*3)
         c.save();c.translate(x+side*r*cos(a),cy+r*sin(a))
         c.rotate(side*a)
         dot(0,0,18*spread,'#ff902ccc',3*spread)
         dot(0,0,15*spread,'#fff1a2',1.2*spread)
         c.restore()
       }
       emblem(3,x,cy,51*spread)
     }
   }
   if(!badges.length||view?.single)return
   if(view){
     for(let i=0;i<4;i++){
       const [x,y]=view.badge(i)
       dot(x,y,16,'#aa6c37');dot(x,y,14.6,'#21151b')
       if(badges[i]>=0){light(x,y,25,'#ffbf6388');emblem(i,x,y,31)}
       else {dot(x,y,8,'#48271a');dot(x,y,4,'#b3773e')}
     }
     return
   }
   // The center beam is a permanent, clickable record of this run.
   const center=600
   box(center-112,367,224,26,'#211416')
   for(let i=0;i<4;i++){
     const x=center-78+i*52
     dot(x,380,21,'#96592c');dot(x,380,19,'#140f12')
     if(badges[i]>=0){
       light(x,380,29,'#ffba4777');emblem(i,x,380,40)
     }else{
       dot(x,380,12,'#452a21');dot(x,380,9,'#281a18')
       dot(x,380,3,'#986739')
     }
   }
 }
 function mote(x,y,r,col){
   light(x,y,r*4,col+'76');dot(x,y,r,col)
 }
 function scenery(n,x,y){
   c.save();c.translate(x,y)
   box(-6,-6,572,362,'#120e11');box(-3,-3,566,356,'#b67232');box(-2,-2,564,354,'#3d2016')
   c.drawImage(art[n],0,0,560,350)
   wallEffects(n)
   const shade=c.createLinearGradient(0,265,0,350)
   shade.addColorStop(0,'#1c0c0500');shade.addColorStop(1,'#120808a6');box(0,265,560,85,shade)
   const edge=n===0||n===2?505:55
   dot(edge,326,55,'#14080ab6',11);prop(n,edge,340,108)
   if(n===0)light(edge+28,258,23,'#ffae3499')
   if(n===3)light(edge-20,276,35,'#fd479e66')
   c.restore()
 }
 function wallEffects(n,layer='all'){
   if(n===2&&(layer==='all'||layer==='fire')){
     light(280,188,79+9*sin(t*8)+6*sin(t*17),'#ffad25bb')
   }
   if(n===2&&(layer==='all'||layer==='clock')){
     for(const [angle,h] of [[t*.3,47],[t*.025+1.4,32]]){
       c.save();c.translate(280,46);c.rotate(angle);box(-2.3,-h,4.6,h+7,'#381b0e');box(-.8,-h,1.6,h,'#ffe49e');c.restore()
     }
     dot(280,46,4,'#ffcf69')
   }
   if(n===3&&(layer==='all'||layer==='glass')){
     light(310,124,76+sin(t*3)*8,'#7bff5c68')
     for(let i=0;i<20;i++){
       const u=(i*.619+t*.62)%1,a=311+sin(i*34+t)*39,b=150-u*60
       dot(a,b,1+u*3,'#abffbe66');dot(a-1,b-1,1,'#f1ffc9')
     }
   }
   if(n===1&&(layer==='all'||layer==='winch'))part(8,475,165,48,t*.7)
   if(layer!=='air'&&layer!=='all')return
   if(n===0){
     const u=(t%6)/6
     for(let i=0;i<18;i++)dot(198+132*u-i,17+67*u-i*.5,i===0?1.7:.67,'#fffbd9')
   }
   for(let j=0;j<28;j++){
     const f=(j*.717+t*(n===2?.46:.09))%1
     const a=(n===2?280:275)+(n===2?44:248)*sin(j*76)+sin(t+j)*10
     mote(a,(n===2?204:228)-f*(n===2?100:200),.2+sin(f*PI)*(j%3*.51+.38),['#cffbff','#fff0a3','#ffd15b','#8dffca'][n])
   }
 }
 // The same pair of tinted lenses follows the worker through every pose.
 const restLenses=[
   [[146,76,10,11],[176,91,6,10]],[[104,37,10,8],[131,29,9,7]],[[137,40,10,9],[158,37,6,8]],
   [[147,75,10,11],[177,90,6,10]],[[108,29,10,8],[132,27,7,7]],[[139,36,10,9],[161,33,5,8]]
 ]
 // A per-replay seed changes the choreography on restart; within a replay,
 // beats follow the paused animation clock and never reroll frame by frame.
 function idleBeat(agent,mood,eligible,rate,seed,room){
   if(!eligible||agent<0||mood==='off'||rate>5)return null
   const variation=floor((Number(seed)||0)*4096)
   const solo=['hop','peek','stretch','sneeze','flutter']
   const rooms=['telescope','feather','cog','bubble']
   if(mood==='rooms'||mood==='both'){
     const offset=((agent*5.37+(variation%1300)/100)%31+31)%31
     const phase=(t+offset)%31
     if(phase<=3.1)return {kind:rooms[room%rooms.length],progress:phase/3.1,intensity:1}
     if(mood==='rooms')return null
   }
   if(mood==='solo'||mood==='both'){
     const offset=((agent*4.17+(variation%1800)/100)%13+13)%13
     const clock=t+offset,cycle=floor(clock/13),phase=clock%13
     if(phase<=1.55)return {kind:solo[Math.abs(agent+cycle*3+variation)%solo.length],progress:phase/1.55,intensity:1}
   }
   return null
 }
 function gear(x,y,r,angle){
   c.save();c.translate(x,y);c.rotate(angle)
   for(let i=0;i<8;i++){c.save();c.rotate(i*PI/4);box(-r*.16,-r*.95,r*.32,r*.3,'#e8bf72');c.restore()}
   dot(0,0,r*.78,'#d79643');dot(0,0,r*.48,'#2c1b18');dot(0,0,r*.16,'#e7bd78')
   c.restore()
 }
 function idleDecoration(beat,x,y,s){
   if(!beat)return
   const u=beat.progress,ease=sin(PI*u)
   s*=beat.intensity||1
   if(beat.kind==='sneeze'){
     // A tiny powder puff and three drifting stars; this never changes event state.
     const puff=1-u
     for(let i=0;i<3;i++){
       const q=(u*1.8+i*.29)%1,px=x+s*.25+i*7+sin(q*PI)*8,py=y-s*.88-q*25
       dot(px,py,2+5*q,'#fff2d088')
     }
     light(x+s*.3,y-s*.82,12*puff,'#ffe6ad77')
   }else if(beat.kind==='peek'){
     for(let i=0;i<3;i++){
       const q=(u*1.4+i*.34)%1
       mote(x+s*.28+sin(q*PI*2)*12,y-s*.95-q*23,2*(1-q),'#ffe69a')
     }
   }else if(beat.kind==='hop'){
     for(let i=0;i<2;i++){
       const q=(u+i*.5)%1
       mote(x+(i?1:-1)*s*.24,y-s*.9-q*19,2.2*(1-q),'#aaffdc')
     }
   }else if(beat.kind==='stretch'){
     for(let i=0;i<4;i++){
       const a=i*PI/2+u*PI,r=s*(.34+.1*ease)
       mote(x+cos(a)*r,y-s*.7+sin(a)*r*.6,2.4*ease,'#ffe89e')
     }
   }else if(beat.kind==='flutter'){
     const a=u*PI*2
     bird(x+cos(a)*s*.38,y-s*.72+sin(a)*s*.2,66*ease,t*2)
   }else if(beat.kind==='telescope'){
     const q=(u*1.2)%1,tx=x-s*.48+q*s*.96,ty=y-s*.88-sin(q*PI)*s*.48
     mote(tx,ty,3.2*(1-u*.4),'#fff1a9')
   }else if(beat.kind==='feather'){
     const q=u,tx=x+s*.46-s*.9*q,ty=y-s*.98+sin(q*PI)*s*.14
     c.save();c.translate(tx,ty);c.rotate(-.6+q*1.2)
     dot(0,0,s*.055,'#e3bb78',s*.19)
     c.strokeStyle='#fff0be';c.lineWidth=1.4;c.beginPath();c.moveTo(-s*.08,0);c.lineTo(s*.08,0);c.stroke();c.restore()
   }else if(beat.kind==='cog'){
     const q=u,tx=x-s*.48+s*.96*q,ty=y-7-sin(q*PI)*7
     gear(tx,ty,9+ease*2,q*PI*4)
   }else if(beat.kind==='bubble'){
     const q=min(1,u*1.25),tx=x+s*.32+sin(q*PI*2)*s*.16,ty=y-s*.45-q*s*.92
     if(u<.82){
       dot(tx,ty,8+q*10,'#b8f2e655');dot(tx-4,ty-5,2.4,'#f2fff6cc')
       c.strokeStyle='#deffefaa';c.lineWidth=1;c.beginPath();c.arc(tx,ty,8+q*10,0,PI*2);c.stroke()
     }else for(let i=0;i<6;i++)mote(tx+cos(i*PI/3)*q*20,ty+sin(i*PI/3)*q*20,2*(1-u),'#d6ffd2')
   }
 }
 function restPose(e,x,y,s,moving,dir,u,lens){
   const col=moving?2:e.waking?1:0,red=e.src==='Claude Code'
   const lift=moving?abs(sin(u*13))*6:e.waking?sin(e.wakeProgress*PI)*15:sin(u*2.3)*1.8
   c.save();c.translate(x,y+6-lift);c.scale(moving?dir:1,1)
   c.drawImage(art[8],col*512,red?512:0,512,512,-s/2,-s,s,s)
   c.translate(-s/2,-s);c.scale(s/256,s/256)
   for(const [gx,gy,rx,ry] of restLenses[col+(red?3:0)]){
     dot(gx,gy,rx,lens+'da',ry);dot(gx-2,gy-3,2.3,'#fffce4')
   }
   c.restore()
 }
 function brew(x,y,u,shift){
   // Slow down at the far edge of each turn, then lift and drain the spoon.
   const phase=u%6,turn=min(1,phase/4.4)
   // Ease to rest at the lift without slowing the two middle passes.
   const ramp=.09
   const eased=turn<ramp?turn*turn/(2*ramp):turn>1-ramp?
     1-ramp-(1-turn)**2/(2*ramp):turn-ramp/2
   const sweep=eased/(1-ramp)*6*PI
   const angle=sweep-.22*sin(sweep)-.13*sin(sweep/3)
   const lift=phase>4.4?sin((phase-4.4)*PI/1.6)**2:0
   const tipX=14+11*cos(angle)-5*lift,tipY=-28+2.4*sin(angle)-13*lift
   // The spoon has a fixed grip depth. Its tilt leads the wrist through the turn.
   const tilt=.48+.18*cos(angle-.36)-.24*lift
   const hx=tipX-24*sin(tilt),hy=tipY-24*cos(tilt)
   const sx=-26,sy=-56-shift,upper=18,lower=20.4
   const dx=hx-sx,dy=hy-sy,d=Math.hypot(dx,dy)
   const bend=Math.acos(min(1,max(-1,(d*d+upper*upper-lower*lower)/(2*d*upper))))
   const shoulder=Math.atan2(dy,dx)+bend
   const ex=sx+upper*cos(shoulder),ey=sy+upper*sin(shoulder)
   c.save();c.translate(x,y)
   dot(14,1,26,'#180c0ac9',4)
   c.drawImage(art[9],916,670,510,350,-12,-34,52,36)
   light(14,-28,25,'#a4ff3255')
   for(let i=0;i<8;i++){
     const a=angle+i*.52
     dot(14+13*cos(a),-27+2.2*sin(a),.6+i*.13,'#f4ffae',.65)
   }
   c.save();c.translate(tipX,tipY);c.rotate(-tilt)
   box(-2,-36,4,36,'#502414');box(-1.2,-36,1.4,36,'#e69c44')
   dot(0,-36,2.6,'#713512');dot(-.6,-37,1.3,'#ffcf67')
   dot(0,0,3.6,'#804419',lift*3+1)
   dot(0,1,3.2,'#ceff64',1+lift)
   c.restore()
   if(lift>.3)dot(tipX,tipY+3+((phase*4)%1)**2*(-30-tipY),1.3,'#dcff53',1.9)
   // Pivot the painted sleeve and forearm at the shoulder and elbow.
   c.save();c.translate(sx,sy);c.rotate(shoulder-1.71)
   c.drawImage(art[9],125,690,215,316,-9.8,-6,16,28)
   c.restore()
   c.save();c.translate(ex,ey);c.rotate(Math.atan2(hy-ey,hx-ex))
   c.drawImage(art[9],410,740,400,210,-5.95,-8.5,34,18)
   c.restore()
   for(let i=0;i<5;i++){
     const v=(u*5/6+i/5)%1,r=sin(v*PI)*(1.5+i%3*.6)
     const bx=16+sin(i*43+u*PI)*12,by=-28-v*28
     dot(bx,by,r,'#aaff5588');dot(bx-r*.3,by-r*.3,r*.42,'#ffffcd')
   }
   c.restore()
 }
 function smith(e,x,y,s,moving,focus,dir=1){
   const n=roomFor(e),u=t+max(0,e.agent)*.17,b=u%1,red=e.src==='Claude Code'
   const hit=n===2&&b>.48&&b<.87
   const lens=lensColor(e.agent)
   const shade=red?'#ffa464':'#83ffef'
   if(!view){dot(x,y-1,s*.45,'#19090466',s*.087);dot(x,y,s*.3,'#11040a88',s*.048)}
   if(focus){
     light(x,y-s*.35,s*.8,shade+'55')
     c.strokeStyle=shade;c.lineWidth=2;c.beginPath();c.ellipse(x,y,s*.46,s*.088,0,0,PI*2);c.stroke()
     const py=y-s-11+sin(5*t)*3
     c.save();c.translate(x,py);c.rotate(.785);box(-5,-5,10,10,shade);box(-2,-2,4,4,'#65391e');c.restore()
   }
   if(moving||e.waiting||e.waking){
     restPose(e,x,y,s,moving,dir,u,lens)
     if(e.agent>=0)hits.push({x,y,s,id:e.agent})
     return
   }
   const pose=n===0?1:n===1?2:n===2?hit?3:0:4
   const col=pose%3
   const shift=n===3?0.7*sin(u*PI):n===1?sin(u*4)*1.2:sin(3*u)*1.3
   const left=x-s*.5-(n===3?17:0),top=y-s-shift+(pose===3?s*.05:0)
   if(n===3)c.drawImage(art[9],red?720:100,0,660,660,left,top,s,s)
   else c.drawImage(art[pose<3?4:5],col*512,red?512:0,512,512,left,top,s,s)
   c.save()
   c.translate(left,top);c.scale(s/256,s/256)
   for(const [gx,gy,rx,ry] of goggles[pose+(red?5:0)]){
     dot(gx,gy,rx+1,'#25181de0',ry+1)
     dot(gx,gy,rx,lens+'e6',ry)
     dot(gx,gy+ry*.28,rx*.84,'#15224172',ry*.64)
     dot(gx-rx*.3,gy-ry*.4,rx*.32,'#fffdeedb',ry*.22)
   }
   c.restore()
   if(!moving&&n===2){
     const a=x-.39*s
     prop(4,a-4,y+22,s*.46)
     if(hit){
       light(a,y-32,49,'#ffac20dd')
       for(let j=0;j<21;j++){
         const v=(b-.48)*2.55
         mote(a+v*sin(j*15)*67,y-32-v*(44+j%7*12)+v*v*65,1.7-v,'#ffda63')
       }
     }
   }
   if(n===3)brew(x,y,u,shift)
   if(e.kind==='Fault'||e.kind==='Aborted'){
     for(let j=0;j<8;j++){const v=(t+j/8)%1;dot(x-s*.3+sin(v*6)*7,y-12-v*66,4+v*9,'#47354081')}
     light(x,y,40,'#ff321677')
   }
   hits.push({x,y,s,id:e.agent})
 }
 function caption(p,others,privateView){
   const [a,b]=rooms[roomFor(p.e)]
   const nearest=others.reduce((d,o)=>o!==p&&!o.moving&&roomFor(o.e)===roomFor(p.e)?min(d,abs(o.x-p.x)):d,210)
   const limit=view?min(108,nearest-4):min(nearest-6,2*min(p.x-a,a+560-p.x)-6)
   if(limit<55)return
   const lines=shortAction(p.e,privateView)
   const size=view?min(14,max(10,10.7/k)):min(16.5,max(11,11.5/k)),height=lines.length===1?size+9:size*2+10
   c.save()
   c.font='600 '+size+'px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle'
   const measure=v=>c.measureText?.(v)?.width??v.length*size*.56
   const width=min(limit,max(...lines.map(measure))+22)
   const x=p.x-width/2,base=p.captionY??p.y,y=view?base+7:min(base+12,b+346-height)
   const hue=lensColor(p.e.agent)
   box(x,y,width,height,'#120e13ed')
   box(x,y,2.5,height,hue)
   lines.forEach((line,i)=>{
     let text=line
     if(i&&measure(line)>width-12){
       let count=line.length-1
       do{
         text=line.slice(0,Math.ceil(count/2))+'…'+line.slice(-Math.floor(count/2))
       }while(--count>3&&measure(text)>width-12)
     }
     c.fillStyle=i?'#ffda99':'#fff5da'
     c.fillText(text,p.x+1,y+height/2+(i-(lines.length-1)/2)*(size+2),width-10)
   })
   c.restore()
 }
 function enterRoom(p,x,y){
   const n=p.n,[dx,dy]=roomPoint(n,...doors[n])
   p.inside=n;p.x=dx;p.y=dy
   p.start=max(walkTime+.15,entryTimes[n])
   entryTimes[n]=p.start+.35
   p.route=[[dx,dy+30],[x,y]]
   p.dir=Math.sign(x-dx)
 }
 function leave(p){
   const [x,y]=roomPoint(p.inside,...doors[p.inside])
   p.route=[[x,y+30],[x,y]]
   p.leaving=true
 }
 function advance(p,delta){
   const [tx,ty]=p.route[0],d=Math.hypot(tx-p.x,ty-p.y)
   if(tx!==p.x)p.dir=Math.sign(tx-p.x)
   const v=min(1,delta*450/(d||1))
   p.x+=(tx-p.x)*v;p.y+=(ty-p.y)*v
   if(v===1){p.x=tx;p.y=ty;p.route.shift()}
 }
 function paintRoom(room,points,width,height,privateView,full,moments,focus){
   c.drawImage(room.canvas,0,0,width,height)
   const shade=c.createRadialGradient(width*.48,height*.44,height*.19,width*.48,height*.44,Math.hypot(width,height)*.57)
   shade.addColorStop(0,'#0b070200');shade.addColorStop(.66,'#130b060d');shade.addColorStop(1,'#0805079c')
   box(0,0,width,height,shade)
   if(moments)badges=moments.earned
   if(travel){roomHits=[];return}
   if(overview&&badges.length){
     const r=overview.radius
     for(const [i,[x,y]] of overview.medals.entries()){
       // The bronze sockets are part of the bridge. Add only earned honors.
       if(badges[i]>=0){light(x,y,1.56*r,'#ffbf6366');emblem(i,x,y,1.94*r)}
     }
   }
   for(const {x,y,s,e,inside,bird,moving} of points){
     if(x<0||x>width||y<0||y-s>height)continue
     const hit={id:e.agent,x,y,s}
     hits.push(hit)
     if(bird||(full||moving)&&hovered!==e.agent)continue
     const detail=hovered===e.agent
     const compact=overview&&!detail
     const id=String(e.agent+1).padStart(2,'0')
     const label=id+'  '+shortAction(e,privateView).slice(0,detail?2:1).join(' · ')
     const hue=lensColor(e.agent)
     if(compact&&e.agent===focus){
       c.save();c.translate(x,y-s-5);c.rotate(PI/4)
       box(-3.5,-3.5,7,7,hue);box(-1.5,-1.5,3,3,'#2e1b14')
       c.restore()
     }
     c.font=compact?'600 11px system-ui':'600 12px system-ui'
     const h=compact?19:23
     let w=min(width-12,c.measureText(label).width+24,detail?300:168)
     const crowded=compact&&(overview.roomSize(inside)[0]<350||points.some(p=>!p.bird&&p.inside===inside&&
       p.e!==e&&abs(p.x-x)<w+4&&abs(p.y-y)<h+4))
     if(crowded)w=34
     const u=max(6,min(width-w-6,x-w/2)),v=min(y+(compact?2:5),height-h-6)
     hit.caption={x:u,y:v,w,h}
     c.fillStyle='#160f0cdb';c.beginPath();c.roundRect(u,v,w,h,5);c.fill()
     dot(u+8,v+h/2,3,hue)
     c.fillStyle='#fff1d6';c.textAlign='left';c.textBaseline='middle'
     c.fillText(crowded?id:label,u+14,v+h/2,w-18)
   }
   for(const entry of roomHits){
     const [x,y]=overview?overview.roomPoint(entry.room,1,0):[width,0]
     const h=entry.h=overview?24:32
     entry.x=x-entry.w-(overview?10:12);entry.y=y+(overview?8:12)
     box(entry.x,entry.y,entry.w,h,'#25190bf0')
     c.fillStyle='#ffe0a3';c.font=overview?'600 12px system-ui':'600 14px system-ui';c.textAlign='center';c.textBaseline='middle'
     c.fillText(entry.label,entry.x+entry.w/2,entry.y+h/2,entry.w-10)
   }
 }
 function assignments(group){
   return group.filter(e=>e.agent>=0).map(e=>({e,slot:crew.get(e.agent).slot}))
 }
 function drawStage({viewport,opening=false,privateView=false,delta,cinema,playing,actors,hidden=[],moments,focus,jump,rate=1,whimsy='both',whimsySeed=0}){
   const instant=rate>=10,pace=min(6,max(1,rate))
   const walkDelta=delta*pace
   if(playing)walkTime+=walkDelta
   if(instant)entryTimes.fill(0)
   if(playing)t+=delta
   if(jump){clearCrew();clearEffects();pendingJump=true;pendingOpening=opening&&playing}
   const w=surface.clientWidth,h=surface.clientHeight,small=w<960||h<645
   const left=viewport?.left??(small||cinema?0:document.body?.classList?.contains?.("expanded")?w*.495:max(294,min(w*.248,384)))
   const top=viewport?.top??(small?62:78),bottom=viewport?.bottom??(cinema?78:small?93:122)
   const width=w-left,height=max(1,h-top-bottom)
   view=model?.enabled?model:null
   const nextRooms=view?cutawayRooms:classicRooms
   if(rooms!==nextRooms){
     // A camera switch can happen mid-step or while paused. Carry the
     // walker and its remaining waypoints with the painted room.
     for(const p of crew.values()){
       const dx=nextRooms[p.inside][0]-rooms[p.inside][0]
       p.x+=dx
       for(const point of p.route??[])point[0]+=dx
     }
     rooms=nextRooms
   }
   const viewKey=view?.focusedRoom
   roomActive=false;overview=null
   if(view)loadRoom(viewKey)
   else {pendingJump=true;pendingOpening=false}
   if(viewKey!==lastView){
     const switching=view&&lastView!=null&&interiors[-1]&&interiors[viewKey]&&interiors[lastView]
     travel=animateTravel&&switching?{room:max(viewKey,lastView),enter:viewKey>=0,time:0,
       zoom:viewKey>=0?zoom:1,panX:viewKey>=0?panX:0,panY:viewKey>=0?panY:0}:null
     fit();flights.clear();sparks.clear();hovered=undefined;lastView=viewKey
   }
   if(travel){
     travel.time+=delta
     const u=min(1,travel.time/roomTransitionSeconds),ease=u*u*(3-2*u)
     travel.fraction=travel.enter?ease:1-ease
     if(u===1)travel=null
   }
   const key=travel?-1:viewKey,room3D=interiors[key]
   if(!room3D&&pending.has(key)){
     if(moments)badges=moments.earned
     drawLoading({left,top,bottom})
     return
   }
   const layout=view?.layout(width,height,t,delta)
   k=layout?layout.scale*zoom:min(width/1180,height/766)
   cx=left+width/2;cy=top+height/2
   if(layout&&zoom>1){
     const limitX=room3D?width*(zoom-1)/2:max(0,(layout.width*k-width)/2)
     const limitY=room3D?height*(zoom-1)/2:max(0,(layout.height*k-height)/2)
     panX=max(-limitX,min(limitX,panX));panY=max(-limitY,min(limitY,panY))
   }
   ox=cx+panX-(layout?.x??600)*k;oy=cy+panY-(layout?.y??380)*k
   if(view)view.night(w,h,left+width/2,h/2)
   else {box(0,0,w,h,'#0e1018');light(left+width/2,h/2,width*.72,'#79422488')}
   c.save()
   if(view){c.beginPath();c.rect(left,top,width,height);c.clip()}
   c.translate(ox,oy);c.scale(k,k)
   if(view){if(!room3D)view.structure(wallEffects)}
   else {
     box(22,0,1156,760,'#23171a')
     for(let i=0;i<4;i++)scenery(i,...rooms[i])
     for(const y of [370,388]){
       box(24,y,1152,4,'#995127');box(24,y,1152,1,'#e9bd78')
     }
     for(let i=0;i<31;i++)dot(45+i*37,380,2,'#d69753')
   }
   const groups=rooms.map(()=>[]),seen=new Set(),render=[]
   roomHits=[]
   for(const [n,workers] of hidden.entries()){
     if(!workers.length)continue
     const ids=new Set(workers.map(e=>e.agent))
     for(const id of ids)crew.delete(id)
     const type=workers.every(e=>e.waiting)?'waiting':workers.every(e=>e.child)?'helpers':'gnomes'
     const label='+'+workers.length+' '+(workers.length===1?type.replace(/s$/,''):type)+'  ↗'
     const w=label.length*9+22
     if(view&&!view.active(n))continue
     const [x,y]=view?view.wall(rooms[n][0]+525,rooms[n][1]+17):[rooms[n][0]+546,rooms[n][1]+14]
     roomHits.push({x:x-w,y,w,ids,label,room:n})
   }
   if(!actors.length&&!roomHits.length){
     actors=[{agent:-1,kind:'Idle',waiting:true,station:0}]
   }else if(crew.has(-1)){
     const sleeper=crew.get(-1)
     crew.delete(-1)
     const first=actors.find(e=>!e.child&&!e.waiting)
     if(first&&!crew.has(first.agent))crew.set(first.agent,sleeper)
   }
   for(const e of actors){
     const n=roomFor(e)
     if(groups[n].length<benches.length&&!seen.has(e.agent)){
       groups[n].push(e);seen.add(e.agent)
     }
   }
   hits=[]
   for(const [n,group] of groups.entries()){
     const [a,b]=rooms[n],side=n%2?1:-1
     const free=new Set(benches.keys())
     // Keep occupied benches fixed even if activity order or room population changes.
     for(const e of group){
       const p=crew.get(e.agent)
       if(p?.n===n&&!p.leaving)free.delete(p.slot)
     }
     group.sort((a,b)=>a.agent-b.agent)
     for(const e of group){
       const id=e.agent
       let p=crew.get(id)
       const slot=p?.n===n&&!p.leaving?p.slot:free.values().next().value
       free.delete(slot)
       const x=a+280+side*benches[slot],y=b+[287,296,292,258,266][slot]
       if(!p){
         const enter=!instant&&id>=0&&playing&&(opening&&!e.waiting||!jump&&previousFrame)
         p={n,inside:n,slot,x,y,dir:side}
         if(enter)enterRoom(p,x,y)
         crew.set(id,p)
       }
       const newReply=e.requestAt!=null&&e.requestAt!==p.e?.requestAt
       const answered=newReply||!e.waiting&&(e.answered||e.kind==='Request'||e.kind==='Launch')
       if(p.e?.waiting&&answered)p.wake=t+max(0,(p.start||0)-walkTime)/pace
       p.e=e
       if(instant){
         p.n=n;p.inside=n;p.slot=slot;p.x=x;p.y=y;p.route=null
         p.leaving=false;p.transit=null;p.start=0;p.dir=side
       }else if(p.n!==n||p.leaving){
         p.n=n;p.slot=slot
         if(p.inside===n){
           p.route=[[x,y]]
           p.transit=null
         }else if(!p.transit)leave(p)
         p.leaving=false
       }
       if(p.transit){
         if(walkTime<p.transit)continue
         p.transit=null;enterRoom(p,x,y)
       }
       if(p.start>walkTime)continue
       const waking=t-p.wake<1.1
       const moving=!waking&&!!p.route?.length
       if(playing&&moving){
         advance(p,walkDelta)
         if(!p.route.length&&p.inside!==n)p.transit=walkTime+.22
       }
       const shown=waking?{...e,waiting:false,waking:true,wakeProgress:(t-p.wake)/1.1}:e
       render.push({inside:p.inside,e:shown,x:p.x,y:p.y,s:gnomeSize,moving,dir:p.dir})
     }
   }
   previousFrame=true
   for(const [id,p] of crew){
     if(seen.has(id))continue
     if(instant||id<0||p.transit||p.start>walkTime){crew.delete(id);continue}
     if(!p.leaving){
       leave(p)
       const level=p.inside
       p.depart=max(walkTime,entryTimes[level])
       entryTimes[level]=p.depart+.28
     }
     if(walkTime<p.depart){
       render.push({inside:p.inside,e:p.e,x:p.x,y:p.y,s:gnomeSize,moving:false})
       continue
     }
     if(playing)advance(p,walkDelta)
     if(!p.route.length){crew.delete(id);continue}
     render.push({inside:p.inside,e:p.e,x:p.x,y:p.y,s:gnomeSize,moving:true,dir:p.dir})
   }
   if(room3D){
     let result
     try{
       if(pendingJump)for(const room of interiors)room?.resetMotion(playing&&animateTravel&&!instant)
       const {rooms:all,crossings}=room3D.traffic(groups.map(assignments),{clock:walkTime,instant,
         jump:pendingJump,opening:pendingOpening,hidden})
       pendingJump=pendingOpening=false
       const occupants=key===-1?all:all[key]
       if(whimsy!=='off')for(const [id,kind] of moments?.effects??[]){
         const p=crew.get(id)
         if(!p||!seen.has(id))continue
         interiors[p.n]?.effects.cue(t,p.slot,kind,id)
       }
       result=room3D.draw({width,height,angles:view.angles(),t,occupants,crossings,travel,
         zoom:travel?.zoom??zoom,panX:travel?.panX??panX,panY:travel?.panY??panY})
     }catch(error){
       usePainting(key,error)
       travel=null
     }
     if(result){
       c.restore()
       roomActive=true
       overview=result.layout
       ox=left;oy=top;k=1
       c.save();c.translate(left,top);c.beginPath();c.rect(0,0,width,height);c.clip()
       paintRoom(room3D,result.points??result,width,height,privateView,!left&&!bottom&&!top,moments,focus)
       c.restore()
       return
     }
     view.structure(wallEffects)
   }
   const visible=view?view.actors(render):render
   if(view)for(const p of visible)view.shadow(p)
   for(const p of visible.sort((a,b)=>view?a.z-b.z:a.y-b.y)){
     const idle=!p.e.pending&&(p.e.waiting||p.e.age>3.2)
     const beat=idleBeat(p.e.agent,whimsy,!p.moving&&idle&&!p.e.waking,rate,whimsySeed,roomFor(p.e))
     let x=p.x,y=p.y,angle=0,stretch=1
     const intensity=beat?.intensity||1
     if(beat?.kind==='hop')y-=sin(PI*beat.progress)*8*intensity
     if(beat?.kind==='peek')angle=sin(PI*beat.progress*2)*.1*intensity
     if(beat?.kind==='sneeze')angle=sin(PI*beat.progress*5)*.04*intensity
     if(beat?.kind==='flutter')angle=sin(PI*beat.progress*2)*.045*intensity
     if(beat?.kind==='stretch'){stretch=1+sin(PI*beat.progress)*.075*intensity;y-=sin(PI*beat.progress)*5*intensity}
     if(beat?.kind==='telescope')angle=sin(PI*beat.progress*2)*.065
     if(beat?.kind==='feather')angle=sin(PI*beat.progress*2)*.08
     if(beat?.kind==='cog')y+=sin(PI*beat.progress)*5
     if(beat?.kind==='bubble')y-=sin(PI*beat.progress)*4
     p.captionY=y
     c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(1,stretch);c.translate(-p.x,-p.y)
     smith(p.e,x,y,p.s,p.moving,p.e.agent===focus&&focus>=0,p.dir)
     c.restore()
     idleDecoration(beat,x,y,p.s)
     if(p.e.agent>=0){
       const number=String(p.e.agent+1).padStart(2,'0')
       const x=p.x-29,y=(p.captionY??p.y)-20
       c.save();c.textAlign='center';c.textBaseline='middle'
       dot(x,y,12,'#1b1211',11);dot(x,y,10,lensColor(p.e.agent),9)
       c.fillStyle='#17101a';c.font='bold 12px system-ui';c.fillText(number,x,y,17)
       c.restore()
     }
   }
   if(view)view.foreground(prop,visible)
   for(const p of visible)if(!p.moving)caption(p,visible,privateView)
   startEffects(moments,visible)
   courierScene(visible)
   for(const {x,y,w,label} of roomHits){
     box(x,y,w,32,'#d4a467')
     box(x+1,y+1,w-2,30,'#22171af5')
     c.fillStyle='#ffdf9e';c.font='600 16px system-ui';c.textAlign='center';c.textBaseline='middle'
     c.fillText(label,x+w/2,y+16,w-12)
   }
   c.restore()
 }
 function paintMedal(canvas,slot){
   if(art[10].naturalWidth===0)return
   canvas.width=canvas.height=96
   canvas.getContext('2d').drawImage(art[10],slot%3*512,floor(slot/3)*512,512,512,0,0,96,96)
 }
 return {enterRoom(n){if(model?.focusedRoom===-1)model.open(n)},overview:()=>{fit();model?.open(-1)},magnify,fit,get zoom(){return zoom},controls,drawLoading,drawStage,paintMedal,reset(){clearCrew();clearEffects();pendingJump=true;pendingOpening=false;t=walkTime=0},ready:()=>art.every(a=>a.complete!==false),valid:()=>art.every(a=>a.naturalWidth!==0)}
}

// Use the replay's own seating rules so a jump lands on visible groups.
export function fileGroupPeak(events){
 const shift=createShift()
 let best=null
 for(let i=0;i<events.length;i++){
   const e=events[i]
   if(!e.fileGroup)continue
   const actors=shift(events,i,e.at)
   const count=planTower(actors,'',e.agent).visible.filter(a=>a.fileGroup&&a.workspaceId===e.workspaceId).length
   if(count>=2&&(!best||count>best.count))best={count,index:i}
   if(count===benches.length)break
 }
 return best
}
