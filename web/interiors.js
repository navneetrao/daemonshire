// The paintings are the texture atlas. All source rectangles use the same
// 560 x 350 coordinates as the classic view. Geometry is in room-local XYZ.
export function drawInterior(c,n,img,camera,time,paint,{origin,beam,column,lamp,bolt,line,polygon,circle,glow,plane}){
 const {PI,sin,cos}=Math
 const p=(x,y,z)=>camera.point(x+origin[0],y+origin[1],z)
 const block=(x,y,z,...size)=>beam(x+origin[0],y+origin[1],z,...size)
 const post=(x,y,z,...size)=>column(x+origin[0],y+origin[1],z,...size)
 const bulb=(x,y,z,hue)=>lamp(x+origin[0],y+origin[1],z,hue)
 function face(x,y,z,fn){plane(p(x,y,z),p(x+1,y,z),p(x,y+1,z),fn)}
 function sample(x,y,w,h,u=x,v=y,dw=w,dh=h){
  const sx=img.naturalWidth/560,sy=img.naturalHeight/350
  c.drawImage(img,x*sx,y*sy,w*sx,h*sy,u,v,dw,dh)
 }
 // Map a vertical section to the line joining two points on the floor.
 function panel(x0,z0,x1,z1,y,h,sx,sy,sw,sh,tint){
  if(sw<0)return panel(x1,z1,x0,z0,y,h,sx+sw,sy,-sw,sh,tint)
  const a=p(x0,y,z0),b=p(x1,y,z1),d=p(x0,y+h,z0)
  c.save()
  c.transform((b[0]-a[0])/sw,(b[1]-a[1])/sw,(d[0]-a[0])/sh,(d[1]-a[1])/sh,...a)
  sample(sx,sy,sw,sh,0,0,sw+.35,sh+.25)
  if(tint){c.fillStyle=tint;c.fillRect(0,0,sw,sh)}
  c.restore()
 }
 function stroke(ps,w,col){
  c.beginPath();c.moveTo(...ps[0])
  for(let i=1;i<ps.length;i++)c.lineTo(...ps[i])
  c.lineWidth=w;c.strokeStyle=col;c.stroke()
 }
 function path(count,at){return Array.from({length:count+1},(_,i)=>at(i/count))}
 // Recessed passage. The soffit and jambs join the painted corridor to
 // a projecting rim, so the opposite inside face is exposed on each turn.
 function portal(x,y,r,h,depth){
  const arch=(z,d=0)=>[p(x-r-d,215,z),...path(28,t=>p(x-(r+d)*cos(PI*t),y-(h+d)*sin(PI*t),z)),p(x+r+d,215,z)]
  const near=arch(depth),far=arch(0)
  glow(p(x,215,depth*.4),r*1.64,'#180a10d9',.24)
  block(x-r-10,212,0,r*2+20,4,depth+7,2)
  block(x-r-11,214,depth+7,r*2+22,2,7,1)
  for(let i=-2;i<=2;i++)line(p(x+i*11,212,0),p(x+i*11,212,depth+7),.74,'#120e19a1')
  glow(p(x,212,depth*.38),r*.88,n===2?'#60c7ff70':'#ffc078a6',.61)
  for(let i=1;i<far.length;i++){
   polygon([near[i-1],near[i],far[i],far[i-1]],i===1||i===far.length-1?'#391b1a':'#241322')
  }
  for(const z of [0,depth*.42,depth*.81]){
   stroke(arch(z),3.4,'#683321')
   stroke(arch(z),.8,'#e9a453')
  }
  stroke(arch(depth,5),14,'#29111a')
  stroke(arch(depth,5),11,'#904524')
  stroke(arch(depth,5),7,'#51251c')
  for(const d of [0,9])stroke(arch(depth,d),1.6,'#ffcc72')
  const outer=arch(depth,10)
  for(let i=2;i<28;i+=2){
   line(near[i+1],outer[i+1],1.4,'#29121a')
  }
  for(const sign of [-1,1]){
   const a=x+sign*(r+5)
   post(a,y,depth,215-y,4.7)
   bulb(a,y+8,depth+7,'#ffae32')
  }
  const crown=p(x,y-h-4,depth+3)
  bolt(crown,2.4);glow(crown,16,'#ffd46c77')
 }
 // Turn both ends of the illustration into oblique bookcases or machinery
 // alcoves. A full height return, valance and projecting foot close each bay.
 function wing(side,w,d){
  const edge=side>0?0:560,x=edge+w*side
  const at=(u,y)=>p(edge+side*w*u,y,d*(1-u))
  for(let i=0;i<5;i++){
   const k=i*4
   polygon([at(0,215),at(1,215),p(x+side*k,215,16+k),p(edge+side*k,215,d+7+k)],'#13091a37')
  }
  glow(at(.46,214),w*1.3,'#100719ed',.43)
  polygon([p(edge,0,0),at(1,0),at(0,0)],'#341b1e')
  polygon([p(edge,0,0),p(edge,215,0),at(0,215),at(0,0)],'#291621')
  panel(edge,d,x,0,0,215,edge,0,w*side,215,side*camera.yaw>0?'#100b2191':'#29112429')
  const seam=c.createLinearGradient(...at(0,166),...at(0,209))
  seam.addColorStop(0,'#180c1e00');seam.addColorStop(1,'#110719b8')
  polygon([at(0,166),at(1,166),at(1,209),at(0,209)],seam)
  for(const [y,h] of [[0,10],[205,10]]){
   polygon([at(0,y),at(1,y),at(1,y+h),at(0,y+h)],'#48221b')
   for(const t of [0,3,h])line(at(0,y+t),at(1,y+t),1.6,t===3?'#9b522a':'#e9a452')
   for(const t of [.16,.5,.84])bolt(at(t,y+6),.74)
  }
  for(const u of [0,1]){
   const a=edge+side*w*u,z=d*(1-u)
   post(a,0,z,215,u?3.6:6)
   if(!u)bulb(a,72,z+8,n===3?'#60ffbd':'#ffb849')
  }
 }
 // Concentric steps with front faces lit by the room's main light.
 function dais(x,z,r,hue){
  glow(p(x,215,z+24),r*1.45,'#130810ef',.36)
  for(let i=0;i<3;i++){
   const ring=(y,k=1)=>path(36,t=>p(x-(r-i*9)*cos(PI*t)*k,y,z+(54-i*10)*sin(PI*t)*k))
   const y=209-6*i,lip=ring(y),bottom=ring(y+6)
   const g=c.createLinearGradient(...lip[0],...lip[36])
   for(const [t,col] of [[0,'#301720'],[.25,'#944320'],[.39,'#edaa58'],[.48,'#81381a'],[.85,'#341b23'],[1,'#855233']])g.addColorStop(t,col)
   polygon([...lip,...bottom.reverse()],g)
   polygon(lip,'#462329');stroke(lip,1.6,'#ffc371')
   stroke(ring(y,.91),1,hue)
   const studs=ring(y+3)
   for(let j=2;j<36;j+=4)bolt(studs[j],.52)
  }
 }
 function observatory(){
  // Continue the glazed dome and the lancet windows into the space that
  // becomes visible behind the telescope when viewed from either side.
  face(0,0,0,()=>{
   for(let j=0;j<4;j++){
    c.save();c.translate(55+52*(j+j%2),0);c.scale(j%2?-1:1,1)
    sample(259,3,28,84,0,0,53,97)
    c.restore()
   }
   for(let j=0;j<3;j++)sample(173,99,34,85,55+53*j,94,54,98)
   sample(221,191,90,23,55,191,161,24)
   const sky=c.createLinearGradient(53,0,260,90)
   sky.addColorStop(0,'#07102785');sky.addColorStop(1,'#0c18371a')
   c.fillStyle=sky;c.fillRect(55,0,207,95)
   for(let i=0;i<96;i++)circle([56+((i+1)*137.5)%205,3+((i+3)*(i+1)*27.18)%90],.3+i%4*.23,'#a5e8ffcc')
  })
  for(let i=0;i<4;i++){
   const x=56+i*53
   const rib=path(18,t=>p(x+46*t*t,94-99*t,9+16*sin(t*PI)))
   stroke(rib,7,'#2b1921');stroke(rib,4,'#9b592e');stroke(rib,1,'#ffdd8e')
   for(const t of [3,10,15])bolt(rib[t],.65)
   post(x,94,7,121,3)
  }
  block(54,93,0,209,6,16,1)
  block(54,188,0,164,5,18,0)
  for(const i of [0,1]){
   const rib=path(36,t=>p(55+t*207,24+34*i+sin(t*PI)*12,6+13*sin(t*PI)))
   stroke(rib,3,'#28151c');stroke(rib,.85,'#c38647')
  }
  glow(p(148,135,8),106,'#0b0714c8')
  block(74,197,0,134,18,64,2)
  for(const x of [78,102,164,196])line(p(x,197,0),p(x,197,63),.9,'#d7935644')
  for(const x of [76,195]){
   for(const d of [4,33,62])post(x,173,d,24,1.8)
   block(x-2,172,0,4,3,66,1)
  }
  dais(141,63,85,'#ffb55f')
  glow(p(130,197,83),54,'#120713ec',.17)
  const z=85
  face(0,-3,z,()=>{
   c.save()
   c.beginPath();c.moveTo(102,196);c.lineTo(107,151);c.lineTo(126,123)
   c.lineTo(122,113);c.lineTo(83,131);c.lineTo(72,131);c.lineTo(63,122)
   c.lineTo(76,112);c.lineTo(95,102);c.lineTo(95,94);c.lineTo(117,81)
   c.lineTo(140,68);c.lineTo(222,29)
   c.bezierCurveTo(232,6,266,28,256,53)
   c.lineTo(244,61);c.lineTo(228,62);c.lineTo(170,93)
   c.lineTo(169,113);c.lineTo(149,125);c.lineTo(157,194);c.closePath()
   c.clip();sample(60,13,201,185)
   const g=c.createLinearGradient(146,56,165,99)
   g.addColorStop(0,'#fff7a460');g.addColorStop(.43,'#f6d4aa00');g.addColorStop(1,'#08081cdc')
   c.fillStyle=g;c.fillRect(60,15,197,109)
   c.restore()
   // Finder scope, focus wheel and specular edge on the barrel.
   line([101,74],[166,43],8,'#361c14');line([101,73],[166,42],3,'#ebb256')
   for(const x of [111,132,152]){
    const y=73-(x-101)*.47
    line([x,y-4],[x+9,y+15],4,'#5c311f')
    line([x-1,y-4],[x+8,y+15],1.2,'#ffd66d')
   }
   line([164,55],[233,23],1.4,'#fff8b5')
   glow([219,32],18,'#ffda75ab')
  })
  for(const y of [190,194]){
   const rim=path(20,t=>p(130-30*cos(t*PI),y,z+11*sin(t*PI)))
   stroke(rim,4,'#431f17');stroke(rim,1.4,'#ffc269')
  }
  line(p(153,106,z),p(153,106,z+12),38,'#532611')
  face(0,-3,z+12,()=>{
   c.save();c.beginPath();c.arc(153,109,18,0,PI*2);c.clip()
   sample(134,90,38,38);c.restore();bolt([153,109],1.15)
  })
 }
 function skyport(){
  // Recess the city behind the loading bay. The sky can pan inside
  // the opening independently of the moored airship and brass truss.
  face(0,0,0,()=>{
   c.fillStyle='#341923';c.fillRect(191,0,249,106)
   for(let i=0;i<7;i++)sample(150,60,35,62,191+i*35,6,36,96)
   c.save();c.beginPath();c.moveTo(209,215);c.lineTo(209,124)
   c.bezierCurveTo(209,8,419,8,419,124);c.lineTo(419,215);c.clip()
   sample(220,121,192,94,178+camera.yaw*78,43,273,173)
   c.restore()
  })
  const truss=z=>path(40,t=>p(314-105*cos(PI*t),124-85*sin(PI*t),z))
  const back=truss(0),front=truss(37)
  polygon([...front,...back.slice().reverse()],'#4c241e')
  for(let i=0;i<=40;i+=2)line(front[i],back[i],2,'#c77136')
  stroke(back,3,'#ffbc5d');stroke(front,12,'#53201a')
  stroke(front,7,'#ac4c23');stroke(front,2,'#ffdd86')
  for(let j=0;j<=40;j+=2)bolt(front[j],.74)
  for(const x of [209,419]){
   post(x,122,37,93,4)
   bulb(x,131,42,'#ffb71e')
  }
  block(208,211,0,212,5,34,0)
  for(const x of [191,436])post(x,0,4,100,3.2)
  for(let i=0;i<9;i++)post(212+i*25.5,192,30,21,1.65)
  block(207,190,26,214,3,8,1)
  // Bolt the winding gear to the angled machinery bay.
  for(const d of [50,56,62])circle(p(475,145,d),24,d===56?'#c78032':'#341b1b')
  face(0,-20,63,()=>paint('winch'))
  const z=103,y=-29+2.7*sin(time*.83)
  for(const x of [247,355]){
   line(p(x-28,0,0),p(x,23+y,z),2.6,'#371b16')
   line(p(x-28,0,0),p(x,23+y,z),.85,'#ffca6f')
  }
  face(0,y,z,()=>{
   c.save();c.beginPath();c.moveTo(193,50)
   c.bezierCurveTo(215,12,318,-1,385,31)
   c.quadraticCurveTo(412,14,426,21);c.lineTo(416,48);c.lineTo(438,57)
   c.lineTo(416,63);c.lineTo(427,91);c.quadraticCurveTo(414,95,385,77)
   c.lineTo(354,81);c.lineTo(355,102);c.lineTo(325,111)
   c.lineTo(305,116);c.lineTo(272,113);c.lineTo(251,103)
   c.lineTo(247,76);c.lineTo(210,62);c.closePath();c.clip()
   sample(190,9,250,110)
   const g=c.createLinearGradient(0,11,0,86)
   for(const [t,col] of [[0,'#ffe392ba'],[.3,'#fff3ae45'],[.49,'#fff4dc00'],[1,'#371023bc']])g.addColorStop(t,col)
   c.fillStyle=g;c.fillRect(189,10,250,79);c.restore()
   const shine=path(32,t=>[210+t*180,39-18*sin(PI*t)+camera.pitch*9])
   stroke(shine,1,'#fff1aa9f')
   glow([304,102],25,'#ffae3d90')
   for(const x of [248,356]){
    bolt([x,78],.84)
    line([x,78],[x<300?256:349,100],1.3,'#5b2b1b')
   }
   line([346,100],[361,100],2,'#542512')
   c.save();c.translate(361,100);c.rotate(time*6)
   for(const s of [-1,1]){
    line([0,0],[0,13*s],3.5,'#813316');line([-1,0],[-1,12*s],1,'#ffdf75')
   }
   bolt([0,0]);c.restore()
  })
 }
 function forge(){
  // The chimney is a trapezoidal solid. The pressure gauges run along
  // the returns and the clock is mounted in a separate brass housing.
  const x=280,z=59
  glow(p(x,214,54),158,'#110917e8',.37)
  for(const side of [-1,1]){
   const edge=x+side*92,corner=x+side*68
   panel(edge,0,corner,z,0,213,edge,0,-side*24,215,'#1b0b1876')
   post(edge,0,3,215,4)
   post(corner,0,z,209,5)
  }
  block(209,0,0,142,8,z+4,2)
  for(let i=0;i<7;i++)block(215+i*20,0,0,5,4,z+6,1)
  panel(214,z,346,z,1,206,212,0,136,215)
  for(const side of [-1,1]){
   const u=x+side*69
   post(u,84,z+2,121,5)
   bulb(u,116,z+10,'#ff8829')
  }
  for(const [u,r,col] of [[57,69,'#25141c'],[67,69,'#743819'],[71,68,'#e8a346'],[74,67,'#442026'],[85,66,'#2a1019'],[87,64,'#e39c3d']]){
   face(0,46-u*.235,u,()=>circle([x,0],r,col))
  }
  face(0,-20,87,()=>{
   c.save();c.beginPath();c.arc(x,46,61,0,2*PI);c.clip()
   c.save();c.translate(0,1);c.scale(1,-1);sample(218,0,124,18);c.restore()
   sample(218,0,124,108);c.restore()
   const glare=c.createLinearGradient(230,4,322,90)
   glare.addColorStop(0,'#fffcd566');glare.addColorStop(.53,'#fffdeb00');glare.addColorStop(1,'#16081770')
   circle([x,46],60,glare)
   for(let j=0;j<24;j++)bolt([x+63*cos(PI*j/12),46+63*sin(PI*j/12)],.69)
   paint('clock')
  })
  for(let i=0;i<3;i++){
   const y=203+4*i,w=147+16*i
   block(x-w/2,y,z-3+i*13,w,5,14,2)
   block(x-w/2,y,z+9+i*13,w,1,2,1)
  }
  for(let j=-5;j<=5;j++){
   const u=x+j*7
   line(p(u,202,62),p(u,202,78),2.7,'#321316')
   line(p(u,201,62),p(u,201,77),.8,'#ffa22e')
  }
  glow(p(x,205,79),69,'#ff720ac7',.22)
  face(0,-6,z,()=>paint('fire'))
  for(let i=0;i<15;i++){
   const t=(i*.618+time*.52)%1
   const q=p(x+29*sin(i*73+t*2),197-54*t,67+29*t)
   circle(q,.35+sin(t*PI)*.85,'#fff687')
  }
 }
 function lab(){
  // Pull the retort clear of the pipework. The glass catches a narrow
  // moving reflection on the side facing the window.
  const z=69
  face(0,0,0,()=>{
   for(let i=0;i<4;i++)sample(407,22,31,182,247+31*i,0,31.5,206)
   c.fillStyle='#0617239e';c.fillRect(247,0,124,207)
   glow([309,122],88,'#41d65983')
  })
  for(const x of [249,369])post(x,0,3,211,3.6)
  line(p(309,0,0),p(309,16,z),16,'#4c261c')
  for(const d of [6,28,52])bolt(p(309,16*d/z,d),1.2)
  line(p(305,0,0),p(305,16,z),3,'#f8bc5a')
  block(247,197,0,124,18,51,2)
  dais(309,50,80,'#74ed71')
  for(const s of [-1,1]){
   const x=309+s*54
   line(p(309+s*82,108,0),p(x,108,z),10,'#311519')
   line(p(309+s*82,105,0),p(x,105,z),2,'#eda144')
   for(const t of [0,.21,.68]){
    const joint=p(309+s*(82-28*t),108,z*t)
    circle(joint,6.3,'#472119');bolt(joint,1.8)
   }
   post(x,112,z-9,86,4)
   bulb(x,174,z,'#86ff65')
  }
  face(0,-11,z,()=>{
   // The silhouette follows the rim, kettle, burner and neck.
   c.save();c.beginPath();c.moveTo(297,24);c.lineTo(321,24)
   c.lineTo(325,61);c.arc(309,120,60,-1.31,.84)
   c.lineTo(350,190);c.lineTo(358,208);c.lineTo(261,208)
   c.lineTo(268,160);c.arc(309,120,60,2.37,4.46)
   c.closePath();c.clip();sample(246,17,125,193);c.restore()
   const g=c.createRadialGradient(300-camera.yaw*37,99,12,309,120,60)
   g.addColorStop(0,'#edffe627');g.addColorStop(.65,'#00290f00')
   g.addColorStop(.95,'#01162785');g.addColorStop(1,'#abffbd7a')
   circle([309,120],58,g)
   paint('glass')
   for(const [angle,len,r,w] of [[3.46,.8,52,3.1],[3.62,.48,46,1.3],[.12,.45,53,2.2]]){
    const arc=path(18,t=>{
     const a=angle+camera.yaw*.53+len*t
     return [309+cos(a)*r,120+sin(a)*r]
    })
    stroke(arc,w,'#ebfff5be')
   }
  })
  for(const y of [42,50,64,177]){
   const loop=path(20,t=>p(309-(y===177?42:19)*cos(t*PI),y-11,z+17*sin(t*PI)))
   stroke(loop,5,'#502819');stroke(loop,2,'#ffc95f')
  }
  glow(p(310,196,106),58,'#83fe6a6d',.27)
 }
 const [left,right]=[[56,60],[95,108],[76,78],[124,112]][n]
 wing(1,left,Math.min(116,left*1.32))
 wing(-1,right,Math.min(116,right*1.32))
 portal(...[[452,151,35,43,45],[157,170,35,37,44],[430,126,34,47,53],[176,169,32,40,46]][n])
 if(n===0)observatory()
 if(n===1)skyport()
 if(n===2)forge()
 if(n===3)lab()
 face(0,0,0,()=>paint('air'))
}
