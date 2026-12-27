import {createTowerBird} from './tower-birds.js'

const owlFlightSeconds=2.8,owlLandingSeconds=.65
const birdSmooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}

// A forward launch clears the perch before climbing out through the open front.
// The tangent supplies heading and pitch; curvature supplies the banking angle.
export function owlFlight(perch,index,progress,inbound=false){
 const [x,y,z,home]=perch,side=x<0?1:-1
 const p0=[x,y,z],p1=[x+Math.sin(home)*1.4,y+.5,z+Math.cos(home)*1.4]
 const p2=[x+(side*(index===1?10:8)-x)*.4,y+.9,Math.max(z+3,5)]
 const p3=[side*(index===1?10:8),y+2,10]
 const u=Math.max(0,Math.min(1,inbound?1-progress:progress)),q=u*u*(2-u),v=1-q
 const position=p0.map((n,i)=>v*v*v*n+3*v*v*q*p1[i]+3*v*q*q*p2[i]+q*q*q*p3[i])
 const tangent=p0.map((n,i)=>3*v*v*(p1[i]-n)+6*v*q*(p2[i]-p1[i])+3*q*q*(p3[i]-p2[i]))
 const curve=p0.map((n,i)=>6*v*(p2[i]-2*p1[i]+n)+6*q*(p3[i]-2*p2[i]+p1[i]))
 const rate=u*(4-3*u)/owlFlightSeconds,direction=inbound?-1:1
 const horizontal=Math.hypot(tangent[0],tangent[2])
 const speed=Math.hypot(...tangent)*rate
 const turn=(tangent[2]*curve[0]-tangent[0]*curve[2])/(horizontal*horizontal)*rate*direction
 const flight=birdSmooth(0,.16,u)
 const glide=birdSmooth(.2,.34,u)*(1-birdSmooth(.64,.8,u))
 return {position,yaw:Math.atan2(tangent[0]*direction,tangent[2]*direction),
   pitch:-Math.atan2(tangent[1]*direction,horizontal)*flight,
   bank:Math.max(-.38,Math.min(.38,-Math.atan2(speed*turn,9.81)))*flight,
   flight,effort:1-.88*glide,brake:inbound?1-birdSmooth(.03,.28,u):0}
}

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
 function fly(slot,t,progress,inbound,phoenix){
   const [x,y,z,home]=room.perches[slot]
   const bird=birdAt(slot,phoenix),root=bird.root
   if(!phoenix){
     const pose=owlFlight(room.perches[slot],index,progress,inbound)
     root.visible=true
     root.position.set(...pose.position)
     root.rotation.set(pose.pitch,pose.yaw,pose.bank,'YXZ')
     bird.pose(t+slot*.73,pose.flight,{effort:pose.effort,brake:pose.brake})
     return
   }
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
   if(current&&['send','deliver','delegate','dispatch'].includes(current.kind)&&kind!=='phoenix'&&
     t-current.start<(current.kind==='deliver'?2*owlFlightSeconds+owlLandingSeconds:owlFlightSeconds))return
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
       const duration=phoenix?2.15:owlFlightSeconds
       if(age<0||actor&&actor.e.agent!==agent)events.delete(slot)
       else if(kind==='fizzle'||kind==='bloom'){
         if(age<1.43)sparks(slot,kind,age/1.43)
         else events.delete(slot)
       }else if(age<duration){
         if(phoenix)sparks(slot,kind,age/duration)
         fly(slot,t,age/duration,mail,phoenix)
         if(!phoenix)continue
       }else if(mail&&age<duration+owlLandingSeconds){
         // Touch down facing the approach, then turn on the perch before settling.
         const bird=birdAt(slot),turn=birdSmooth(0,owlLandingSeconds,age-duration)
         bird.root.visible=true
         bird.root.position.set(x,y,z)
         bird.root.rotation.set(0,yaw+PI*(1-turn),0)
         bird.pose(t+slot*.73)
         continue
       }else if(mail&&!waiting&&age<duration*2+owlLandingSeconds){
         fly(slot,t,(age-duration-owlLandingSeconds)/duration,false,false)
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
