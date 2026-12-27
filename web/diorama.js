import {drawInterior} from './interiors.js'
// Orthographic cutaway. The room paintings meet their floor planes at y=215.
// World units match the original room layout. Down is +y, toward us is +z.
export function towerCamera(yaw,pitch){
 const {sin,cos}=Math,ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch)
 function point(x,y,z){
  const dx=x-600,dz=z-155
  return [600+ca*dx-sa*dz,380+(y-380+65)*cb/.91+(sa*dx+ca*dz)*sb]
 }
 function wall(x,y){return point(x,y,0)}
 function floor(x,y,b){return point(x,b+215,(y-b-215)*310/135)}
 return {point,wall,floor,yaw,pitch}
}
export function createCutaway(c,rooms,art,selector){
 const {sin,cos,PI,min,max}=Math
 const clamp=(n,lo,hi)=>min(hi,max(lo,n))
 let camera=towerCamera(-.135,.395),selected=-1,enabled=true
 let bounds=[],medals=[],time=0,frame,transition
 const animate=typeof globalThis.matchMedia==='function'&&!globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
 const materials=[
  ['#321b19','#6b3421','#984b26','#e1934d','#572519'],
  ['#2a1b23','#69482e','#ca843c','#ffdf86','#8b491a'],
  ['#110f1a','#231928','#463036','#765045','#342331']
 ]
 const hues=['#80ccff','#ffb054','#ff8024','#86ff83']
 const point=(...p)=>camera.point(...p)
 function polygon(ps,fill){
  c.beginPath()
  for(let i=0;i<ps.length;i++)i?c.lineTo(...ps[i]):c.moveTo(...ps[i])
  c.closePath();c.fillStyle=fill;c.fill()
 }
 function line(a,b,w,color){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=color;c.stroke()
 }
 function glow([x,y],r,color,stretch=1){
  c.save();c.translate(x,y);c.scale(1,stretch)
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
 }
 function circle([x,y],r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
 }
 function bolt([x,y],s=1){
  circle([x,y],3.1*s,'#291418');circle([x,y-.4*s],2.35*s,'#ba7534')
  circle([x-.58*s,y-1.13*s],1.09*s,'#ffe29b')
 }
 // Three visible faces with separate edge lights. All trim, posts and
 // balconies share one camera with the floor and the worker positions.
 function beam(x,y,z,w,h,d,m=0){
  const [dark,side,mid,lit,foot]=materials[m]
  const A=point(x,y,z),B=point(x+w,y,z),C=point(x+w,y,z+d),D=point(x,y,z+d)
  const E=point(x,y+h,z+d),F=point(x+w,y+h,z+d)
  const X=camera.yaw>0?x+w:x
  polygon([point(X,y,z),point(X,y+h,z),point(X,y+h,z+d),point(X,y,z+d)],side)
  const g=c.createLinearGradient(D[0],D[1],E[0],E[1])
  g.addColorStop(0,mid);g.addColorStop(.36,side);g.addColorStop(1,dark)
  polygon([D,C,F,E],g);polygon([A,B,C,D],mid)
  if(w>90){
   const wash=c.createLinearGradient(...D,...C)
   wash.addColorStop(0,'#17091366');wash.addColorStop(.29,'#ffc45d2e')
   wash.addColorStop(.61,'#40192452');wash.addColorStop(.86,'#ffd57130');wash.addColorStop(1,'#210b1886')
   polygon([A,B,C,D],wash);polygon([D,C,F,E],wash)
   for(let i=0;i<8;i++){
    const start=(.317*i)%1
    const grain=t=>point(x+w*t,y+h*(.55+.33*sin(7*i)),z+d)
    line(grain(start),grain(min(1,start+.15+.07*sin(i))),.6,i%2?'#ffcf7952':'#0e071142')
   }
  }
  line(A,D,.86,foot);line(B,C,.86,foot);line(D,C,1.1,lit);line(E,F,1,dark)
 }
 function column(x,y,z,h,r){
  const a=point(x,y,z),b=point(x,y+h,z)
  const g=c.createLinearGradient(a[0]-r,a[1],a[0]+r,a[1])
  ;['#231419','#9b5529','#f9bf61','#67361c','#35191a','#b17435'].forEach((col,i)=>g.addColorStop([0,.17,.28,.46,.79,1][i],col))
  line(a,b,r*2,g)
  for(const t of [0,6,h-10,h-4]){
   beam(x-r-2,y+t,z-r-1,2*r+4,4,2*r+2,t===0||t===h-4?1:2)
  }
 }
 function lamp(x,y,z,hue){
  const a=point(x,y,z)
  glow(a,33,hue+'90')
  circle(a,6.3,'#4d2516');circle(a,5,hue);circle(a,3.2,'#fff5cf')
  beam(x-6,y-8,z-5,12,3,10,1)
  glow(a,13,'#fff8a99e')
 }
 function plane(origin,ex,ey,paint){
  c.save()
  c.transform(ex[0]-origin[0],ex[1]-origin[1],ey[0]-origin[0],ey[1]-origin[1],...origin)
  paint();c.restore()
 }
 function active(n){return selected<0||selected===n}
 function roomForPoint(x,y){
  for(const [n,ps] of bounds){
   let inside=false
   for(let i=0,j=ps.length-1;i<ps.length;j=i++){
    const [a,b]=ps[i],[u,v]=ps[j]
    if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside
   }
   if(inside)return n
  }
  return -1
 }
 selector.onchange=()=>{
  enabled=selector.value!=='classic'
  selected=-1
  transition=null
  if(!enabled)camera=towerCamera(-.135,.395)
 }
 function layout(w,h,t,delta=.016){
  time=t;bounds=[];medals=[]
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const [n,[a,b]] of rooms.entries()){
   if(!active(n))continue
   const ps=[[0,0,0],[560,0,0],[560,215,0],[560,215,310],[0,215,310],[0,215,0]].map(([x,y,z])=>point(a+x,b+y,z))
   bounds.push([n,ps])
   for(const [x,y] of ps){
    x0=min(x0,x-19);x1=max(x1,x+19);y0=min(y0,y-20);y1=max(y1,y+36)
   }
  }
  frame={scale:min(w/(x1-x0),h/(y1-y0)),x:(x0+x1)/2,y:(y0+y1)/2}
  // Camera travel follows wall time even while replay is paused.
  if(transition){
   const from=transition.from,u=transition.progress=min(1,transition.progress+delta/.29)
   const f=u*u*(3-2*u)
   for(const key of ['scale','x','y'])frame[key]=from[key]+f*(frame[key]-from[key])
   if(u===1)transition=null
  }
  return {...frame,width:x1-x0,height:y1-y0}
 }
 function night(w,h,cx,cy){
  c.save()
  c.fillStyle='#0e0d19';c.fillRect(0,0,w,h)
  glow([cx,cy],max(w*.54,h*.74),'#50466cce',.85)
  glow([cx,cy+h*.16],h*.53,'#9c483c66',.66)
  for(let i=0;i<145;i++){
   const x=((.618034*i+1+camera.yaw*.056)%1)*w,y=((.34361*i+.02+camera.pitch*.05)%1)*h
   circle([x,y],.36+(i%5)*.157,i%6?'#bfd3fe69':'#ffd299a0')
   if(i%13===0)glow([x,y],6,'#ffeab15c')
  }
  c.restore()
 }
 function cog(x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  for(let j=0;j<12;j++){
   c.rotate(PI/6)
   c.fillStyle='#b9712d';c.fillRect(-r*.108,-r,r*.216,r*.26)
   c.fillStyle='#fddd85';c.fillRect(-r*.108,-r,r*.216,1)
  }
  for(const [s,col] of [[.85,'#532514'],[.8,'#f2b851'],[.72,'#a25820'],[.57,'#21131b']])circle([0,0],r*s,col)
  for(let j=0;j<3;j++){
   c.rotate(PI/3);line([-r*.61,0],[r*.61,0],r*.15,'#cd8231')
  }
  circle([0,0],r*.31,'#683423');bolt([0,0],r*.076)
  c.restore()
 }
 function endWall(x,b,side){
  // The sloped parapet allows a view through the cutaway even at a low angle.
  const F=(z,h,offset=0)=>point(x+side*offset,b+215-h,z)
  const profile=[[0,215],[29,215],[29,185],[64,185],[64,116],[101,116],[101,60],[153,60],[153,31],[310,31]]
  const front=side*camera.yaw>0?13:0
  const points=profile.map(([z,h])=>F(z,h,front))
  polygon([...points,F(310,-25,front),F(0,-25,front)],'#2e1b24')
  for(let i=1;i<profile.length;i++){
   const [z0,h0]=profile[i-1],[z1,h1]=profile[i]
   polygon([F(z0,h0),F(z1,h1),F(z1,h1,13),F(z0,h0,13)],h0===h1?'#ad6633':'#5e3021')
   line(points[i-1],points[i],1.45,'#f3bd62')
   if(h0===h1){
    const g=c.createLinearGradient(...F(z0,0),...F(z1,0))
    g.addColorStop(0,'#271822');g.addColorStop(.34,'#793b27');g.addColorStop(1,'#361d22')
    polygon([F(z0,h0-4,front),F(z1,h1-4,front),F(z1,0,front),F(z0,0,front)],g)
    line(F(z0,h0-5,front),F(z1,h1-5,front),1,'#a96939')
   }
  }
  for(const [z,h] of [[27,189],[63,120],[100,65],[152,36]])column(x+side*6,b+215-h,z,h,3.6)
  line(F(0,-19,front),F(310,-19,front),3,'#c07736')
  line(F(0,-23,front),F(310,-23,front),1,'#ffcd76')
 }
 function connectingPier(x,y,z,h){
  beam(x-9,y,z-8,18,h,16,2)
  column(x,y,z+9,h,5.5)
  for(const dy of [8,h-24]){
   beam(x-12,y+dy,z-10,24,18,27,0)
   beam(x-13,y+dy,z-11,26,3,29,1)
   beam(x-13,y+dy+15,z-11,26,3,29,1)
   bolt(point(x,y+dy+9,z+18),1.32)
  }
 }
 function framework(){
  if(selected>=0)return
  // Close the storey behind the exposed forward lip. The three piers
  // carry the upper storey through the depth of the open ground floor.
  beam(25,225,-13,1150,176,12,2)
  for(let i=0;i<12;i++){
   const x=29+i*95.2
   beam(x,332,0,94,64,6,0)
   beam(x+4,336,5,86,54,3,2)
   for(const z of [0,1,2])beam(x+12,358+9*z,8,70,3,3,1)
  }
  for(const x of [25,600,1175])connectingPier(x,227,1,168)
  // The underside spans the gap from the rear masonry to the projecting balcony.
  for(const x of [25,1175]){
   polygon([point(x,227,0),point(x,227,310),point(x,263,310),point(x,263,0)],'#311d21')
   for(const y of [232,256])beam(x-5,y,0,10,5,310,1)
   for(const z of [55,145,235])bolt(point(x,245,z))
  }
 }
 function supports(){
  if(selected>=0)return
  for(const x of [27,600,1173]){
   connectingPier(x,253,302,314)
   const [u,v]=point(x,280,320)
   cog(u,v,16,(x===600?1:-1)*time*.21)
  }
 }
 // Draw the inlay in floor coordinates, so its foreshortening gives
 // a depth reference even when no one is working in the room.
 function floorTrim(n){
  c.save()
  for(const x of [12,548])for(const d of [5,11]){
   c.fillStyle=d===5?'#ffcb686b':'#4a201c80';c.fillRect(x<280?x+d:x-d,0,1.8,310)
  }
  c.translate(280,161)
  if(n===0||n===3){
   c.strokeStyle=n===0?'#ffd27291':'#a0f3856e'
   for(const r of [110,117,128]){
    c.beginPath();c.arc(0,0,r,0,PI*2);c.lineWidth=r===117?2:1;c.stroke()
   }
   for(let j=0;j<48;j++){
    c.rotate(PI/24)
    line([117,0],[j%3?122:128,0],1,'#ffc977a6')
    if(j%6===0)polygon([[86,0],[110,6],[120,0],[110,-6]],'#ffca706b')
   }
  }else{
   for(const side of [-1,1]){
    const x=side*(n===2?103:121)
    c.fillStyle='#21101c83';c.fillRect(x-4,-161,8,310)
    for(const d of [-4,4])line([x+d,-161],[x+d,149],1.2,'#ffbe658c')
    for(let j=-140;j<149;j+=27)bolt([x,j],.75)
   }
  }
  c.restore()
 }
 function paintRoom(n,paint){
  const [a,b]=rooms[n],img=art[n],floor=b+215
  const w=(x,y)=>point(a+x,b+y,0)
  const f=(x,z)=>point(a+x,floor,z)
  beam(a-7,b-7,-18,574,222,18,2)
  plane(w(0,0),w(1,0),w(0,1),()=>{
   c.drawImage(img,0,0,img.naturalWidth,img.naturalHeight*215/350,0,0,560,215.6)
   const shade=c.createLinearGradient(0,0,560,0)
   for(const [p,col] of [[0,'#13091499'],[.11,'#13091400'],[.89,'#13091400'],[1,'#13091499']])shade.addColorStop(p,col)
   c.fillStyle=shade;c.fillRect(0,0,560,215)
  })
  plane(f(0,0),f(1,0),f(0,1),()=>{
   c.drawImage(img,0,img.naturalHeight*215/350,img.naturalWidth,img.naturalHeight*135/350,0,-.7,560,311)
   const g=c.createLinearGradient(0,0,0,310)
   g.addColorStop(0,'#3512181a');g.addColorStop(.44,'#230f1524');g.addColorStop(1,'#110d1dba')
   c.fillStyle=g;c.fillRect(0,0,560,310)
   for(const x of [0,560])glow([x,137],65,'#17070ce0',4.6)
   // Pools of reflected light from the windows, crucible and furnace.
   const source=[285,291,280,310][n]
   c.save();c.globalCompositeOperation='lighter'
   glow([source,32],76+6*sin(time*(n===2?7:2)),hues[n]+'55',3.2)
   for(let j=0;j<15;j++){
    const z=9+j*12
    glow([source+sin(j*57+time)*26,z],20+16*sin(j+4),hues[n]+'30',.12)
   }
   c.restore()
   floorTrim(n)
  })
  drawInterior(c,n,img,camera,time,paint,{origin:rooms[n],beam,column,lamp,bolt,line,polygon,circle,glow,plane})
  // Ceiling cast and amber light shafts from the fixtures above the work floor.
  const cast=c.createLinearGradient(...w(0,0),...w(0,66))
  cast.addColorStop(0,'#12091668');cast.addColorStop(1,'#1d111400')
  polygon([w(0,0),w(560,0),w(560,66),w(0,66)],cast)
  const [u,v]=[[114,129],[367,93],[122,103],[285,82]][n]
  const start=w(u,v),stop=f(u-86,172)
  const shaft=c.createLinearGradient(...start,...stop)
  shaft.addColorStop(0,hues[n]+'00')
  shaft.addColorStop(.17,hues[n]+'0d')
  shaft.addColorStop(1,hues[n]+'00')
  c.save();c.globalCompositeOperation='lighter'
  for(let i=0;i<5;i++){
   polygon([w(u-7-i*4,v),w(u+4+i*3,v),f(u-30+i*11,172),f(u-82-i*12,172)],shaft)
  }
  for(let i=0;i<13;i++){
   const t=(time*.107+i*.618)%1
   const q=point(a+u+26*sin(7*i+t)-66*t,b+v+(215-v)*t,112*t)
   circle(q,.38+.72*sin(PI*t),'#ffecbd99')
  }
  c.restore()
  // Back lintel and recessed brass posts.
  beam(a-9,b-10,-9,578,12,23,0)
  beam(a-10,b-12,-11,580,3,27,1)
  for(const x of [a,a+560]){
   column(x,b,7,215,6)
   for(const y of [b+13,b+196])bolt(point(x,y,15),1.12)
   const s=x===a?1:-1
   const p=(u,v)=>point(x+s*u,b+v,14)
   polygon([p(0,0),p(63,0),p(39,5),p(18,17),p(6,37),p(0,58)],'#351717')
   line(p(0,47),p(48,0),2,'#d18b42');bolt(p(12,12),1.15)
  }
  // Cast shadows from the front uprights and supports.
  for(const x of [10,550])glow(f(x,272),58,'#1a070cd6',.36)
  if(selected>=0||n%2===0)endWall(a,b,-1)
  if(selected>=0||n%2===1)endWall(a+560,b,1)
  for(const x of [a+1,a+559]){
   const [u,v]=point(x,b+12,32)
   cog(u,v,14,x===a+1?time*.25:-time*.25)
  }
 }
 function ledge(n){
  const [a,b]=rooms[n],y=b+215
  beam(a-8,y,306,576,27,10,0)
  beam(a-10,y-2,303,580,4,15,1)
  beam(a-8,y+22,307,576,6,10,2)
  beam(a-7,y+20,316,574,2,3,1)
  for(let i=0;i<=8;i++){
   const x=a+i*70
   if(i%2===0)beam(x-7,y+1,315,14,24,6,2)
   bolt(point(x,y+11,322),i%2?.74:1.15)
  }
  for(const side of [-1,1]){
   const x=a+280+side*280
   if(selected<0&&((side===1&&n%2===0)||(side===-1&&n%2===1)))continue
   // Low side rails leave the passages and the workers unobstructed.
   for(const z of [76,186,305])column(x,y-36,z,36,3.3)
   beam(x-4,y-38,66,8,5,243,1)
   beam(x-4,y-10,66,8,5,243,0)
   beam(x-9,y-44,294,18,46,20,0)
   beam(x-11,y-46,293,22,5,23,1)
   bolt(point(x,y-28,316),1.35)
   lamp(x,y-53,305,n===3?'#85ffb3':'#ffbd54')
  }
 }
 function structure(paint){
  framework()
  for(const n of [2,3,0,1])if(active(n))paintRoom(n,layer=>paint(n,layer))
 }
 function actors(render){
  for(const p of render){
   const n=p.inside
   const [a,b]=rooms[n]
   const z=clamp((p.y-b-215)*310/135,0,300)
   // Compress the outer half of the platform gradually during the walk.
   // Front and back stations cannot project into each other at full yaw.
   // Preserve the painted doorway at the back edge of each floor.
   const local=p.x-a-280
   const along=min(1,z/92)
   const x=a+280+local*(1-.128*along)
   const depth=z+along*(161-z)*.54
   ;[p.x,p.y]=point(x,b+215,depth)
   p.s*=.78+.00156*depth
   p.z=depth
  }
  return render.filter(p=>active(p.inside))
 }
 function foreground(prop,visible){
  supports()
  for(let n=0;n<4;n++)if(active(n)){
   const count=visible.filter(p=>p.inside===n).length
   const [a,b]=rooms[n],edge=n%2?53:507
   const [x,y]=point(a+edge,b+215,282)
   if(count<4){
    glow([x,y-4],83,'#1d0809e6',.22)
    prop(n,x,y+3,112)
    if(n===0)glow([x+28,y-76],28,'#ffbd429c')
    if(n===3)glow([x-19,y-65],28,'#ff61e16d')
   }
   ledge(n)
  }
 }
 function shadow(p){
  const [a,b]=rooms[p.inside]
  const from=point(a+[280,293,280,310][p.inside],b+215,0)
  const dx=clamp((p.x-from[0])*.23,-32,32)
  // Foreshortened reflection in the varnish. Use the same frame and
  // provider palette as the visible worker.
  if(!p.moving&&!p.e.waiting&&!p.e.waking){
   const row=p.e.src==='Claude Code'?1:0
   const n=p.inside,phase=(time+max(0,p.e.agent)*.17)%1
   const hit=n===2&&phase>.48&&phase<.87
   const col=n===0?1:n===1?2:0
   c.save();c.translate(p.x,p.y);c.transform(1,0,dx*.002,-.239,0,0)
   c.globalAlpha=.155
   if(n===3)c.drawImage(art[9],row?720:100,0,660,660,-p.s/2-17,-p.s,p.s,p.s)
   else c.drawImage(art[hit?5:4],512*col,512*row,512,512,-p.s/2,-p.s,p.s,p.s)
   c.restore()
  }
  glow([p.x+dx*.55,p.y+7],p.s*.59,'#190a0dbb',.25)
  glow([p.x,p.y],p.s*.51,'#12070ccc',.15)
  for(const side of [-1,1])glow([p.x+side*p.s*.186,p.y-1],p.s*.201,'#12070ce0',.26)
 }
 function badge(i){
  const p=point(522+i*52,12+215+13,325)
  medals[i]=p
  return p
 }
 return {
  get enabled(){return enabled},get single(){return selected>=0},get focusedRoom(){return selected},
  night,layout,structure,actors,foreground,shadow,badge,active,
  wall:(x,y)=>camera.wall(x,y),pick:roomForPoint,
  badgeAt(x,y){return medals.findIndex(([u,v])=>Math.hypot(x-u,y-v)<20)},
  angles(){return [camera.yaw,camera.pitch]},
  rotate([a,b],x,y){transition=null;camera=towerCamera(clamp(a-x*.003,-.36,.36),clamp(b+y*.002,.36,.465))},
  open(n){
   if(!enabled)return
   transition=animate&&frame?{from:frame,progress:0}:null
   selected=selected>=0?-1:n
  }
 }
}
