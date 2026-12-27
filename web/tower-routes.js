import {towerOpenings} from './tower-camera.js'

// Measure metres along the walkable centreline, including the elevation of
// each stair tread. The same line is traversed in reverse on departure.
export function stationPath(nodes){
 const lengths=[0]
 for(let i=1;i<nodes.length;i++){
   const [x,y,z]=nodes[i],a=nodes[i-1]
   lengths.push(lengths[i-1]+Math.hypot(x-a[0],y-a[1],z-a[2]))
 }
 const length=lengths.at(-1)
 function at(distance){
   if(distance<=0)return nodes[0]
   if(distance>=length)return nodes.at(-1)
   const i=lengths.findIndex(d=>d>distance),a=nodes[i-1]
   const u=(distance-lengths[i-1])/(lengths[i]-lengths[i-1])
   return nodes[i].map((b,k)=>a[k]+(b-a[k])*u)
 }
 function sample(distance,outbound,facing){
   const a=at(distance-.26),b=at(distance+.26)
   const turn=Math.atan2(b[0]-a[0],b[2]-a[2])+(outbound?Math.PI:0)
   const u=Math.min(1,Math.max(0,(length-distance)/.54))
   const yaw=facing+Math.atan2(Math.sin(turn-facing),Math.cos(turn-facing))*u*u*(3-2*u)
   return {position:at(distance),yaw}
 }
 return {length,sample}
}

// A change of assignment does not teleport a worker to the new room. The
// old bench stays reserved until the worker reaches the door. Only the most
// recent destination matters if another action arrives along the way.
export function createRoomTraffic(paths){
 const present=new Map(),doors=[0,0,0,0],away=new Map()
 const side=room=>Math.sign(towerOpenings[room][0])
 const end=2.14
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
     const distance=elapsed*actor.speed
     actor.distance=Math.min(path.length,actor.distance+(outbound?-distance:distance))
     if(outbound&&actor.distance<=0){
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
     const dx=direction*2.84*(clock-journey.last)
     journey.last=clock
     journey.x=Math.max(-end,Math.min(end,journey.x+dx))
     if(journey.x===direction*end){
       if(clock>=journey.ready)away.delete(id)
     }else{
       // Commit to a span on first emergence. Later changes of floor or
       // direction use the stairs only after the walker reaches a turret.
       journey.lower??=journey.from>=2&&destination.room>=2
       crossings.push({x:journey.x,direction,lower:journey.lower,e:destination.e})
     }
   }
   for(const [id,destination] of needed){
     const {room,slot}=destination
     if(present.has(id)||away.has(id)||occupied.has(room*5+slot))continue
     occupied.add(room*5+slot)
     const path=paths[room][slot]
     const seated=instant||reset&&!opening
     const start=seated?clock:Math.max(clock,doors[room])
     if(!seated)doors[room]=start+.46
     present.set(id,{...destination,path,start,distance:seated?path.length:0,
       speed:Math.min(4.1,Math.max(2.58,path.length/4.5)),outbound:false})
   }
   for(const a of present.values()){
     if(a.start>clock)continue
     result[a.room].push({e:a.e,slot:a.slot,distance:a.distance,outbound:a.outbound,
       moving:a.outbound||a.distance<a.path.length})
   }
   return {rooms:result,crossings}
 }
}
