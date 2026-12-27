// A windward berth on the outside of the tower. The ship, its tackle, and the
// crane use the same metre scale as the landing so the ropes can stay attached.
export function buildSkyport(kit){
 const {T,scene,mat,group,mesh,box,cylinder,rod,stone,batch,random}=kit
 const {PI,sin,cos,sqrt,abs,max}=Math,tau=2*PI
 const {iron,steel,wood,brass,gold,copper}=mat
 const vec=(...xyz)=>new T.Vector3(...xyz),up=vec(0,1,0)
 const shadow=kit.shadow||(()=>{})
 const paint=(color,r=.77,m=.025)=>new T.MeshStandardMaterial({color,roughness:r,metalness:m})
 const tar=paint(0x172837,.45,.19),blue=paint(0x235062,.52,.17),rope=paint(0x997043,.89)
 const canvas=paint(0xf5deb0),red=paint(0xa51f25),wine=paint(0x630f18),saffron=paint(0xebac4b)
 const parchment=paint(0xf4cf8d),ink=paint(0x58402e),glass=paint(0x164154,.19,.51)
 const glow=new T.MeshStandardMaterial({color:0xffc16b,emissive:0xff8a21,emissiveIntensity:3.8})
 const plank=wood.clone(),oak=wood.clone(),pitch=wood.clone()
 plank.color.multiplyScalar(1.24);oak.color.multiply(new T.Color(0xc68255));pitch.color.multiply(new T.Color(0x74504a))
 const hemp=rope.clone();hemp.color.setHex(0x66412a)
 // Fine cross weave, uneven dye and occasional slubs in the aerostat fabric.
 const weave=new Uint8Array(256*256*4)
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  const c=219+14*(random()-.5)+6*sin(i*PI/2)+6*cos(j*PI/2)+9*sin((i+j)*tau/128)*cos(j*tau/64)
  weave.set([c,c,c,255],(256*j+i)*4)
 }
 const cloth=new T.DataTexture(weave,256,256)
 cloth.wrapS=cloth.wrapT=T.RepeatWrapping
 cloth.magFilter=T.LinearFilter;cloth.minFilter=T.LinearMipmapLinearFilter
 cloth.generateMipmaps=true;cloth.needsUpdate=true
 for(const m of [red,wine,canvas,saffron]){
  m.map=m.bumpMap=cloth;m.bumpScale=.012;m.side=T.DoubleSide
 }
 const rigged=o=>{o.userData.dynamic=true;return o}
 const bar=(p,m,a,b,r,n=8)=>rod(p,m,vec(...a),vec(...b),r,n)
 function beam(p,m,a,b,w,d=w){
  const A=vec(...a),B=vec(...b),D=B.clone().sub(A)
  const b1=box(p,m,...A.lerp(B,.5).toArray(),w,D.length(),d,.014)
  b1.quaternion.setFromUnitVectors(up,D.normalize())
  return b1
 }
 function disc(p,m,x,y,z,r,h,n=16){
  const o=cylinder(p,m,x,y,z,r,r,h,n)
  o.rotation.x=PI/2
  return o
 }
 function ring(p,m,x,y,z,r,t,n=28){
  return mesh(p,new T.TorusGeometry(r,t,6,n),m,x,y,z)
 }
 function tube(p,m,points,r=.028,segments=12,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(pt=>vec(...pt)),closed)
  return mesh(p,new T.TubeGeometry(curve,segments,r,6,closed),m)
 }
 function drape(p,m,a,b,sag,r){
  const mid=vec(...a).lerp(vec(...b),.5)
  mid.y-=sag
  return tube(p,m,[a,mid.toArray(),b],r,12)
 }
 function profile(p,m,pts,depth,x=0,y=0,z=0,bevel=.01){
  const geo=new T.ExtrudeGeometry(new T.Shape(pts.map(q=>new T.Vector2(...q))),
   {depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
  geo.translate(0,0,-depth/2)
  return mesh(p,geo,m,x,y,z)
 }
 // A parametric grid keeps grain, seams and metal bands following the hull.
 function skin(parent,m,cols,rows,point,uScale=1,vScale=1,reverse=false){
  const xyz=[],uv=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,n=xyz.length/3
   xyz.push(...point(u,v));uv.push(u*uScale,v*vScale)
   if(i&&j){
    const a=n-cols-2,b=a+1,c=n,d=n-1
    if(reverse)idx.push(a,c,b,a,d,c);else idx.push(a,b,c,a,c,d)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
  return mesh(parent,g,m)
 }
 function localBatch(p,parent,x,y,z){
  batch(p);rigged(p);parent.add(p);p.position.set(x,y,z)
  return p
 }
 function lamp(parent,x,y,z,lit=false){
  const l=group(parent,x,y,z)
  cylinder(l,iron,0,.04,0,.149,.17,.08,8)
  cylinder(l,glow,0,.236,0,.117,.134,.318,8)
  for(let i=0;i<6;i++){
   const a=i*PI/3
   cylinder(l,brass,.126*sin(a),.233,.126*cos(a),.012,.014,.36,6)
  }
  cylinder(l,brass,0,.422,0,.065,.173,.113,8)
  ring(l,iron,0,.523,0,.056,.013,10)
  if(lit){
   const light=new T.PointLight(0xff9132,5.5,3.7)
   light.position.y=.255;l.add(light)
  }
 }
 const flags=[]
 // Only the pennants are a single thickness. Light passes most strongly
 // through the thinner field between the rolled hems, toward the viewer.
 const flagCloth=new Map()
 for(const source of [wine,saffron,red]){
  const fabric=source.clone()
  fabric.transparent=true;fabric.depthWrite=false;fabric.forceSinglePass=true
  fabric.onBeforeCompile=shader=>{
   shader.uniforms.moonVector={value:moon.position}
   shader.fragmentShader='uniform vec3 moonVector;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 toMoon = normalize(mat3(viewMatrix)*moonVector);
     vec3 viewRay = normalize(vViewPosition);
     float back = smoothstep(-.12,.79,-dot(normal,toMoon));
     float grazing = pow(1.-clamp(abs(dot(normal,viewRay)),0.,1.),3.);
     float forward = pow(max(0.,dot(-toMoon,viewRay)),3.);
     float hem = smoothstep(0.,.055,min(vMapUv.x,1.-vMapUv.x));
     float thin = hem * (.68+.32*smoothstep(.01,.104,min(vMapUv.y,1.-vMapUv.y)));
     float scatter = thin * (back*(.48+.84*forward)+.19*grazing);
     vec3 dye = mix(diffuseColor.rgb,sqrt(max(diffuseColor.rgb,vec3(0.))),.29);
     outgoingLight += dye*vec3(1.07,1.16,1.51)*scatter;
     diffuseColor.a *= 1.-.105*scatter;
     #include <opaque_fragment>
   `)
  }
  flagCloth.set(source,fabric)
 }
 function pennon(p,x,y,z,w,h,flip=1){
  const root=group(p,x,y,z)
  if(flip===-1)root.rotation.y=PI
  const banner=rigged(group(root))
  for(const [m,lo,hi] of [[wine,0,.07],[saffron,.07,.121],[red,.121,.88],[saffron,.88,.93],[wine,.93,1]]){
   const clothStrip=skin(banner,flagCloth.get(m),14,2,(u,v)=>[w*u,(lo+v*(hi-lo)-1)*h,0])
   flags.push({g:clothStrip.geometry,lo,hi,w,h,phase:x+.5*z})
  }
  for(const yy of [-h+.04,-.04])ring(root,gold,0,yy,0,.058,.012,9).rotation.x=PI/2
 }
 // The outer skin is sewn in longitudinal gores. The radius contracts at
 // each seam and around the net hoops, keeping the inflated panels distinct.
 const ship=new T.Group(),ax=5.52,center=3.93,gores=18
 const seams=[-1.18,-.82,-.42,0,.42,.82,1.18]
 function envelope(a,b,offset=0){
  const f=sin(a),r=max(0,cos(a))**.86*(1-.125*f)
  const panel=.033*(1-cos(b*gores))+.036*sin(PI*a/.42)**2
  const width=r*(2.015+panel)+offset
  return [ax*f,center+.11*f+width*sin(b),width*cos(b)*1.075]
 }
 for(let j=0;j<gores;j++){
  const b=j*tau/gores
  const m=[red,red,canvas,red,red,canvas,red,red,red,red,red,canvas,wine,wine,wine,canvas,red,red][j]
  skin(ship,m,56,5,(u,v)=>envelope((u-.5)*PI,b+v*tau/gores),6,.59)
  if(j%3===0)skin(ship,saffron,48,1,(u,v)=>envelope((u-.5)*3.04,b+(v-.5)*.026,.014),5,.1)
 }
 // Belt and piped edges follow the airbag from copper nose to tail cone.
 for(const side of [0,PI]){
  for(const [m,offset,width] of [[wine,0,.21],[saffron,-.101,.019],[saffron,.101,.019]]){
   skin(ship,m,58,5,(u,v)=>envelope((u-.5)*2.91,side+offset+(v-.5)*width,.033),6,.5)
  }
 }
 for(const a of seams){
  for(const [m,dx,w] of [[hemp,0,.023],[brass,-.013,.004],[brass,.013,.004]])
   skin(ship,m,2,90,(u,v)=>envelope(a+dx+(u-.5)*w,tau*v,.049),.08,5)
  for(let j=0;j<18;j+=2){
   const pt=envelope(a,j*tau/gores,.059)
   disc(ship,brass,...pt,.055,.042,8).rotation.x=PI/2-j*tau/gores
  }
 }
 // A scalloped gold valance and tied tassels around the net's lower hem.
 for(const face of [1,-1]){
  for(let i=1;i<seams.length;i++){
   const a=seams[i-1],b=seams[i]
   for(const [m,shift,width] of [[wine,0,.094],[saffron,.045,.023]]){
    skin(ship,m,16,2,(u,v)=>envelope(a+(b-a)*u,(face<0?PI:0)-face*(.39+.18*sin(PI*u)+shift+v*width),.05),1,.1,face>0)
   }
  }
  for(const a of seams){
   const [x,y,z]=envelope(a,face>0?-.406:PI+.406,.079)
   const attach=[x,y,z]
   ring(ship,brass,...attach,.093,.022,12)
   for(const s of [-1,1]){
    const px=3.65*sin(a)+s*.35
    drape(ship,hemp,attach,[px,.997+.13*(px/4)**2,face*.82*sqrt(max(.02,1-(px/4.5)**2))],.047,.025)
   }
  }
 }
 // The winged compass on both flanks is solid metal with an enamel field.
 for(const side of [-1,1]){
  const sigil=group(ship,0,center,side*2.34)
  sigil.rotation.y=side<0?PI:0
  for(const s of [-1,1]){
   for(let k=0;k<3;k++){
    const tip=1.72-.27*k
    profile(sigil,k===1?brass:gold,[[s*.43,.159-k*.141],[s*tip,.27-k*.164],
     [s*(tip-.24),.119-k*.165],[s*.425,.018-k*.141]],.041,0,0,-.027,.009)
   }
  }
  disc(sigil,brass,0,0,0,.698,.112,48)
  disc(sigil,tar,0,0,.059,.627,.043,48)
  ring(sigil,gold,0,0,.093,.566,.017,48)
  for(let j=0;j<8;j++){
   const tip=j%2?.401:.77
   const spoke=group(sigil,0,0,.112);spoke.rotation.z=j*PI/4
   profile(spoke,gold,[[-.119,.08],[0,tip],[0,.08]],.025,0,0,0,.005)
   profile(spoke,brass,[[.119,.08],[0,tip],[0,.08]],.022,0,0,0,.005)
  }
  disc(sigil,copper,0,0,.165,.165,.083)
  disc(sigil,gold,0,0,.214,.105,.04)
 }
 for(const s of [-1,1]){
  const cap=group(ship,s*5.34,center+s*.11,0)
  cap.rotation.z=-s*PI/2
  cylinder(cap,brass,0,.044,0,.375,.831,.264,28)
  cylinder(cap,tar,0,.206,0,.181,.405,.215,24)
  cylinder(cap,gold,0,.401,0,.027,.198,.21,20)
  for(const y of [-.092,.135])cylinder(cap,gold,0,y,0,y<0?.85:.474,y<0?.85:.474,.041,28)
 }
 for(const a of [0,PI/2,-PI/2,PI]){
  const fin=group(ship,0,center+.07,0);fin.rotation.x=a
  const shape=[[3.46,.91],[4.06,1.38],[5.57,2.10],[5.99,2.08],[5.62,.72],[5.23,.29]]
  profile(fin,wine,shape,.085)
  profile(fin,red,[[4.13,1.38],[5.62,1.98],[5.85,1.96],[5.61,1.24],[4.77,.91]],.104)
  for(let i=1;i<shape.length;i++)bar(fin,brass,[...shape[i-1],0],[...shape[i],0],.047)
  bar(fin,gold,[4.76,.86,.064],[5.74,1.35,.064],.027)
 }
 // Clinker-built hull. The keel, upper rail and deck camber share one loft.
 function hull(u,v,side,offset=0){
  const a=(u-.5)*PI,f=sin(a),width=max(0,cos(a))**.7
  const y=-.757+1.61*v+.61*f**4
  return [f*(3.78+.52*v),y,side*((.15+.92*sin(v*1.49)**.68)*width+offset)]
 }
 for(const side of [-1,1]){
  for(let j=0;j<9;j++){
   skin(ship,[pitch,oak,wood,oak,plank,wood,oak,blue,tar][j],36,3,
    (u,v)=>hull(u,(j+v)/9,side,.021*sin(PI*v)),6,.32,side<0)
  }
  for(const row of [.14,.36,.775,.87,1]){
   skin(ship,row===.36?tar:brass,38,1,(u,v)=>hull(u,row+(v-.5)*.032,side,.042),6,.08,side<0)
  }
  for(let j=1;j<12;j++){
   const u=j/12
   skin(ship,iron,1,9,(s,v)=>hull(u+(s-.5)*.005,v,side,.032),.15,1,side<0)
   const [x,y,z]=hull(u,1,side,.036)
   bar(ship,brass,[x,y,z],[x,y+.297,z],.023)
   disc(ship,brass,x,y-.13,z,.043,.085,8)
  }
  tube(ship,brass,Array.from({length:25},(_,i)=>{const [x,y,z]=hull(i/24,1,side,.036);return [x,y+.297,z]}),.035,32)
  for(let i=-4;i<=4;i++){
   const [x,y,z]=hull(.5+i*.057,.58,side,.012)
   const port=group(ship,x,y,z)
   port.rotation.y=side===1?x*.067:PI-x*.067
   disc(port,iron,0,0,0,.174,.089)
   disc(port,i%3?glow:glass,0,0,.051,.125,.021)
   ring(port,gold,0,0,.072,.136,.025,16)
   box(port,brass,0,0,.085,.014,.245,.012)
  }
 }
 skin(ship,wood,42,3,(u,v)=>{const [x,y,z]=hull(u,1,1);return [x,y,(1-2*v)*z]},6,1)
 box(ship,pitch,0,-.694,0,5.1,.175,.136,.029)
 for(const end of [-1,1]){
  const cabin=group(ship,end*2.23,.935,0)
  box(cabin,oak,0,.352,0,1.63,.691,1.25,.078)
  for(let j=-2;j<=2;j++){
   const x=j*.303
   for(const sign of [-1,1]){
    box(cabin,iron,x,.375,.627*sign,.286,.434,.045,.014)
    box(cabin,j===1?glass:glow,x,.375,.656*sign,.23,.363,.026,.016)
    box(cabin,brass,x,.38,.682*sign,.019,.371,.015)
   }
  }
  box(cabin,brass,0,.71,0,1.84,.088,1.46,.028)
  box(cabin,tar,0,.78,0,1.93,.11,1.5,.038)
  for(let j=-2;j<=2;j++)box(cabin,copper,j*.396,.835,0,.037,.04,1.47)
  for(const z of [-.37,.37]){
   cylinder(cabin,brass,end*.499,1.016,z,.087,.126,.359,12)
   cylinder(cabin,iron,end*.499,1.213,z,.138,.116,.106,12)
  }
 }
 const rotors=[]
 for(const end of [-1,1])for(const face of [-1,1]){
  const motor=group(ship,end*3.43,.465,face*1.03)
  motor.rotation.y=(face<0?PI:0)+end*.34
  bar(motor,iron,[-.38,.46,-.68],[0,0,0],.08)
  bar(motor,brass,[.18,.48,-.66],[0,0,0],.065)
  disc(motor,tar,0,0,0,.324,.712,24)
  for(let i=-3;i<=3;i++)disc(motor,Math.abs(i)===3?brass:steel,0,0,.097*i,.343,.04,20)
  disc(motor,copper,0,0,.373,.22,.143)
  const rotor=new T.Group()
  for(let j=0;j<4;j++){
   const blade=group(rotor);blade.rotation.z=j*PI/2
   const twist=group(blade);twist.rotation.y=.34
   profile(twist,plank,[[-.045,.08],[-.109,.423],[-.052,.884],[.036,.937],[.13,.917],[.132,.692],[.06,.09]],.053)
   profile(twist,gold,[[-.074,.799],[-.045,.886],[.037,.939],[.131,.919],[.132,.792]],.067)
   box(blade,brass,0,.215,0,.16,.079,.104,.016)
  }
  disc(rotor,iron,0,0,0,.159,.176);disc(rotor,gold,0,0,.108,.112,.09,8)
  rotors.push(localBatch(rotor,motor,0,0,.465))
 }
 // Bow stem, navigation lights and a curved brass keel shoe.
 tube(ship,brass,[[-4.99,1.77,0],[-4.34,1.51,0],[-3.84,.02,0],[-2.16,-.762,0],[2.18,-.762,0],[3.83,.02,0],[4.45,1.53,0]],.08,34)
 lamp(ship,-4.25,1.56,0);lamp(ship,4.23,1.54,0)
 localBatch(ship,scene,-1.71,0,-4.87)
 ship.rotation.y=.094
 // Planks have unique grain offsets instead of a repeated board-length decal.
 function board(p,m,x,y,z,w,h,d){
  const b=box(p,m,x,y,z,w,h,d,.016),{uv,position}=b.geometry.attributes
  const start=random(),row=random()
  for(let j=0;j<position.count;j++){
   const axis=Math.floor(j/32),px=position.getX(j),py=position.getY(j),pz=position.getZ(j)
   uv.setXY(j,start+(axis===0?pz:px)*.44,row+(axis===1?pz:py)*.75)
  }
  return b
 }
 const berth=group(scene)
 const moor=[]
 function post(x,z,high=1.03){
  const p=group(berth,x,0,z)
  box(p,pitch,0,high*.5-.34,0,.274,high+.73,.274,.031)
  for(const y of [.081,high-.184,high])box(p,iron,0,y,0,.321,.093,.321,.015)
  for(let k=0;k<4;k++)ring(p,rope,0,high-.386+k*.048,0,.192,.026,12).rotation.x=PI/2
  box(p,brass,0,high+.053,0,.306,.032,.306,.011)
  for(const y of [.075,high-.184])disc(p,steel,0,y,.164,.032,.031,6)
  shadow(x,0,z,.72,.72)
  return p
 }
 // The berth is let into the roof of the Forge. The central causeway
 // changes stone at its edges, but the roof continues to both outer walls.
 // Carry the foreground past the lowest orbit so the camera always cuts
 // through solid paving, including at the two ends of the bridge beam.
 const roof=group(berth),halfRoof=9.25,front=11.262
 const slate=mat.stone.clone()
 slate.color.setHex(0x9aabc1)
 box(roof,mat.darkstone,0,-1.97,(1.872+front)/2,2*halfRoof,3.69,front-1.872)
 function pave(left,right,z,depth,shoulder){
  let x=left
  while(x<right-.03){
   let width=.86+.64*random()
   if(right-x-width<.53)width=right-x
   const m=shoulder?(random()<.72?slate:mat.stone):(random()<.39?mat.trim:mat.stone)
   stone(roof,m,x+width/2,-.204,z,width,.407,depth)
   x+=width
  }
 }
 for(let j=0;j<15;j++){
  const z=2.185+j*.626
  const left=-5.96+Math.min(6,max(0,j-3))*.448,right=5.64-Math.min(8,max(0,j-1))*.536
  pave(-halfRoof,left,z,.626,true)
  pave(left,right,z,.626,false)
  pave(right,halfRoof,z,.626,true)
  for(const s of [-1,1]){
   stone(roof,mat.trim,s*(halfRoof-.184),.028,z,.367,.098,.624)
   if(j%2===0)stone(roof,mat.darkstone,s*(halfRoof-.11),-.336,z,.294,.495,1.244)
  }
 }
 // The old wind rose is set into the stone approach. The eight broad points
 // share the ship's crest, with short bronze half-winds between them.
 const compass=group(berth,-.491,.009,4.889)
 compass.rotation.x=-PI/2
 compass.rotation.z=.14
 const enamel=mat.darkstone.clone()
 enamel.color.setHex(0x41616a);enamel.roughness=.48;enamel.metalness=.19
 for(const [m,r,z] of [[iron,1.49,-.013],[brass,1.443,-.009],[enamel,1.376,-.004]])
  disc(compass,m,0,0,z,r,.041,80)
 for(const [m,r,t] of [[brass,1.352,.012],[brass,1.104,.013],[copper,1.057,.011],
   [brass,.687,.015],[brass,.627,.009]])ring(compass,m,0,0,.019,r,t,72)
 for(let j=0;j<64;j++){
  const mark=group(compass);mark.rotation.z=j*tau/64
  const len=j%4?.049:.114
  box(mark,brass,0,1.061-len/2,.021,.014,len,.009)
  if(j%4)continue
  disc(mark,steel,0,1.409,.017,.021,.02,6)
  if(j%16)disc(mark,gold,0,1.229,.023,.026,.014,8)
  const radius=j%8?.534:j%16?.836:1.067,w=j%8?.086:.137
  for(const s of [-1,1])
   profile(mark,s<0?gold:copper,[[0,.133],[s*w,.327],[0,radius]],.008,0,0,.026,.002)
 }
 disc(compass,iron,0,0,.028,.247,.023,32)
 ring(compass,brass,0,0,.042,.217,.016,32)
 disc(compass,brass,0,0,.049,.144,.019,16)
 disc(compass,copper,0,0,.063,.072,.019,8)
 // Engraved cardinal points, drawn as strokes to stay sharp while orbiting.
 const cardinal=[
  [[-.061,-.076],[-.061,.076],[.061,-.076],[.061,.076]],
  [[.062,.076],[-.053,.076],[-.053,0],[.04,0],[-.053,0],[-.053,-.076],[.062,-.076]],
  [[.059,.076],[-.044,.076],[-.061,.022],[-.014,0],[.042,-.009],[.059,-.067],[-.056,-.076]],
  [[-.08,.076],[-.046,-.076],[0,.029],[.046,-.076],[.08,.076]]
 ]
 for(let j=0;j<4;j++){
  const glyph=group(compass,1.226*sin(j*PI/2),1.226*cos(j*PI/2),.027)
  for(let k=1;k<cardinal[j].length;k++)
   bar(glyph,gold,[...cardinal[j][k-1],0],[...cardinal[j][k],0],.012,6)
 }
 const edgeRow=[[-6.14,4.26],[-6.91,4.93],[-7.03,5.69],[-7.23,5.69],[-7.23,5.69],
  [-7.23,5.69],[-7.23,5.69],[-7.23,5.69],[-7.23,5.69],[-6.95,5.69],[-6.37,5.69],[-6.19,5.69]]
 for(let row=0;row<edgeRow.length;row++){
  const [lo,hi]=edgeRow[row],z=-2.039+row*.34
  // Splayed corners run out to the mooring platforms on either side of
  // the timber inset. Keep the airship's boarding edge open at the back.
  const edge=halfRoof-.105*max(0,9-row)-.193*max(0,5-row)
  for(const [a,b] of [[-edge,lo],[hi,edge]]){
   const center=(a+b)/2
   box(roof,mat.darkstone,center,-.985,z,b-a,1.72,.34)
   stone(roof,slate,center,-.208,z,b-a,.396,.34)
   const seam=b<0?b:a
   box(roof,brass,seam,.001,z,.045,.024,.339)
  }
  let x=lo
  while(x<hi-.03){
   let w=2.15+random()*1.96
   if(hi-x-w<1.4)w=hi-x
   board(berth,[plank,wood,wood,oak][Math.floor(random()*4)],x+w*.5,-.098,z,w-.014,.19,.333)
   for(const sx of [x+.095,x+w-.095])cylinder(berth,iron,sx,0,z,.023,.024,.01,6)
   x+=w
  }
 }
 for(const x of [-6.76,-5.02,-2.57,0,2.48,4.16,5.28]){
  box(berth,pitch,x,-.329,-.095,.261,.321,abs(x)>5?3.57:4.42,.024)
  beam(berth,oak,[x,-2.95,1.6],[x,-.41,-1.71],.273)
  for(let j=0;j<9;j++)
   stone(berth,mat.darkstone,x,-.731-j*.596,.965,1.012-j*.027,.598,1.462-j*.035)
 }
 board(berth,pitch,-.96,-.301,-2.17,10.52,.385,.252)
 board(berth,oak,-.19,-.317,1.713,11.84,.364,.29)
 for(const [x,z] of [[-6.659,-1.566],[-3.48,-1.901],[.15,-1.901],[3.66,-1.901]]){
  const p=post(x,z)
  moor.push([x,.81,z])
  if(x< -6||x>3)lamp(p,0,1.08,0,true)
 }
 for(const points of [[[-7.44,-1.36],[-8.02,-.298],[-8.61,.983],[-8.76,2.59],[-8.76,4.32],[-8.76,6.15]],
   [[5.82,-1.846],[7.19,-1.723],[8.04,-.263],[8.61,1.184],[8.76,2.71],[8.76,4.63],[8.76,6.51]]]){
  let previous
  for(const [j,[x,z]] of points.entries()){
   const p=post(x,z,.962)
   if(j===1||j===4)lamp(p,0,1.034,0,j===4)
   if(previous)for(const h of [.39,.8])drape(berth,hemp,[previous[0],h,previous[1]],[x,h,z],.119,.038)
   previous=[x,z]
  }
 }
 for(const [i,j] of [[0,1],[2,3]])drape(berth,hemp,moor[i],moor[j],.237,.038)
 // The boarding ramp rests on the dock and reaches over the rising gunwale.
 const bridge=group(berth,-1.73,.047,-1.83)
 bridge.rotation.x=.445;bridge.rotation.y=.048
 for(let i=0;i<12;i++)board(bridge,i%4===2?plank:wood,0,0,-i*.195,1.74,.093,.187)
 for(const side of [-1,1]){
  box(bridge,pitch,side*.77,-.077,-1.069,.149,.148,2.395,.019)
  for(const z of [0,-1.05,-2.122])box(bridge,iron,.821*side,.32,z,.063,.731,.067,.011)
  bar(bridge,brass,[.821*side,.67,0],[.821*side,.67,-2.122],.043)
 }
 function crate(parent,x,y,z,s=1,yaw=0){
  const p=group(parent,x,y,z);p.scale.setScalar(s);p.rotation.y=yaw
  box(p,oak,0,.446,0,.868,.872,.868,.016)
  for(let i=-2;i<=2;i++){
   board(p,i%2?wood:plank,0,.89,i*.168,.883,.057,.163)
   board(p,wood,0,.455+i*.164,.437,.88,.157,.039)
  }
  for(const side of [-1,1]){
   for(const y of [.069,.85]){
    box(p,wood,0,y,side*.457,.987,.128,.075,.009)
    box(p,oak,side*.447,y,0,.086,.128,.869,.009)
   }
   for(const x of [-.406,.406]){
    box(p,plank,x,.465,side*.465,.109,.692,.074,.009)
    for(const y of [.069,.854])disc(p,iron,x,y,side*.502,.026,.018,6)
   }
   box(p,iron,side*.273,.476,0,.053,.938,.951)
   for(const y of [.07,.849])disc(p,brass,side*.273,y,.501,.022,.025,6)
   box(p,plank,side*.454,.456,0,.081,.114,1.016,.01).rotation.x=side*.804
  }
  box(p,plank,0,.449,.51,1.018,.119,.051,.008).rotation.z=.726
  const label=group(p,.198,.632,.536);label.rotation.z=-.106
  box(label,parchment,0,0,0,.249,.168,.012)
  for(const y of [-.043,-.013,.017,.047])box(label,ink,.029,y,.008,.119,.008,.005)
  disc(label,red,-.069,-.008,.017,.036,.017,8)
  return p
 }
 function cask(x,z,s=1){
  const p=group(berth,x,0,z);p.scale.setScalar(s)
  for(let i=0;i<14;i++){
   const a=i*tau/14
   skin(p,i%3?wood:oak,1,5,(u,v)=>{
    const b=a+(.019+u*.965)*tau/14,r=.387+.077*sin(PI*v)
    return [r*sin(b),v*1.114,r*cos(b)]
   },.16,.64)
  }
  cylinder(p,pitch,0,.55,0,.374,.374,1.092,14)
  for(const y of [.059,.273,.838,1.077]){
   const r=.394+.078*sin(y*PI/1.114)
   cylinder(p,iron,0,y,0,r,r,.063,14)
   ring(p,steel,0,y+.026,0,r,.008,14).rotation.x=PI/2
  }
  for(let k=-2;k<=2;k++)board(p,plank,0,1.097,k*.14,sqrt(.524-.078*k*k),.036,.135)
  cylinder(p,brass,.201,1.123,.085,.052,.052,.029,8)
  shadow(x,0,z,1.81*s,1.67*s)
 }
 function coil(x,y,z,r,count){
  const trail=[]
  for(let i=0;i<=count*21;i++){
   const a=i*tau/21,dist=r-.051*i/21
   trail.push([x+dist*cos(a),y+.035+.008*sin(a*3),z+dist*.86*sin(a)])
  }
  tube(berth,hemp,trail.map(([a,b,c])=>[a,b-.019,c]),.027,trail.length)
  tube(berth,rope,trail,.023,trail.length)
  tube(berth,rope,[trail[0],[x+r+.03,y+.037,z-.29],[x+r-.22,y+.032,z-.47],[x-.32,y+.027,z-.61]],.024)
  shadow(x,y,z,2.32*r,1.88*r)
 }
 for(const [x,z,s,yaw] of [[-5.6,1.48,.98,-.14],[-4.48,1.71,.85,.09],[-5.59,1.45,.676,.11],
  [2.94,2.74,.86,.17],[3.96,2.55,1.06,-.07],[4,2.52,.77,.18],[3.51,3.58,.696,-.23],
  [2.626,-1.375,.61,.04],[-4.69,-1.326,.68,-.14]]){
  const y=x===4?.999:x===-5.59?.936:0
  crate(berth,x,y,z,s,yaw);shadow(x,y,z,s*2.17,s*2.14)
 }
 for(const a of [[-6.222,.356,1.01],[-6.148,-.746,.726],[2.24,3.512,.819],[4.778,1.94,.72],[-3.323,4.442,.86]])cask(...a)
 coil(-2.658,.002,.479,.484,6);coil(2.7,0,1.349,.39,5);coil(-3.35,.977,4.43,.246,3)
 coil(1.95,0,-1.237,.361,5)
 // Keep cargo on the shoulders outside the marked route to the compass.
 for(const [x,z,yaw] of [[-7.41,1.756,.184],[6.15,1.74,-.19],[6.878,1.02,.103]]){
  crate(berth,x,0,z,.91,yaw)
  shadow(x,0,z,1.86,1.64)
 }
 cask(-6.988,2.88,.785)
 cask(5.56,2.775,.871)
 coil(5.556,.985,2.782,.242,3)
 // The crane's triangulated oak jib carries the moving block over open sky.
 const crane=group(berth,4.77,0,.194)
 crane.rotation.y=.38
 shadow(4.77,0,.194,2.57,2.24)
 for(const [m,y,r,h] of [[iron,.113,.804,.226],[brass,.261,.681,.083],[oak,.46,.563,.326],[iron,.657,.641,.157]])
  cylinder(crane,m,0,y,0,r,r,h,20)
 for(let j=0;j<14;j++)cylinder(crane,steel,.694*sin(j*tau/14),.244,.694*cos(j*tau/14),.041,.041,.045,6)
 box(crane,oak,0,2.796,0,.403,4.31,.444,.034)
 for(const y of [.831,1.978,2.46,3.764,4.72,4.888]){
  box(crane,iron,0,y,0,.477,.123,.505,.015)
  for(const x of [-.148,.148])disc(crane,brass,x,y,.26,.038,.034,6)
 }
 for(const face of [-1,1]){
  const z=.267*face
  beam(crane,plank,[-.71,1.682,z],[3.37,4.394,z],.225,.139)
  beam(crane,wood,[0,.913,z],[1.948,3.446,z],.164,.116)
  beam(crane,iron,[.196,2.323,z],[3.29,4.38,z],.078,.158)
  bar(crane,hemp,[0,4.83,z],[3.324,4.449,z],.036)
  bar(crane,hemp,[0,4.732,z],[-.692,1.715,z],.036)
  for(const [x,y] of [[0,2.182],[1.932,3.445],[3.284,4.35],[-.599,1.77]]){
   disc(crane,iron,x,y,z,.185,.195,10)
   disc(crane,gold,x,y,face*.393,.077,.073,8)
  }
 }
 for(let i=0;i<3;i++)box(crane,iron,-.608,1.058+i*.208,0,.438,.193,.72,.019)
 for(const [x,y] of [[0,4.853],[3.297,4.425]]){
  disc(crane,iron,x,y,0,.234,.374)
  disc(crane,brass,x,y,.207,.186,.059)
  disc(crane,steel,x,y,.26,.068,.057,6)
 }
 bar(crane,iron,[0,4.84,-.04],[0,5.858,-.04],.043)
 pennon(crane,0,5.816,-.04,1.641,.643)
 bar(crane,hemp,[.18,1.268,0],[.212,4.893,0],.036)
 drape(crane,rope,[0,5.075,0],[3.32,4.634,0],.062,.039)
 const cargo=new T.Group()
 crate(cargo,0,-1.819,0,1.233)
 for(const x of [-.519,.519])for(const z of [-.512,.512]){
  bar(cargo,hemp,[x,-.713,z],[0,0,0],.034)
  ring(cargo,brass,x,-.691,z,.056,.023,9)
 }
 ring(cargo,iron,0,.044,0,.096,.032)
 disc(cargo,brass,0,.244,0,.16,.162)
 disc(cargo,iron,0,.244,.095,.119,.046)
 disc(cargo,steel,0,.244,.15,.061,.042,6)
 localBatch(cargo,crane,3.36,2.031,0)
 const falls=[-.095,.095].map(x=>rigged(cylinder(crane,hemp,3.36+x,3.6,0,.033,.033,1,8)))
 const seats=[[-.468,0,1.718,-.524],[-4.624,0,-.069,-1.16],[3.543,0,.15,1.207],
  [.642,0,-.723,.991],[-3.712,0,2.859,-1.124]]
 // The gangway moves with the airship. Porters come from the tower along
 // the fixed stone causeway, splitting around the compass and capstan.
 const east=[[-.32,0,10.91],[.18,0,6.412],[.418,.032,5.385],[.472,.032,4.431],[.463,0,3.636]]
 const west=[[-1.41,0,10.91],[-1.35,0,6.421],[-1.612,.032,5.398],[-1.774,.032,4.673],[-2.001,0,3.921]]
 const routes=[
  [...east,[.428,0,2.86],[.228,0,2.091],[-.075,0,1.796]],
  [...west,[-2.507,0,2.621],[-3.456,0,1.05],[-3.847,0,.384]],
  [...east,[.832,0,2.849],[1.332,0,1.844],[1.81,0,1.103],[2.334,0,.48],[2.954,0,.189]],
  [...east,[.426,0,2.242],[.22,0,1.465],[-.291,0,.472],[-.249,0,-.236],[.099,0,-.688]],
  [...west,[-2.377,0,3.362],[-3.071,0,2.981]],
 ].map((path,i)=>[...path,seats[i].slice(0,3)])
 const stations=seats.map(([x,y,z,yaw])=>{const p=group(scene,x,y,z);p.rotation.y=yaw;return p})
 // A geared capstan and a hand wheel with turned grips on the dock side.
 const capstan=stations[0]
 // A turned rest on the idle side of the winch. The other four birds
 // use the unobstructed timber lids of nearby cargo, clear of the rigging.
 box(capstan,oak,-.626,.691,1.039,.634,.106,.161,.014)
 bar(capstan,brass,[-.839,.719,1.039],[-.839,1.082,1.039],.049)
 bar(capstan,plank,[-1.051,1.081,1.039],[-.627,1.081,1.039],.062)
 const rest=vec(-.839,1.143,1.039).applyQuaternion(capstan.quaternion).add(capstan.position)
 const perches=[
  [...rest.toArray(),.366],
  [-6.273,1.115*1.01,.356,.652],
  [4,.999+.77*.9185,2.52,-.689],
  [2.626,.61*.9185,-1.375,-.625],
  [-5.59,.936+.676*.9185,1.45,.593]
 ]
 const helm=new T.Group()
 for(const s of [-1,1]){
  box(capstan,pitch,s*.349,.466,.949,.139,.933,.316,.014)
  box(capstan,iron,s*.349,.139,.933,.191,.158,.458,.017)
  beam(capstan,wood,[s*.518,.022,1.332],[s*.349,.806,.94],.117,.135)
 }
 for(const [m,r,z,d] of [[iron,.35,.829,.079],[hemp,.279,1.08,.413],[brass,.346,1.301,.087],[iron,.096,.875,.784]])
  disc(capstan,m,0,1.014,z,r,d,24)
 for(let j=0;j<8;j++)ring(capstan,rope,0,1.014,.897+.049*j,.277,.024,20)
 disc(capstan,oak,0,1.014,1.354,.291,.029,24)
 ring(capstan,brass,0,1.014,1.378,.287,.015)
 disc(capstan,iron,0,1.014,1.385,.152,.063,10)
 disc(capstan,gold,0,1.014,1.433,.093,.054,8)
 for(let j=0;j<8;j++)disc(capstan,steel,.236*sin(j*PI/4),1.014+.236*cos(j*PI/4),1.385,.025,.031,6)
 box(capstan,oak,0,.762,.903,.93,.13,.303,.025)
 ring(helm,brass,0,0,0,.327,.042)
 ring(helm,wood,0,0,-.011,.337,.031)
 for(let j=0;j<8;j++){
  const s=group(helm);s.rotation.z=j*PI/4
  cylinder(s,wood,0,.21,0,.026,.036,.41,9)
  cylinder(s,brass,0,.401,0,.037,.038,.056,9)
 }
 disc(helm,iron,0,0,0,.113,.179)
 disc(helm,brass,0,0,-.109,.082,.047,8)
 localBatch(helm,capstan,0,1.014,.592)
 shadow(-.93,0,2.61,2.18,1.91)
 const operator=stations[2]
 box(operator,tar,0,.472,.81,.672,.828,.317,.035)
 box(operator,brass,0,.883,.81,.693,.07,.348,.014)
 const lever=new T.Group()
 for(const s of [-1,1]){
  box(lever,iron,.213*s,.189,0,.057,.466,.059,.01)
  disc(operator,steel,.213*s,.763,.626,.091,.094)
 }
 bar(lever,plank,[-.332,.376,0],[.332,.376,0],.045)
 localBatch(lever,operator,0,.77,.612)
 const table=(p,w,h,z)=>{
  for(const x of [-w*.41,w*.41])for(const side of [-1,1]){
   box(p,oak,x,h*.5,z+.312*side,.104,h,.112,.01)
   box(p,iron,x,.085,z+.312*side,.137,.138,.143,.015)
   shadow(x,0,z+.312*side,.49,.49,p)
  }
  shadow(0,0,z,1.75*w,1.62,p)
  for(let j=-2;j<=2;j++)board(p,j===-2?oak:plank,0,h-.06,z+j*.181,w,.12,.178)
 }
 const chart=stations[3]
 table(chart,1.73,.924,.868)
 box(chart,parchment,0,.938,.862,1.14,.022,.713).rotation.y=.067
 for(const x of [-.54,.54])bar(chart,parchment,[x,.979,.526],[x,.979,1.22],.055)
 for(const r of [.173,.124,.049])ring(chart,ink,.025,.953,.826,r,.005,20).rotation.x=PI/2
 for(let i=0;i<16;i++)box(chart,ink,.025,.954,.826,.006,.005,i%4?.225:.376).rotation.y=i*PI/8
 cylinder(chart,blue,-.627,.997,.656,.062,.086,.149,10)
 lamp(chart,.69,.933,1.085,true)
 table(stations[4],1.268,.716,.804)
 for(const x of [-.462,.462])box(stations[4],wood,x,.824,.814,.172,.204,.753,.009)
 // Quayside wind pennant. The swallowtail flexes from the luff rather than
 // rotating around its centre like a rigid board.
 cylinder(berth,oak,-6.97,1.79,.73,.058,.093,3.58)
 cylinder(berth,gold,-6.97,3.61,.73,.022,.106,.194,10)
 pennon(berth,-6.97,3.487,.73,1.358,.548)
 // Each flexible hawser interpolates between a bollard and a fairlead on
 // the ship. The rest curve retains its slack while its far end follows roll.
 ship.updateMatrix()
 const hawsers=moor.map((a,i)=>{
  const anchor=vec(...hull([.133,.407,.643,.898][i],1,1,.029))
  const rest=anchor.clone().applyMatrix4(ship.matrix)
  const line=rigged(drape(scene,rope,a,rest.toArray(),.32,.049))
  const pos=line.geometry.attributes.position
  return {anchor,rest,pos,base:pos.array.slice()}
 })
 const moon=new T.DirectionalLight(0xb1cdff,3.48)
 moon.position.set(6.8,8.5,-10.3)
 moon.castShadow=true
 moon.shadow.mapSize.set(2048,2048)
 Object.assign(moon.shadow.camera,{left:-11,right:11,bottom:-9.4,top:10.2,near:.3,far:34})
 moon.shadow.bias=-.00021;moon.shadow.normalBias=.017
 const fill=new T.DirectionalLight(0xffd1aa,.72)
 fill.position.set(3,4.22,8.66)
 scene.add(moon,moon.target,fill,new T.HemisphereLight(0x9ebfff,0x735d72,.65))
 scene.fog=new T.FogExp2(0x455986,.008)
 // The unroofed quay is lit by the ship's windows and the quay lamps.
 for(const [x,y,z,power] of [[-2.9,2.18,-2.69,23],[3.67,2.2,1.74,13],[-4.72,1.76,2.72,11]]){
  const light=new T.PointLight(0xff963b,power,6.4)
  light.position.set(x,y,z);scene.add(light)
 }
 const arm=t=>.48*sin(1.97*t),throwAt=t=>.38*sin(1.37*t)
 function equip(i,{tool,root}){
  for(const side of [-1,1])shadow(.226*side,.002,.042,.763,.904,root)
  const held=new T.Group()
  if(i===1){
   for(const [m,z,r,length] of [[iron,.054,.06,.108],[brass,.19,.058,.257],[oak,.346,.067,.204],
    [gold,.493,.079,.202],[brass,.691,.092,.237],[iron,.811,.109,.053],[glass,.842,.093,.015]])
    disc(held,m,0,0,z,r,length)
   for(const z of [.117,.244,.421,.571,.798])disc(held,gold,0,0,z,z>.5?.108:.082,.029)
   bar(held,oak,[.016,-.034,.35],[.117,-.169,.336],.027)
  }else if(i===3){
   bar(held,ink,[0,0,0],[0,.308,-.172],.012)
   profile(held,canvas,[[0,.22],[-.057,.323],[-.039,.501],[.052,.44],[.025,.302]],.008,0,0,-.115,.003).rotation.x=-.198
  }else if(i===4){
   box(held,canvas,0,0,0,.496,.308,.396,.026)
   for(const x of [-.153,.153])box(held,hemp,x,0,0,.026,.325,.411,.006)
   box(held,hemp,0,.003,0,.51,.326,.015)
   cylinder(held,red,0,.176,0,.05,.057,.028,8)
  }else return
  batch(held);tool.add(held)
 }
 const toward=vec(),tip=vec()
 function pose(i,t,{left,right,torso,head,rightEye,tool,grip,flat}){
  const s=sin(t*2.17)
  if(i===0){
   const a=arm(t)
   torso.rotation.set(.247,.056*sin(t*1.92),-.061*sin(t*1.97))
   head.rotation.set(.124,.13*sin(t*1.27),.04*s)
   for(const hand of [left,right]){
    const k=hand===left?1:-1
    hand.position.set(k*.327*cos(a),1.014+k*.327*sin(a),.592)
    grip(hand,-sin(a),cos(a),0,.042)
   }
  }else if(i===1){
   // Place the eyecup at the right eye, then solve both forearms to
   // fixed points along the telescope as the lookout sweeps the horizon.
   torso.rotation.set(.02,.144*sin(.758*t),0)
   head.rotation.set(-.231+.057*sin(.82*t),.15*sin(.758*t),.025)
   tool.quaternion.copy(torso.quaternion).multiply(head.quaternion)
   tool.position.copy(rightEye).multiply(head.scale)
   tool.position.z+=.072 // Leave room for the brow and nose behind the eyecup.
   tool.position.applyQuaternion(head.quaternion).add(head.position)
    .applyQuaternion(torso.quaternion).add(torso.position)
   // Between the brass collars and around the angled wooden handle.
   right.position.set(0,0,.18).applyQuaternion(tool.quaternion).add(tool.position)
   tip.set(0,0,1).applyQuaternion(tool.quaternion)
   grip(right,tip.x,tip.y,tip.z,.056)
   left.position.set(.082,-.122,.341).applyQuaternion(tool.quaternion).add(tool.position)
   tip.set(-.101,.135,.014).applyQuaternion(tool.quaternion)
   grip(left,tip.x,tip.y,tip.z,.027)
  }else if(i===2){
   const a=throwAt(t)
   torso.rotation.x=.237+.104*sin(t*1.37)
   head.rotation.set(-.192-.08*s,.338,0)
   for(const hand of [left,right]){
    hand.position.set(hand===left?.211:-.211,.77+.376*cos(a),.612+.376*sin(a))
    grip(hand,hand===left?-1:1,0,0,.045)
   }
  }else if(i===3){
   torso.rotation.x=.352+.027*s
   head.rotation.set(.25,.068*sin(4*t),0)
   tool.position.set(-.083+.121*sin(1.88*t),.954+.006*abs(sin(t*8)),.752+.045*sin(5*t))
   right.position.copy(tool.position).add(tip.set(0,.136,-.076))
   grip(right,0,.308,-.172,.012)
   left.position.set(.367,.991,.676)
   flat(left)
   left.rotation.set(-PI/2,0,PI/2,'ZXY')
  }else{
   const rise=.5-.5*cos(t*2.13)
   torso.rotation.x=.304-.165*rise
   head.rotation.set(.189,-.09*rise,0)
   tool.position.set(0,.872+.308*rise,.731-.235*rise)
   for(const hand of [right,left]){
    hand.position.set(hand===left?.29:-.29,.02,-.018).add(tool.position)
    flat(hand)
    hand.rotation.x=-.64
   }
  }
 }
 function update(t,active=[]){
  ship.position.y=.055+.069*sin(t*.974)
  ship.rotation.z=.012*sin(t*.751)
  ship.rotation.x=.023*sin(t*.923)
  ship.updateMatrix()
  for(const {anchor,rest,pos,base} of hawsers){
   toward.copy(anchor).applyMatrix4(ship.matrix).sub(rest)
   for(let i=0;i<pos.count;i++){
    const u=Math.floor(i/7)/12
    pos.setXYZ(i,base[i*3]+toward.x*u,base[i*3+1]+toward.y*u,base[i*3+2]+toward.z*u)
   }
   pos.needsUpdate=true
  }
  for(const [i,rotor] of rotors.entries())rotor.rotation.z=(i%2?-1:1)*(t*2.657+.106*sin(t*.82))
  for(const {g,w,h,lo,hi,phase} of flags){
   const {position,uv}=g.attributes
   for(let j=0;j<position.count;j++){
    const u=uv.getX(j),v=lo+(hi-lo)*uv.getY(j)
    const wind=phase+5.63*t-u*8.18+v*.433
    position.setXYZ(j,w*u*(1-.231*(1-abs(2*v-1))*u**4),
     h*(v-1)+u*(.058*sin(wind)+.022*sin(2.1*wind)),u*(.188*sin(wind)+.062*sin(wind*2.1)))
   }
   position.needsUpdate=true;g.computeVertexNormals()
  }
  helm.rotation.z=active[0]?arm(t):0
  lever.rotation.x=active[2]?throwAt(t):0
  cargo.position.set(3.338+.108*sin(.916*t),2.18+(active[2]?-.768*cos(t*1.37):.043*sin(t*1.29)),.111*sin(1.19*t))
  cargo.rotation.set(.042*sin(t*1.19),.163*sin(.783*t),-.046*sin(t*.916))
  for(const [i,fall] of falls.entries()){
   const dx=i?.095:-.095
   tip.set(dx,.239,0).applyQuaternion(cargo.quaternion).add(cargo.position)
   toward.set(3.298+dx,4.411,0).sub(tip)
   fall.position.copy(tip).addScaledVector(toward,.5)
   fall.scale.y=toward.length()
   fall.quaternion.setFromUnitVectors(up,toward.normalize())
  }
 }
 return {seats,routes,perches,pose,equip,update,turnScale:.76,target:[0,2.047,.1],azimuth:-.15,elevation:.307,distance:21.89,
  exposure:1.045}
}
