import {towerOpenings} from './tower-camera.js'
import {walkingCycle} from './forge-workers.js'

// Bake one centreline in metres for the body and both planted feet.
// Round flat corners inside the adjoining spans, retaining every stair
// tread, landing elevation and the exact approach to the workstation.
export function stationPath(nodes){
 const pace=2.15,points=[nodes[0]],lengths=[0],speeds=[pace],times=[0]
 const steps=[0]
 // A boot lands on every authored tread. Divide the flat runs between
 // flights into near-equal steps, so no tiny catch-up step is needed.
 function stepTo(end){
   const start=steps.at(-1),run=end-start
   if(run<1e-8)return
   const count=Math.max(1,Math.round(run*2/walkingCycle))
   for(let i=1;i<=count;i++)steps.push(i===count?end:start+run*i/count)
 }
 const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
 const mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u)
 function line(to,limit=pace){
   const from=points.at(-1),span=gap(from,to),start=lengths.at(-1)
   if(span<1e-8)return
   const rise=Math.abs(to[1]-from[1]),grade=rise/span
   // Short changes of level are individual stairs. Longer inclines and
   // the small lip of the causeway keep the ordinary walking rhythm.
   const tread=rise>=.09&&span<.55
   if(tread){stepTo(start);steps.push(start+span)}
   const speed=Math.min(limit,tread?span/.32:pace-.6*Math.min(1,grade/.4))
   speeds[speeds.length-1]=Math.min(speeds.at(-1),speed)
   const divisions=Math.max(2,Math.ceil(span/.24))
   for(let i=1;i<=divisions;i++){
     points.push(i===divisions?to:mix(from,to,i/divisions))
     lengths.push(start+span*i/divisions)
     speeds.push(speed)
   }
 }
 for(let i=1;i<nodes.length-1;i++){
   const a=nodes[i-1],b=nodes[i],c=nodes[i+1]
   const before=gap(a,b),after=gap(b,c),cut=Math.min(.46,.4*before,.4*after)
   if(!cut||a[1]!==b[1]||b[1]!==c[1]){line(b);continue}
   const start=mix(b,a,cut/before),end=mix(b,c,cut/after)
   const bend=1-gap(start,end)/(2*cut)
   if(bend<.001){line(b);continue}
   line(start)
   for(let j=1;j<=6;j++){
     const u=j/6
     line(mix(mix(start,b,u),mix(b,end,u),u),pace-Math.min(.65,bend*1.8))
   }
 }
 line(nodes.at(-1))
 const last=points.length-1,length=lengths[last]
 stepTo(length)
 // Limit acceleration in each direction so a worker slows down before
 // stairs and sharp turns. Integrating each span analytically also gives
 // the same position at a given time at any rendering cadence.
 speeds[0]=speeds[last]=0
 const acceleration=5
 function limit(i,j){
   const ds=Math.abs(lengths[i]-lengths[j])
   speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[j]**2+2*acceleration*ds))
 }
 for(let i=1;i<=last;i++)limit(i,i-1)
 for(let i=last-1;i>=0;i--)limit(i,i+1)
 for(let i=1;i<=last;i++)
   times.push(times[i-1]+2*(lengths[i]-lengths[i-1])/(speeds[i-1]+speeds[i]))
 // The bottom of the Forge spiral is behind solid masonry. Compress that
 // part of the clock only, returning to normal pace before the cap can
 // appear above the stairwell. Keep the entire route for foot sampling.
 const entrance=points.findIndex(p=>p[1]>=-2.6)
 const hidden=entrance>0?times[entrance]:0,lead=Math.min(.6,hidden)
 const duration=times[last]-hidden+lead
 function span(values,x){
   let lo=0,hi=values.length-1
   while(lo+1<hi){
     const mid=(lo+hi)>>1
     if(values[mid]<x)lo=mid
     else hi=mid
   }
   return lo
 }
 function distanceAt(time){
   if(time<=0)return 0
   if(time>=duration)return length
   if(hidden>lead)time+=(hidden-lead)*smooth(Math.min(1,time/lead))
   const i=span(times,time),dt=time-times[i]
   const rate=(speeds[i+1]-speeds[i])/(times[i+1]-times[i])
   return lengths[i]+dt*(speeds[i]+.5*dt*rate)
 }
 function at(distance){
   if(distance<=0)return points[0]
   if(distance>=length)return points[last]
   const i=span(lengths,distance)
   return mix(points[i],points[i+1],(distance-lengths[i])/(lengths[i+1]-lengths[i]))
 }
 function heading(d){
   const a=at(d-.38),b=at(d+.38)
   return Math.atan2(b[0]-a[0],b[2]-a[2])
 }
 // Unwrap once along the whole path, starting at the bench. This keeps
 // both consecutive footholds on the same turn even across the pi seam.
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
 const bearings=lengths.map(heading),endYaw=bearings[last]
 for(let i=last-1;i>=0;i--)
   bearings[i]=bearings[i+1]+wrap(bearings[i]-bearings[i+1])
 const smooth=u=>u*u*(3-2*u)
 function sample(distance,outbound,facing,turn=0){
   const d=Math.max(0,Math.min(length,distance))
   // Choose the side of the final turn once, even if the approach
   // crosses the +/- pi seam while looking ahead around the last corner.
   const arrival=wrap(endYaw-facing),side=arrival>0?-1:1
   const i=span(lengths,d)
   const bearing=bearings[i]+wrap(heading(d)-bearings[i])
   const angle=arrival+bearing-endYaw+side*((outbound?Math.PI:0)+turn)
   const yaw=facing+angle*smooth(Math.sqrt(Math.min(1,(length-d)/.86)))
   const stride=smooth(Math.sqrt(Math.min(1,d/.45,(length-d)/.45)))*Math.abs(Math.cos(turn))
   return {position:at(d),yaw,stride}
 }
 function gait(distance,outbound,facing,turn=0){
   const {position,yaw,stride}=sample(distance,outbound,facing,turn)
   // Change the lead foot halfway through a U-turn, with the feet together.
   const reverse=outbound!==(Math.cos(turn)<0),sign=reverse?-1:1
   const i=span(steps,distance)
   const progress=i+(distance-steps[i])/(steps[i+1]-steps[i])
   const u=Math.max(0,1-(length-distance)/.36)
   const route={
     foot(index){
       const n=Math.max(0,Math.min(steps.length-1,sign*index))
       return sample(steps[n],reverse,facing)
     }
   }
   return {position,yaw,stridePhase:sign*progress*Math.PI,strideWeight:stride,benchBlend:smooth(u),route}
 }
 return {length,duration,distanceAt,sample,gait}
}

