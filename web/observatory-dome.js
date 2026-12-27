// The front of the drum is cut away with the tower. Three concentric
// shutters ride curved rails behind the fixed western half of the dome.
export function buildObservatoryDome({T,scene,mat,mesh,group,cylinder,batch}){
 const {PI,sin,cos,min,max}=Math
 const {steel,brass,copper,gold,iron}=mat
 const radius=8.37,height=7.19,spring=1.075
 const dome=group(scene,0,spring,0)
 const alloy=(color,roughness,metalness)=>{
   const m=mat.copper.clone()
   m.color.set(color).multiplyScalar(1.96)
   m.roughness=roughness;m.metalness=metalness
   m.side=T.DoubleSide
   return m
 }
 // Hints of blue patina against copper standing seams, with darker enamel
 // on the overlapping inner leaves. Shared wear, roughness and normal maps.
 const panels=[alloy(0x255f6d,.88,.47),alloy(0x2d6975,.85,.46),alloy(0x306878,.87,.54)]
 const ribs=alloy(0x8898a4,.6,.69)
 const enamel=alloy(0x1d3b5d,.79,.44)
 const pearl=new T.MeshStandardMaterial({color:0xc9e6ff,emissive:0x8ad6ff,emissiveIntensity:1.06})
 const stud=new T.SphereGeometry(1,8,6)
 function rivet(p,m,at,r){
   const pin=mesh(p,stud,m,...at.toArray())
   pin.scale.setScalar(r)
 }
 function point(a,b,offset){
   const r=(radius+offset)*cos(b)
   return new T.Vector3(r*sin(a),(height+offset)*sin(b),-r*cos(a))
 }
 function arc(p,m,at,r,steps=18){
   const curve=new T.CatmullRomCurve3(Array.from({length:steps+1},(_,i)=>at(i/steps)))
   mesh(p,new T.TubeGeometry(curve,steps,r,7),m)
 }
 function sheet(p,m,start,end,lo,hi,offset){
   const pos=[],uv=[],idx=[],cols=8,rows=5
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const a=start+(end-start)*i/cols,b=lo+(hi-lo)*j/rows
     pos.push(...point(a,b,offset).toArray())
     uv.push(1.9*a,.97*b)
     if(i&&j){
       const v=j*(cols+1)+i
       idx.push(v-cols-2,v-cols-1,v,v-cols-2,v,v-1)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(idx);g.computeVertexNormals()
   mesh(p,g,m)
 }
 const meridian=(p,a,offset,m,width)=>arc(p,m,q=>point(a,q*1.524,offset),width,32)
 const parallel=(p,b,offset,a,z,m,width)=>arc(p,m,q=>point(a+(z-a)*q,b,offset),width)
 const courses=[0,.143,.461,.796,1.144,1.427,1.528]
 function leaf(p,start,end,offset,index){
   for(let j=0;j<courses.length-1;j++){
     const lo=courses[j],hi=courses[j+1]
     const m=j===0||j===4?enamel:panels[(index+j)%3]
     sheet(p,m,start,end,lo,hi,offset)
     parallel(p,lo,offset-.017,start,end,j%2?brass:copper,j===0?.057:.026)
     if(j===0||j===3)parallel(p,lo+.026,offset-.026,start,end,brass,.012)
   }
   for(const a of [start,end]){
     meridian(p,a,offset,iron,.071)
     meridian(p,a,offset-.057,ribs,.041)
     meridian(p,a+.009,offset-.043,brass,.022)
     for(let j=0;j<11;j++)rivet(p,gold,point(a,.064+.126*j,offset-.106),.042)
   }
   const mid=(start+end)/2
   meridian(p,mid,offset-.015,copper,.021)
   for(const j of [1,2,3,4]){
     const a=courses[j]
     rivet(p,brass,point(mid,a,offset-.046),.077)
     rivet(p,pearl,point(mid,a,offset-.107),.035)
   }
 }
 const split=-.171,step=(PI/2-split)/3
 for(let i=0;i<4;i++){
   const w=(PI/2+split)/4
   leaf(dome,split-(i+1)*w,split-i*w,.015,i)
 }
 const shutters=[]
 for(let i=0;i<3;i++){
   const frame=new T.Group()
   const start=split+i*step,offset=.153*(i+1)
   leaf(frame,start-.012,start+step+.008,offset,i+1)
   // Deep brass leading edge, rollers and narrow battens catch the light
   // as each leaf slides onto its larger-radius parking track.
   meridian(frame,start+step,offset-.054,brass,.064)
   for(let j=0;j<5;j++){
     const a=start+step*(j+.5)/5
     rivet(frame,steel,point(a,.03,offset-.097),.097)
   }
   batch(frame)
   frame.userData.dynamic=true
   frame.name='Dome shutter '+(i+1)
   dome.add(frame);shutters.push(frame)
 }
 for(const b of [.016,.064,1.432]){
   parallel(dome,b,-.021,-PI/2,PI/2,iron,.086)
   parallel(dome,b+.012,-.063,-PI/2,PI/2,brass,.038)
 }
 // The roof remains a legible steel cage even when fully open.
 for(const a of [-PI/2,split,.462,1.071,PI/2]){
   meridian(dome,a,-.091,ribs,.068)
   meridian(dome,a-.012,-.12,brass,.024)
   for(let j=0;j<8;j++){
     const b=.092+j*.178
     rivet(dome,brass,point(a,b,-.15),.056)
   }
 }
 parallel(dome,.961,-.084,split,PI/2,ribs,.037)
 parallel(dome,.971,-.101,split,PI/2,brass,.017)
 // The upper pivot carries the shutter tracks and a gilded pole star.
 for(const [y,r,b,h,m] of [[7.33,.68,.84,.188,iron],[7.475,.729,.681,.103,brass],
     [7.613,.426,.677,.186,panels[1]],[7.762,.461,.451,.122,brass],
     [7.946,.171,.422,.264,enamel],[8.121,.188,.175,.104,copper],
     [8.278,.041,.122,.244,gold]]){
   cylinder(dome,m,0,y,0,r,b,h,24)
 }
 rivet(dome,pearl,new T.Vector3(0,8.42,0),.093)
 const fill=new T.PointLight(0x97d7ff,31,9.4)
 fill.position.set(-1.08,4.66,-1.33);dome.add(fill)
 const warm=new T.PointLight(0xffa657,18,6.48)
 warm.position.set(-4.51,3.65,-2.24);dome.add(warm)
 let last,progress=0
 const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
 return function observe(t,observing,snap){
   if(snap||t<last)progress=observing?1:0
   else if(last!=null)progress=max(0,min(1,progress+(t-last)*(observing?1:-1)/2.54))
   last=t
   // Linked leaves telescope into the west housing. Give the objective
   // clearance before raising it, and park it before sealing the last leaf.
   for(const [i,frame] of shutters.entries()){
     const travel=smooth((progress-.065*(2-i))/.87)
     frame.rotation.y=(i+1)*step*travel
   }
   return smooth((progress-.28)/.72)
 }
}
