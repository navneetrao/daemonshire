// The wall bays, stair well and floor share a world-space stone scale.
export function buildHall(kit){
 const {T,mat,scene,mesh,box,stone,cylinder,group,rod,random}=kit
 const {PI,sin,cos}=Math
 const vec=(...args)=>new T.Vector3(...args)
 const masonry=()=>random()<.18?mat.darkstone:mat.stone
 const hall=group(scene)
 const shaftX=-5.72,shaftZ=4.67,radius=2.24
 const floor=new T.Shape()
 floor.moveTo(-8.39,-12);floor.lineTo(8,-12);floor.lineTo(8,5.1);floor.lineTo(-8.39,5.1);floor.closePath()
 const hole=new T.Path()
 hole.absarc(shaftX,-shaftZ,radius,0,2*PI,true)
 floor.holes.push(hole)
 const tiles=new T.ShapeGeometry(floor,48)
 const {position,uv}=tiles.attributes
 for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/5.5,position.getY(i)/5.5)
 const pavement=mesh(hall,tiles,mat.floor)
 pavement.rotation.x=-PI/2;pavement.castShadow=false

 // A continuous spiral disappearing below the open lip of the floor.
 const stair=group(hall,shaftX,0,shaftZ)
 function sector(inner,outer,a,b,y,h,m){
   const shape=new T.Shape()
   shape.absarc(0,0,outer,a,b,false)
   shape.absarc(0,0,inner,b,a,true)
   shape.closePath()
   const g=new T.ExtrudeGeometry(shape,{depth:h,steps:1,curveSegments:24,bevelEnabled:true,bevelSegments:1,bevelThickness:.012,bevelSize:.012})
   const obj=mesh(stair,g,m,0,y-h,0)
   obj.rotation.x=-PI/2
   return obj
 }
 const polar=(r,a,y)=>vec(r*cos(a),y,-r*sin(a))
 for(let i=0;i<38;i++){
   const a=PI*.91-i*.22
   sector(.4,2.24,a-.214,a,-.13-i*.164,.18,mat.stone)
 }
 cylinder(stair,mat.darkstone,0,-3,0,.445,.55,6.1,24)
 for(let i=0;i<29;i++){
   const a=i*PI*2/29,b=(i+1)*PI*2/29
   sector(radius,radius+.14,a,b,-.035,4.8,mat.darkstone)
   if(i>=10&&i<=14)continue
   sector(radius-.06,radius+.21,a+.006,b-.006,.105,.22,mat.trim)
   const base=polar(radius+.065,a,.08),tip=polar(radius+.065,a,.97)
   rod(stair,mat.iron,base,tip,i%3===0?.049:.023)
   if(i%3===0){
     cylinder(stair,mat.brass,tip.x,.87,tip.z,.075,.077,.07,8)
     cylinder(stair,mat.iron,tip.x,1.015,tip.z,.011,.098,.13,6)
   }
   for(const [y,r] of [[.94,.052],[.26,.026]])rod(stair,mat.iron,polar(radius+.065,a,y),polar(radius+.065,b,y),r)
   rod(stair,mat.brass,polar(radius+.065,a,.979),polar(radius+.065,b,.979),.018,8)
 }
 const lamp=new T.PointLight(0xff8225,10,4)
 lamp.position.set(shaftX+.62,-.48,shaftZ-.24);hall.add(lamp)
 // A caged lamp throws amber light back up the stair shaft.
 const cage=group(stair,1.64,.16,-1.62)
 const glass=new T.MeshStandardMaterial({color:0xffba52,emissive:0xff922e,emissiveIntensity:3.5})
 cylinder(cage,mat.iron,0,.19,0,.037,.065,.46,8)
 cylinder(cage,mat.brass,0,.4,0,.166,.14,.066,8)
 cylinder(cage,glass,0,.585,0,.105,.135,.32,8)
 cylinder(cage,mat.iron,0,.79,0,.06,.191,.132,8)
 cylinder(cage,mat.brass,0,.88,0,.026,.03,.076,8)
 for(let i=0;i<8;i++){
   const a=i*PI/4
   rod(cage,mat.iron,polar(.149,a,.41),polar(.126,a,.746),.011,6)
 }
 const poolLight=new T.PointLight(0xff923a,2.65,2.9)
 cage.add(poolLight);poolLight.position.set(.1,.54,-.15)
 // Thick raised hearth and three uneven dressed-stone steps.
 box(hall,mat.darkstone,-5,.23,-3.38,6.32,.5,3.43)
 for(let row=0;row<4;row++)for(let col=0;col<6;col++)
   stone(hall,mat.trim,-7.61+col*1.047,.44,-4.675+row*.856,1.045,.16,.858)
 for(let s=0;s<3;s++){
   const y=(3-s)*.13
   for(let i=0;i<6;i++)stone(hall,mat.trim,-7.61+1.047*i,y/2,-1.475+s*.34,1.045,y,.385)
   const run=(3.715+s*.34)/4
   for(let i=0;i<4;i++)stone(hall,mat.trim,-1.693+s*.32,y/2,-5+(i+.5)*run,.33,y,run)
 }
 function wall(parent,left,right,height,z){
   const h=.493
   box(parent,mat.black,(left+right)/2,height/2,z-.183,right-left,height,.18)
   for(let j=0;j<height/h;j++){
     let x=left
     while(x<right-.01){
       let w=.73+random()*.58
       if(x===left&&j%2===1)w*=.63
       if(right-x-w<.45)w=right-x
       stone(parent,masonry(),x+w/2,(j+.5)*h,z+random()*.033,w,h,.4+random()*.045)
       x+=w
     }
   }
 }
 wall(hall,-10,.38,8.1,-5.1)
 const west=group(hall,-8.36,0,-.2);west.rotation.y=PI/2
 wall(west,-6,5.32,8,0)
 // The mullions cast real streaks of light on the flagstones.
 function pier(p,x){
   for(let k=0;k<13;k++)stone(p,mat.stone,x,k*.55+.275,0,.54,.55,.79)
   for(const [y,w,h] of [[.15,.84,.3],[.36,.74,.14],[.91,.67,.13],[3.33,.69,.17],[3.48,.81,.15],[5.24,.78,.2]])
     stone(p,mat.trim,x,y,0,w,h,w+.2)
   for(const side of [-1,1]){
     cylinder(p,mat.trim,x+side*.163,2.08,.388,.081,.104,2.39,8)
     cylinder(p,mat.darkstone,x+side*.163,3.27,.388,.143,.089,.16,8)
   }
 }
 function arch(p,x,r,barred){
   const sill=barred?.93:.49
   for(let k=0;k<2;k++)stone(p,mat.darkstone,x,(k+.5)*sill/2,0,r*2,sill/2,.58)
   stone(p,mat.trim,x,sill+.015,0,r*2+.04,.153,.765)
   const spring=3.48,inner=r-.235
   const profile=(a,rad)=>[x+cos(a)*rad,spring+sin(a)*rad*1.32]
   // Fill the spandrel above the arch all the way up to the ceiling.
   const archWall=new T.Shape()
   archWall.moveTo(x-r,7);archWall.lineTo(x+r,7);archWall.lineTo(x+r,spring)
   for(let i=0;i<=18;i++)archWall.lineTo(...profile(i*PI/18,inner+.16))
   archWall.lineTo(x-r,spring);archWall.closePath()
   mesh(p,new T.ExtrudeGeometry(archWall,{depth:.42,bevelEnabled:false}),mat.darkstone,0,0,-.29)
   for(let i=0;i<13;i++){
     const wedge=new T.Shape(),a=i*PI/13+.004,b=(i+1)*PI/13-.004
     const size=i===6?.47:.36
     wedge.moveTo(...profile(a,inner))
     wedge.lineTo(...profile(b,inner));wedge.lineTo(...profile(b,inner+size))
     wedge.lineTo(...profile(a,inner+size));wedge.closePath()
     const geo=new T.ExtrudeGeometry(wedge,{steps:1,depth:.66,bevelThickness:.02,bevelSize:.017,bevelSegments:1})
     mesh(p,geo,i===6?mat.trim:mat.stone,0,0,-.31)
   }
   if(!barred)return
   for(const side of [-1,1]){
     const col=x+side*inner*.5
     const pts=[vec(col-inner*.47,sill,.042),vec(col-inner*.47,3.3,.042),
      vec(col-inner*.32,3.77,.042),vec(col,4.17,.042),vec(col+inner*.32,3.77,.042),
      vec(col+inner*.47,3.3,.042),vec(col+inner*.47,sill,.042)]
     for(let i=1;i<pts.length;i++)rod(p,mat.iron,pts[i-1],pts[i],.043,8)
     rod(p,mat.iron,vec(col,sill,0),vec(col,4.12,0),.018,6)
   }
   for(const y of [1.55,2.45,3.32])box(p,mat.iron,x,y,0,r*2,.038,.058)
   const rose=mesh(p,new T.TorusGeometry(.211,.039,7,18),mat.iron,x,4.32,.04)
   rose.scale.y=1.22
   for(const s of [-1,1])rod(p,mat.iron,vec(x+s*.21,4.32,.04),vec(x+s*.45,4.15,.04),.026,7)
   rod(p,mat.iron,vec(x,4.56,.04),vec(x,4.99,.04),.031,7)
 }
 const north=group(hall,.21,0,-5),east=group(hall,7.92,0,-5)
 east.rotation.y=-PI/2
 for(const [wall,span,count] of [[north,2.57,3],[east,3.72,4]]){
   for(let i=0;i<count;i++){
     pier(wall,i*span)
     arch(wall,(i+.5)*span,span*.5,wall===north)
   }
   pier(wall,span*count)
   box(wall,mat.darkstone,span*count/2,7.32,0,span*count,2.7,.67)
 }
 // Counterweight pipes and brackets on the soot-dark wall.
 for(const [x,r] of [[-.52,.108],[-.87,.068],[-7.46,.12],[-7.13,.056]]){
   cylinder(hall,mat.copper,x,3.5,-4.63,r,r,6.8,12)
   for(let i=0;i<6;i++){
     cylinder(hall,mat.iron,x,.7+i*1.13,-4.63,r*1.3,r*1.3,.098)
     cylinder(hall,mat.brass,x,.73+i*1.13,-4.63,r*1.32,r*1.32,.016)
   }
 }
 for(const x of [-7.8,-.11])pier(group(hall,0,0,-4.89),x)
 // Scattered clinker, chips and coarse grit accumulate outside footpaths.
 const chip=new T.DodecahedronGeometry(1,0)
 for(let i=0;i<370;i++){
   const [cx,cz,sw,sd]=[[-.32,.91,.96,.72],[5.4,2.55,1.37,2.78],[-3.46,-.52,2.24,.4],[3.2,-4.17,2.66,1.16],[-5,3.96,2.6,2.62]][i%5]
   const a=random()*PI*2,f=.65+random()*.56
   const x=cx+cos(a)*sw*f,z=cz+sin(a)*sd*f
   if(z<-4.91||Math.hypot(x-shaftX,z-shaftZ)<radius)continue
   const s=.009+.061*random()**2
   const flake=mesh(hall,chip,random()<.38?mat.trim:mat.darkstone,x,.005,z)
   flake.rotation.y=a;flake.scale.set(s*1.61,s*.49,s)
 }
}
