import {drawInterior} from './interiors.js'
export const roomTransitionSeconds=.95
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
 let camera=towerCamera(-.24,.49),selected=-1,enabled=true
 let bounds=[],medals=[],time=0,frame,transition
 const animate=typeof globalThis.matchMedia==='function'&&!globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
 const materials=[
  ['#1c1719','#493023','#67442c','#bc8c52','#35261f'],
  ['#242126','#58432c','#987045','#d4b785','#57432d'],
  ['#151922','#33333c','#4b464d','#807c7b','#272a32']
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
 function lantern(x,y,z,hue='#ffc681'){
  // The chain, cage and glass occupy separate planes; they turn with the room.
  const at=(u,v,d)=>point(x+u,y+v,z+d)
  line(at(0,-45,0),at(0,-7,0),2.2,'#211d25')
  for(let i=-41;i<-8;i+=6){
   const p=at(0,i,0)
   c.strokeStyle='#89715a';c.lineWidth=.85;c.beginPath();c.ellipse(...p,2,3.1,0,0,PI*2);c.stroke()
  }
  beam(x-9,y-9,z-7,18,4,14,2)
  glow(at(0,4,2),52,hue+'51')
  polygon([at(-6,-5,6),at(6,-5,6),at(5,14,6),at(-5,14,6)],'#f6b85dd1')
  polygon([at(-6,-5,-5),at(-6,-5,6),at(-5,14,6),at(-5,14,-5)],'#9f652c')
  const flicker=animate?1+.08*sin(time*7.3+x)+.04*sin(time*13.7):1
  glow(at(0,5,7),17*flicker,'#ffdf9d9c')
  for(const dx of [-7,7])line(at(dx,-6,7),at(dx*.8,15,7),2,'#30232a')
  beam(x-9,y+14,z-7,18,4,15,2)
  line(at(0,-6,8),at(0,15,8),1.1,'#5c4437')
 }
 function masonry(x,y,z,w,h,d){
  beam(x,y,z,w,h,d,2)
  const courses=Math.ceil(h/17)
  for(let row=0;row<courses;row++){
   const top=y+row*17,height=min(15,y+h-top)
   if(height<1)continue
   for(let col=0;col<Math.ceil(w/35)+1;col++){
    const left=max(x,x+col*35-(row%2)*17),right=min(x+w,x+(col+1)*35-(row%2)*17)
    if(right-left<3)continue
    const variation=(row*13+col*7)%5
    const shades=['#3c3a42','#48424a','#51494e','#38373e','#46434a']
    polygon([point(left+1,top+1,z+d+.3),point(right-1,top+1,z+d+.3),point(right-1,top+height,z+d+.3),point(left+1,top+height,z+d+.3)],shades[variation])
    line(point(left+2,top+1,z+d+.5),point(right-2,top+1,z+d+.5),.7,'#afa08b55')
   }
  }
 }
 function foundation(){
  if(selected>=0)return
  // A solid, stepped stone footing anchors the cutaway in a physical world.
  beam(10,640,-23,1180,9,360,2)
  masonry(16,649,-18,1168,27,348)
  beam(7,675,-27,1186,7,366,2)
  for(const x of [20,580,1160]){
   beam(x,641,304,31,34,35,2)
   line(point(x+1,642,340),point(x+30,642,340),1,'#b4a286')
  }
  // Moss stays in the damp joints, away from the occupied floor.
  for(let i=0;i<42;i++){
   const x=28+i*27.4,z=332+(i%3)*2
   line(point(x,676-i%4,z),point(x+6+i%7,675-i%4,z),1.7,i%2?'#596547':'#364836')
  }
 }
 function furnishings(n){
  const [a,b]=rooms[n],floor=b+215
  const p=(x,y,z)=>point(a+x,floor+y,z)
  const block=(x,y,z,w,h,d,m=0)=>beam(a+x,floor+y,z,w,h,d,m)
  function contact(x,z,w,d){
   const dx=(x-280)*.16,dz=38
   for(let i=0;i<3;i++){
    const spread=i*3
    polygon([p(x-w/2,0,z-d/2),p(x+w/2,0,z-d/2),p(x+w/2+dx+spread,0,z+d/2+dz),p(x-w/2+dx-spread,0,z+d/2+dz)],'#0a0b1420')
   }
   for(let i=4;i>=0;i--){
    const spread=2+i*2
    polygon([p(x-w/2-spread,0,z-d/2-spread),p(x+w/2+spread,0,z-d/2-spread),p(x+w/2+spread,0,z+d/2+spread),p(x-w/2-spread,0,z+d/2+spread)],'#0a0b1425')
   }
  }
  function chest(x,z){
   contact(x+23,z+18,52,40)
   block(x,-32,z,47,30,35)
   for(const offset of [3,22,41])block(x+offset,-34,z-1,3,33,38,2)
   block(x-2,-35,z-2,51,5,39)
   for(let i=0;i<4;i++)line(p(x+6,-27+i*7,z+36),p(x+40,-27+i*7,z+36),.8,'#25181ca3')
   const latch=p(x+24,-20,z+39)
   circle(latch,3,'#bd9661');circle(latch,1,'#241d25')
  }
  function barrel(x,z){
   contact(x,z,38,33)
   const ring=(y,r)=>Array.from({length:17},(_,j)=>p(x+Math.cos(j*PI/8)*r,y,z+sin(j*PI/8)*r))
   const top=ring(-49,16),waist=ring(-25,21),bottom=ring(-2,16)
   for(let i=0;i<8;i++){
    const j=i+8
    polygon([top[i],top[i+1],waist[i+1],bottom[i+1],bottom[i],waist[i]],i%2?'#69452f':'#4c352c')
    polygon([top[j],top[j+1],waist[j+1],bottom[j+1],bottom[j],waist[j]],j%2?'#845d3d':'#5d402d')
    line(top[j],bottom[j],.65,'#241c2266')
   }
   polygon(top,'#73543c')
   for(const [y,r] of [[-43,18],[-12,18]]){
    const ps=ring(y,r)
    for(let i=0;i<16;i++)line(ps[i],ps[i+1],3.8,'#38363d')
    for(let i=0;i<8;i++)line(ps[i],ps[i+1],.8,'#b2a68c')
   }
   line(p(x-13,-50,z-3),p(x+13,-50,z-3),.8,'#2c2324')
   circle(p(x,-50,z),2.8,'#342728')
  }
  function table(x,z){
   contact(x+31,z+18,70,45)
   for(const u of [0,54])for(const d of [3,28])block(x+u,-44,z+d,7,44,7)
   block(x-5,-49,z-3,73,7,45)
   block(x-6,-50,z-4,75,2,47,1)
   for(const u of [15,37])line(p(x+u,-50,z-3),p(x+u,-50,z+42),.9,'#352223')
  }
  if(n===0){
   table(64,75)
   for(let j=0;j<3;j++){
    block(73+j*3,-56-j*6,81,29,6,24,j===1?2:0)
    line(p(75+j*3,-52-j*6,106),p(99+j*3,-52-j*6,106),1.4,'#c9b58a')
   }
   polygon([p(106,-51,82),p(126,-51,84),p(124,-51,111),p(103,-51,109)],'#b9a782')
   for(let i=0;i<4;i++)line(p(108,-51.3,88+i*4),p(121,-51.3,90+i*4),.6,'#534638')
   lantern(a+126,b+157,110)
   chest(477,81)
  }else if(n===1){
   chest(56,91);chest(76,43)
   barrel(496,103);barrel(466,65)
   for(let i=0;i<4;i++){
    const path=Array.from({length:25},(_,j)=>p(497+(20-i*3)*Math.cos(j*PI/12),-1-i*.6,155+(12-i*1.5)*sin(j*PI/12)))
    for(let j=0;j<24;j++)line(path[j],path[j+1],2,'#8e7452')
   }
  }else if(n===2){
   contact(102,102,73,43)
   block(81,-26,83,36,26,35)
   block(84,-51,89,30,25,24,2)
   block(73,-58,84,49,9,34,2)
   polygon([p(73,-58,85),p(52,-52,93),p(73,-49,112)],'#767a82')
   line(p(73,-58,85),p(121,-58,85),1.4,'#ccc6b2')
   barrel(490,104)
   // Embers in the quench-side brazier cast a localized warm glow.
   block(470,-13,148,38,13,31,2)
   const flicker=animate?1+.08*sin(time*9):1
   glow(p(488,-15,162),38*flicker,'#ee8b3566',.7)
   for(let j=0;j<7;j++)circle(p(477+j*4,-14,153+(j*7)%19),1.5,j%2?'#f8bb69':'#ad4829')
  }else{
   table(63,88)
   for(const [x,z,h,hue] of [[76,100,17,'#72ad93'],[94,113,24,'#b58eae'],[112,96,13,'#c8ac6d']]){
    block(x,-51-h,z,10,h,10,2)
    polygon([p(x+1,-50-h,z+11),p(x+9,-50-h,z+11),p(x+9,-52,z+11),p(x+1,-52,z+11)],hue)
    line(p(x+3,-51-h,z+11.5),p(x+3,-55,z+11.5),1,'#f0e9cd99')
    block(x+2,-55-h,z+2,6,4,6)
   }
   chest(478,87)
   barrel(500,145)
  }
 }
 function vault(n){
  const [a,b]=rooms[n]
  // Deep stone ribs and timber joists make the ceiling readable at the cut edge.
  beam(a-9,b-11,-18,578,17,27,2)
  beam(a-12,b-14,-20,584,4,31,0)
  // Cut the ceiling away; only the narrow side joists remain above the floor.
  for(const x of [a-7,a+560]){
   beam(x,b-7,9,7,11,300,0)
   line(point(x,b-7,10),point(x,b-7,309),1,'#bc916153')
  }
  for(const x of [a-7,a+548]){
   masonry(x,b+6,8,20,209,22)
   for(const y of [b+20,b+174])beam(x-3,y,6,26,8,28,2)
  }
  // Two small sconces leave the middle of each room open to the workers.
  for(const x of [a+26,a+534])lantern(x,b+96,99,n===3?'#d8d995':'#ffc681')
 }
 function floorSurface(n,a,b){
  const stone=n!==1
  const palettes=stone?
   [['#424148','#45434a','#3b3c44','#51494b'],['#454047','#4d4549','#3b3b43','#53494c'],['#333c3e','#394342','#343b40','#424843']][n===0?0:n===2?1:2]:
   ['#67432e','#795036','#5d3d2e','#82563b']
  const tileW=stone?70:47,tileD=stone?62:103
  const f=(x,z)=>point(a+x,b+215,z)
  // Each slab is an actual floor polygon, with recessed mortar and a lit lip.
  for(let row=0;row<Math.ceil(310/tileD);row++){
   for(let col=0;col<Math.ceil(560/tileW)+1;col++){
    const x=max(0,col*tileW-(stone&&row%2?tileW/2:0))
    const end=min(560,(col+1)*tileW-(stone&&row%2?tileW/2:0))
    if(end-x<3)continue
    const z=row*tileD,far=min(310,z+tileD),key=(col*7+row*13+n*11)%4
    polygon([f(x+.8,z+.8),f(end-.8,z+.8),f(end-.8,far-.8),f(x+.8,far-.8)],palettes[key])
    line(f(x+1,z+1),f(end-1,z+1),.85,'#cfbca42b')
    line(f(x+1,z+1),f(x+1,far-1),.8,'#e8d6b419')
    line(f(x+1,far-.5),f(end-1,far-.5),1.3,'#16172287')
    if(stone&&(col+row)%4===0){
     const cx=x+(end-x)*.56
     line(f(cx,z+9),f(cx-8,z+19),.6,'#16192070')
     line(f(cx-8,z+19),f(cx-6,z+29),.55,'#16192070')
    }
    if(!stone)for(let j=0;j<3;j++){
     const gx=x+8+j*11
     line(f(gx,z+7),f(gx+2*sin(col+j),far-8),.55,'#25181769')
    }
   }
  }
  // Cool skylight recedes into warm local pools, rather than lighting every tile equally.
  const p=f(0,0),q=f(560,310),shade=c.createLinearGradient(...p,...q)
  shade.addColorStop(0,'#12223761');shade.addColorStop(.47,'#17101a0f');shade.addColorStop(1,'#100d1899')
  polygon([f(0,0),f(560,0),f(560,310),f(0,310)],shade)
  for(const side of [0,560]){
   const g=c.createLinearGradient(...f(side,0),...f(side?side-38:38,0))
   g.addColorStop(0,'#100c18d1');g.addColorStop(1,'#100c1800')
   polygon([f(side,0),f(side?side-38:38,0),f(side?side-38:38,310),f(side,310)],g)
  }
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
  if(!enabled)camera=towerCamera(-.24,.49)
 }
 function layout(w,h,t,delta=.016){
  time=t;bounds=[];medals=[]
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const [n,[a,b]] of rooms.entries()){
   if(!active(n))continue
   const ps=[[0,0,0],[560,0,0],[560,215,0],[560,215,310],[0,215,310],[0,215,0]].map(([x,y,z])=>point(a+x,b+y,z))
   bounds.push([n,ps])
   for(const [x,y] of ps){
    x0=min(x0,x-24);x1=max(x1,x+24);y0=min(y0,y-26);y1=max(y1,y+(selected<0&&n>1?78:42))
   }
  }
  frame={scale:min(w/(x1-x0),h/(y1-y0)),x:(x0+x1)/2,y:(y0+y1)/2}
  // Camera travel follows wall time even while replay is paused.
  if(transition){
   const from=transition.from,u=transition.progress=min(1,transition.progress+delta/roomTransitionSeconds)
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
   circle([x,y],.25+(i%5)*.12,i%6?'#bfd3fe35':'#ffd29960')
  }
  // Distant silhouettes and low mist establish an exterior behind the lit interior.
  for(let layer=0;layer<3;layer++){
   const base=h*(.61+layer*.13),parallax=camera.yaw*(14+layer*31)
   const ps=[[0,h]]
   for(let i=0;i<=32;i++)ps.push([i*w/32+parallax,base-h*(.02+.075*((i*7+layer*3)%11)/11)])
   ps.push([w,h]);polygon(ps,['#1b1e2d','#161b28','#111722'][layer])
  }
  glow([cx,h*.91],w*.65,'#71859518',.17)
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
   c.fillStyle='#201b24';c.fillRect(0,-.7,560,311)
  })
  floorSurface(n,a,b)
  plane(f(0,0),f(1,0),f(0,1),()=>{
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
  furnishings(n)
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
  vault(n)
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
  foundation()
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
   const x=a+280+local*(1-.06*along)
   const depth=z+along*(161-z)*.54
   p.worldX=x;p.worldZ=depth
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
  // Project the worker silhouette onto the floor, away from the room's light.
  // Its endpoints use the same world camera as the stone joints and contact patch.
  const floorY=b+215,x=p.worldX,z=p.worldZ
  const base=point(x,floorY,z),side=point(x+p.s,floorY,z)
  const head=point(x+(x-a-280)*.23,floorY,z+78)
  c.save()
  c.globalAlpha=.21;c.filter='brightness(0)'
  c.transform((side[0]-base[0])/p.s,(side[1]-base[1])/p.s,(base[0]-head[0])/p.s,(base[1]-head[1])/p.s,...base)
  const row=p.e.src==='Claude Code'?1:0,col=p.inside===0?1:p.inside===1?2:0
  c.drawImage(art[4],col*512,row*512,512,512,-p.s/2,-p.s,p.s,p.s)
  c.restore()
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
  rotate([a,b],x,y){transition=null;camera=towerCamera(clamp(a-x*.003,-.46,.46),clamp(b+y*.002,.36,.6))},
  open(n){
   if(!enabled)return
   transition=animate&&frame?{from:frame,progress:0}:null
   selected=selected>=0?-1:n
  }
 }
}
