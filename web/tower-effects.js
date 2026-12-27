import {createTowerBird} from './tower-birds.js'

// All positions, including the tiny reward effects, live in the hall. The
// normal depth test hides them behind railings, machinery and each other.
export function createRoomEffects({T,scene},room,index){
 const {sin,cos,PI,min,max}=Math
 const birds=[],firebirds=[],bursts=[],events=new Map()
 let revision=0
 function birdAt(slot,phoenix=false){
   const flock=phoenix?firebirds:birds
   if(!flock[slot]){
     const bird=createTowerBird(T,phoenix)
     scene.add(bird.root)
     flock[slot]=bird
   }
   return flock[slot]
 }
 function burstAt(slot){
   if(!bursts[slot]){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.BufferAttribute(new Float32Array(32*3),3))
     const m=new T.PointsMaterial({size:.062,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
     const puff=new T.Points(g,m)
     puff.frustumCulled=false
     scene.add(puff)
     bursts[slot]=puff
   }
   return bursts[slot]
 }
 function sparks(slot,kind,u){
   const puff=burstAt(slot),pos=puff.geometry.attributes.position
   const [x,y,z]=room.routes[slot].at(-1)
   const rise=kind==='phoenix',bad=kind==='fizzle'
   puff.position.set(x,y+1.01,z);puff.visible=true
   puff.material.color.setHex(bad?0xf64217:rise?0xff9c2a:0x7bffb7).multiplyScalar(3)
   puff.material.opacity=(1-u)**1.45
   for(let i=0;i<pos.count;i++){
     const a=i*2.4,r=(.42+i%5*.22)*u
     const h=(1.6+i%6*.38)*u-(bad?3.4:1.44)*u*u
     pos.setXYZ(i,cos(a)*r,max(-.94,h)+(rise?2.6*u:0),sin(a)*r)
   }
   pos.needsUpdate=true
 }
 // Take off vertically for clearance, then bank out over the open lip
 // of the cutaway. Inbound mail follows the same arc back to its perch.
 function fly(slot,t,progress,inbound,phoenix){
   const [x,y,z,home]=room.perches[slot]
   const bird=birdAt(slot,phoenix),root=bird.root
   const u=inbound?1-progress:progress
   const side=x<0?1:-1,limit=index===1?10:8
   const far=side*(phoenix?3.9:limit)
   const lift=1-(1-u)**3,reach=u*u,arc=sin(u*PI)
   const tilt=min(1,u*6),flap=min(1,u*9)
   const dx=2*(far-x)*u+side*1.45*PI*cos(u*PI)
   const dz=2*(6-z)*u+1.4*PI*cos(u*PI)
   const heading=Math.atan2(dx,dz)+(inbound?PI:0)
   const angle=Math.atan2(sin(heading-home),cos(heading-home))
   root.visible=true
   root.position.set(x+(far-x)*reach+side*1.45*arc,
     y+(phoenix?6.3:4.7)*lift+.61*arc+.062*sin(t*13)*flap,z+(6-z)*reach+1.4*arc)
   root.rotation.set((inbound?.14:-.22)*arc,home+angle*tilt,side*.24*arc,'YXZ')
   bird.pose(t+slot*.73,flap)
 }
 function cue(t,slot,kind,agent){
   const current=events.get(slot)
   if(current?.kind==='phoenix'&&t-current.start<1.8)return
   if(current?.kind===kind&&t-current.start<.7)return
   if(!current&&events.size>=3&&kind!=='phoenix')return
   events.set(slot,{kind,start:t,agent})
   revision++
 }
 function clear(){
   events.clear();revision++
   for(const bird of [...birds,...firebirds])if(bird)bird.root.visible=false
   for(const puff of bursts)if(puff)puff.visible=false
 }
 function update(t,occupants,hit){
   for(const [slot,[x,y,z,yaw]] of room.perches.entries()){
     const actor=occupants.find(p=>p.slot===slot)
     const waiting=actor&&!actor.moving&&actor.e.waiting
     const ev=events.get(slot)
     if(birds[slot])birds[slot].root.visible=false
     if(firebirds[slot])firebirds[slot].root.visible=false
     if(bursts[slot])bursts[slot].visible=false
     if(ev){
       const {start,kind,agent}=ev,age=t-start
       const phoenix=kind==='phoenix',mail=kind==='deliver'
       const duration=phoenix?2.15:1.64
       if(age<0||actor&&actor.e.agent!==agent)events.delete(slot)
       else if(kind==='fizzle'||kind==='bloom'){
         if(age<1.43)sparks(slot,kind,age/1.43)
         else events.delete(slot)
       }else if(age<duration){
         if(phoenix)sparks(slot,kind,age/duration)
         fly(slot,t,age/duration,mail,phoenix)
         if(!phoenix)continue
       }else if(mail&&!waiting&&age<duration*2+.46){
         fly(slot,t,max(0,(age-duration-.46)/duration),false,false)
         continue
       }else events.delete(slot)
     }
     if(waiting){
       const bird=birdAt(slot)
       bird.root.visible=true
       bird.root.position.set(x,y,z)
       bird.root.rotation.set(0,yaw,0)
       bird.pose(t+slot*.73)
       hit(slot,actor.e,x,y,z)
     }
   }
 }
 return {update,cue,clear,get revision(){return revision}}
}