// A change of assignment does not teleport a worker to the new room. The
// old bench stays reserved until the worker reaches the door. Only the most
// recent destination matters if another action arrives along the way.
export function createRoomTraffic(paths){
 const present=new Map(),doors=[0,0,0,0],away=new Map()
 const side=room=>Math.sign(towerOpenings[room][0])
 const end=2.14
 // A U-turn takes .38 s. Integrate the component of the walk along the
 // path while turning, so the feet brake to a stop and then push off.
 // An interrupted turn resumes from the current heading.
 function step(actor,direction,dt){
   const target=direction>0?0:Math.PI
   const from=actor.angle??target
   const rate=Math.sign(target-from)*Math.PI/.38
   const duration=rate?(target-from)/rate:0
   actor.angle=dt>=duration?target:from+rate*dt
   actor.turn=actor.angle-target
   const turning=rate?(Math.sin(actor.angle)-Math.sin(from))/rate:0
   return turning+direction*Math.max(0,dt-duration)
 }
 let last
 return function advance(wanted,{clock,instant,jump,opening,hidden=[]}){
   const reset=last==null||jump||instant||clock<last
   const dt=reset?0:clock-last
   last=clock
   if(reset){present.clear();away.clear();doors.fill(0)}
   const needed=new Map(),result=paths.map(()=>[]),occupied=new Set(),crossings=[]
   for(const [room,list] of wanted.entries()){
     if(!paths[room])continue
     for(const {slot,e} of list)needed.set(e.agent,{room,slot,e})
   }
   // Grouping and provider filters should never leave a second copy of a
   // hidden session in a room. Ordinary ended sessions walk out normally.
   for(const list of hidden)for(const e of list)present.delete(e.agent)
   for(const [id,actor] of present){
     const {room,slot,path}=actor,destination=needed.get(id)
     const outbound=room!==destination?.room||slot!==destination?.slot
     if(!outbound)actor.e=destination.e
     actor.outbound=outbound
     const elapsed=Math.min(dt,Math.max(0,clock-actor.start))
     // The seated pose already faces the bench. Its departure turn is
     // part of the last metre of the path, not a mid-stride reversal.
     if(actor.progress===path.duration)actor.angle=undefined
     const delta=step(actor,outbound?-1:1,elapsed)
     actor.progress=Math.max(0,Math.min(path.duration,actor.progress+delta))
     if(outbound&&actor.progress<=0){
       present.delete(id)
       if(destination)away.set(id,{from:room,x:side(room)*end,last:clock,ready:clock+.17})
       continue
     }
     occupied.add(room*5+slot)
   }
   // The stair landings are hidden inside the two turrets. Walkers bound
   // for the opposite tower emerge behind one lantern and duck behind the
   // other. A new destination can turn them back mid-crossing.
   for(const [id,journey] of away){
     const destination=needed.get(id)
     if(!destination){away.delete(id);continue}
     const direction=side(destination.room)
     const dx=1.8*step(journey,direction,clock-journey.last)
     journey.last=clock
     journey.x=Math.max(-end,Math.min(end,journey.x+dx))
     if(journey.x===direction*end){
       journey.angle=undefined
       if(clock>=journey.ready)away.delete(id)
     }else{
       // Commit to a span on first emergence. Later changes of floor or
       // direction use the stairs only after the walker reaches a turret.
       journey.lower??=journey.from>=2&&destination.room>=2
       crossings.push({x:journey.x,direction,turn:-journey.turn||0,lower:journey.lower,e:destination.e})
     }
   }
   for(const [id,destination] of needed){
     const {room,slot}=destination
     if(present.has(id)||away.has(id)||occupied.has(room*5+slot))continue
     occupied.add(room*5+slot)
     const path=paths[room][slot]
     const seated=instant||reset&&!opening
     const start=seated?clock:Math.max(clock,doors[room])
     if(!seated)doors[room]=start+.62
     present.set(id,{...destination,path,start,progress:seated?path.duration:0,turn:0,outbound:false})
   }
   for(const a of present.values()){
     if(a.start>clock)continue
     result[a.room].push({e:a.e,slot:a.slot,distance:a.path.distanceAt(a.progress),outbound:a.outbound,
       turn:a.turn,moving:a.outbound||a.progress<a.path.duration})
   }
   return {rooms:result,crossings}
 }
}
