// The apothecary is built around the retort and the stone passage behind it.
// Workbench coordinates are local to each worker, with +Z facing the bench.
export function buildAlchemy(kit){
 const {T,scene,mat,group,mesh,box,cylinder,stone,rod,batch,random,shadow}=kit
 const {sin,cos,PI,sqrt}=Math, TAU=PI*2
 const {wood,iron,black,steel,copper,brass,gold,trim,darkstone}=mat
 const seats=[[-.48,0,.96,.15],[-3.72,0,-.89,1.39],[3.48,0,.95,.44],[-4.48,0,1.65,-.46],[5.32,0,-1.84,1.98]]
 const v=(...p)=>new T.Vector3(...p)
 const root=group(scene),time={value:0},animated=[]
 const paint=(color,roughness=.69,metalness=.03,glow=0,power=0)=>new T.MeshStandardMaterial({
  color,roughness,metalness,emissive:glow,emissiveIntensity:power
 })
 const enamel=paint(0x195052,.36,.49),wax=paint(0xf3d9aa),paper=paint(0xdbc595,.74,.02,0xffc374,.14)
 const berry=paint(0x62243a),leaf=paint(0x2c622f),sage=paint(0x7f923e),moss=paint(0x355223)
 const fire=paint(0xff841d,.6,0,0xff6711,3),flame=paint(0xffeb8b,.5,0,0xffb337,5.1)
 const luminous=paint(0x1b9790,.27,.11,0x24efc6,1.15)
 const teal=paint(0x1dbc82,.19,.23,0x1dbc82,.28),purple=paint(0xa652cf,.19,.23,0xa652cf,.28)
 const bark=mat.wood.clone()
 bark.color.multiplyScalar(.49)
 const flow=paint(0x7317c0,.22,.08,0xb735fb,1.14)
 const basicBall=new T.SphereGeometry(1,10,7),bead=new T.IcosahedronGeometry(1)
 function oval(p,m,x,y,z,w,h=w,d=w,shape=w<.09?bead:basicBall){
  const a=mesh(p,shape,m,x,y,z)
  a.scale.set(w,h,d)
  return a
 }
 function bar(p,m,a,b,r,n=9){return rod(p,m,v(...a),v(...b),r,n)}
 function ring(p,m,x,y,z,r,t,flat=true,n=32){
  const o=mesh(p,new T.TorusGeometry(r,t,7,n),m,x,y,z)
  if(flat)o.rotation.x=-PI/2
  return o
 }
 function lathe(p,m,x,y,z,profile,n=18){
  const geo=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),n)
  return mesh(p,geo,m,x,y,z)
 }
 function line(p,m,r,points,n=28,s=9){
  const spline=new T.CatmullRomCurve3(points.map(a=>v(...a)))
  return mesh(p,new T.TubeGeometry(spline,n,r,s),m)
 }
 function motion(p,x,y,z,build){
  const a=new T.Group()
  build(a)
  batch(a)
  a.userData.dynamic=true
  p.add(a);a.position.set(x,y,z)
  return a
 }
 function light(p,x,y,z,c,power,range){
  const o=new T.PointLight(c,power,range)
  p.add(o);o.position.set(x,y,z)
  return o
 }
 function station(i){
  const [x,y,z,yaw]=seats[i],p=group(root,x,y,z)
  p.rotation.y=yaw
  return p
 }
 const stations=seats.map((_,i)=>station(i))
 // The concealed end of the arcade leads into the aisle to the left of
 // the regulator. Stay behind the mixing hearth on the way to the two desks.
 const arcade=[[-5.18,0,-15.61],[-5.21,0,-10.44],[-5.19,0,-6.83],[-5.08,0,-4.677],[-4.955,0,-3.51]]
 const aisle=[...arcade,[-5.002,0,-2.337],[-5.014,0,-1.184],[-4.831,0,-.315],[-4.581,0,.093]]
 const circle=[...aisle,[-3.706,0,.333],[-2.648,0,.291],[-1.856,0,.131]]
 const east=[...circle,[-1.033,0,-.176],[.353,0,-.269],[1.453,0,.144],[2.129,0,.159]]
 const routes=[
  [...circle,[-1.237,0,.211],[-.739,0,.503],seats[0].slice(0,3)],
  [...arcade,[-4.741,0,-2.518],[-4.463,0,-1.771],[-4.214,0,-1.27],seats[1].slice(0,3)],
  [...east,[2.841,0,.385],seats[2].slice(0,3)],
  [...aisle,[-4.399,0,.742],seats[3].slice(0,3)],
  [...east,[2.667,0,-.127],[3.372,0,-.708],[4.324,0,-1.445],seats[4].slice(0,3)]
 ]
 function stand(x,z,yaw){
  cylinder(root,brass,x,.068,z,.17,.228,.136,8)
  lathe(root,wood,x,0,z,[[.115,.117],[.132,.227],[.071,.336],[.063,.828],[.134,.967]],10)
  for(const y of [.21,.954])cylinder(root,brass,x,y,z,.14,.14,.052,10)
  cylinder(root,wood,x,1.017,z,.236,.197,.094,12)
  shadow(x,0,z,.71,.69)
  return [x,1.064,z,yaw]
 }
 function onDesk(i,x,y,z,yaw){
  const foot=stations[i].localToWorld(v(x,y,z))
  return [...foot.toArray(),yaw]
 }
 const perches=[
  stand(.899,1.86,-.82),stand(-3.531,-2.09,.257),
  onDesk(2,-.074,.821,1.197,-.541),onDesk(3,-.518,.813,1.119,.791),
  onDesk(4,.767,.883,.597,-.863)
 ]
 const ambient=new T.HemisphereLight(0xc5d9ff,0x92736f,.52)
 const moon=new T.DirectionalLight(0xc4d6ff,2.05)
 moon.position.set(4.4,7,-5.35);moon.castShadow=true
 Object.assign(moon.shadow.camera,{left:-10,right:10,top:9,bottom:-7,near:.2,far:32})
 moon.shadow.mapSize.set(2048,2048);moon.shadow.normalBias=.018;moon.shadow.bias=-.00023
 const face=new T.DirectionalLight(0xffdbb5,.78)
 face.position.set(-3,6,5)
 scene.add(ambient,moon,moon.target,face)
 scene.fog=new T.FogExp2(0x28353d,.017)
 // A shared soft sprite adds a little scattering to the steam and lamp flames.
 const rgba=new Uint8Array(64*64*4)
 for(let j=0;j<64;j++)for(let i=0;i<64;i++){
  const x=i/32-1,y=j/32-1
  rgba.set([255,255,255,255*Math.max(0,1-x*x-y*y)**3],4*(j*64+i))
 }
 const glowMap=new T.DataTexture(rgba,64,64)
 glowMap.magFilter=T.LinearFilter;glowMap.needsUpdate=true
 function halo(p,x,y,z,size,c,opacity){
  const o=new T.Sprite(new T.SpriteMaterial({color:c,opacity,map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  o.position.set(x,y,z);o.scale.setScalar(size);p.add(o)
  return o
 }
 const floor=mat.floor.clone()
 floor.color.setHex(0x848b91);floor.roughness=.62
 function pavement(x,z,w,d){
  const flags=new T.PlaneGeometry(w,d)
  const uv=flags.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*(uv.getX(i)-.5))/5.5,(-z+d*(uv.getY(i)-.5))/5.5)
  const ground=mesh(root,flags,floor,x,0,z)
  ground.rotation.x=-PI/2;ground.castShadow=false
 }
 // Continue the floor down the passage only, so it never crosses the rose window.
 pavement(0,2.3,22,16)
 pavement(-5.19,-11.2,4.16,11)
 // A brass meridian set into the slate joins the still to the mixing hearth.
 for(const r of [2.82,2.92,3.18])ring(root,brass,0,.002,.31,r,.012,true,96)
 for(let i=0;i<72;i++){
  const a=i*TAU/72
  box(root,i%6?brass:gold,3.05*sin(a),.006,.31+3.05*cos(a),i%6?.015:.041,.012,i%6?.077:.233).rotation.y=a
  if(i%6===0){
   const jewel=box(root,enamel,2.87*sin(a),.011,.31+2.87*cos(a),.115,.018,.115)
   jewel.rotation.y=a+PI/4
  }
 }
 function pier(p,x,z,h=5.9){
  for(let j=0;j<h/.51;j++)stone(p,j%5===3?darkstone:mat.stone,x,j*.51+.255,z,.69,.51,.76)
  for(const [y,w,d] of [[.16,1.03,.32],[.394,.91,.15],[.56,.815,.16],[2.91,.88,.16],[3.09,1.07,.21],[3.25,1.12,.14]])
   stone(p,trim,x,y,z,w,d,w*.91)
  for(const s of [-1,1]){
   cylinder(p,trim,x+.185*s,1.76,z+.39,.116,.138,2.35,9)
   cylinder(p,darkstone,x+.185*s,2.77,z+.39,.149,.139,.11,9)
  }
 }
 function wall(p,start,end,z,h,lo=0){
  box(p,darkstone,(start+end)/2,(lo+h)/2,z-.19,end-start,h-lo,.21)
  for(let y=lo;y<h-.01;y+=.48){
   let x=start
   while(x<end-.01){
    let w=.62+random()*.69
    if(end-x-w<.3)w=end-x
    const dh=Math.min(.48,h-y)
    // Only the exposed face needs geometry behind the columns and cabinets.
    const block=new T.PlaneGeometry(w,dh,3,3),{position,uv}=block.attributes
    const material=random()<.22?darkstone:mat.stone,depth=random()*.035,u=random(),a=random()
    for(let j=0;j<position.count;j++){
     const edgeX=Math.abs(position.getX(j))>w*.4,edgeY=Math.abs(position.getY(j))>dh*.4
     const sx=Math.sign(position.getX(j)),sy=Math.sign(position.getY(j))
     const dx=sx*(w*.5-(edgeX?0:.027)),dy=sy*(dh*.5-(edgeY?0:.027))
     position.setXYZ(j,dx,dy,edgeX||edgeY?-.038:0)
     uv.setXY(j,u+dx*.59,a+dy*.59)
    }
    block.computeVertexNormals()
    mesh(p,block,material,x+w/2,y+dh/2,z+.175+depth)
    x+=w
   }
  }
 }
 // Each pointed arch is a pair of curved ribs built up with individual voussoirs.
 function vault(p,x,z,r,spring,rise,thick=.34){
  for(const side of [-1,1]){
   const at=(u,t)=>[x+side*(r*(1-u*u)+t*(1-.77*u)),spring+rise*u+t*u]
   for(let j=0;j<9;j++){
    const a=j/9+.001,b=(j+1)/9-.001,shape=new T.Shape()
    shape.moveTo(...at(a,0));shape.lineTo(...at(a,thick));shape.lineTo(...at(b,thick));shape.lineTo(...at(b,0));shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth:.49,bevelThickness:.015,bevelSize:.012,bevelSegments:1})
    mesh(p,geo,j%4===1?mat.stone:trim,0,0,z-.24)
   }
   line(p,trim,.059,Array.from({length:11},(_,i)=>[...at(i/10,.02),z+.276]),18,7)
  }
  stone(p,trim,x,spring+rise+.095,z,.35,.43,.653)
 }
 wall(root,-10,-7.08,-5.71,7)
 wall(root,-3.26,3.14,-5.71,7)
 wall(root,3.14,9.4,-5.71,1.36)
 wall(root,3.14,9.4,-5.71,7,5.32)
 for(const x of [-7.12,-3.26,3.14,7.85])pier(root,x,-5.33)
 vault(root,-.06,-5.07,2.96,3.07,2.63,.41)
 // Deep arcade on the left with hanging amber lamps diminishing into the dark.
 const passage=group(root,-5.19,0,-5.32)
 for(const side of [-1,1]){
  const sideWall=group(passage,side*2.01,0,-5.49)
  sideWall.rotation.y=-side*PI/2
  wall(sideWall,-5.54,5.54,0,5.24)
 }
 for(let i=0;i<5;i++){
  const z=-i*2.44
  if(i)for(const s of [-1,1])pier(passage,1.9*s,z,4.63)
  vault(passage,0,z,1.59,2.98,1.84)
  box(passage,darkstone,0,4.95,z,4.09,.27,2.55)
  cylinder(passage,brass,0,4.24,z-.64,.018,.018,1.31,6)
  cylinder(passage,brass,0,3.54,z-.64,.067,.224,.19,6)
  cylinder(passage,flame,0,3.295,z-.64,.161,.119,.318,6)
  cylinder(passage,iron,0,3.1,z-.64,.176,.05,.106,6)
  halo(passage,0,3.32,z-.44,1.37,0xff9032,.35)
 }
 box(passage,black,0,2.46,-11.15,4,5,.21)
 light(passage,.02,2.73,-2.63,0xff8725,24,6.5)
 for(const s of [-1,1]){
  const side=group(root,8.16*s,0,-.51)
  side.rotation.y=-s*PI/2
  wall(side,-5.25,6.46,0,7.36)
  for(const x of [-4.5,-.36,4.06])pier(side,x,0)
  for(const x of [-2.43,1.85])vault(side,x,.23,1.81,3.09,2.01)
 }
 // Rose window over the herbarium. Stone tracery breaks the moonlight into pools.
 const rose=group(root,5.49,3.34,-5.52)
 const frame=new T.Shape([[-2.45,-2.06],[3.18,-2.06],[3.18,2.08],[-2.45,2.08]].map(a=>new T.Vector2(...a)))
 const opening=new T.Path()
 opening.absarc(0,0,1.766,0,TAU,true);frame.holes.push(opening)
 mesh(rose,new T.ExtrudeGeometry(frame,{depth:.33,bevelEnabled:false}),darkstone,0,0,-.19)
 for(const [r,w,m] of [[1.86,.169,trim],[1.7,.065,darkstone],[1.62,.032,brass],[.42,.066,trim],[.32,.03,brass]])
  ring(rose,m,0,0,.17,r,w,false,64)
 for(let j=0;j<10;j++){
  const a=j*TAU/10,g=group(rose)
  g.rotation.z=a
  bar(g,iron,[0,.42,0],[0,1.71,0],.027)
  for(const s of [-1,1])line(g,trim,.038,[[0,.42,.13],[.208*s,.81,.13],[.287*s,1.29,.13],[0,1.659,.13]],13,6)
 }
 light(rose,-.44,-.05,1.89,0x719dff,18,6.4)
 // The retort sits in a copper cradle, suspended from an iron crown.
 const still=group(root,.07,0,-2.96)
 const R=1.68,cy=2.79
 shadow(.07,0,-2.96,4.7,3.87)
 for(const [y,r,b,h,m] of [[.085,1.71,1.79,.17,darkstone],[.21,1.61,1.68,.09,trim],[.314,1.43,1.54,.14,iron],
  [.41,1.46,1.46,.063,brass],[.69,1.325,1.376,.53,enamel],[.979,1.39,1.35,.074,brass],[1.077,1.27,1.395,.137,copper],
  [1.19,.83,1.25,.124,iron],[1.355,.976,.777,.21,brass],[1.503,1.139,.984,.088,gold],
  [4.31,.689,.812,.156,brass],[4.44,.637,.75,.101,copper],[4.57,.47,.576,.199,enamel],[4.75,.571,.531,.153,gold],
  [5.019,.291,.436,.43,copper],[5.86,.225,.244,1.6,iron]])cylinder(still,m,0,y,0,r,b,h,48)
 for(let j=0;j<24;j++){
  const a=j*TAU/24
  box(still,brass,1.355*sin(a),.686,1.355*cos(a),.068,.505,.076,.009).rotation.y=a
  oval(still,gold,1.454*sin(a),.342,1.454*cos(a),.044)
  oval(still,brass,.711*sin(a),4.404,.711*cos(a),.048)
 }
 for(const side of [-1,1]){
  const x=side*1.755
  for(const z of [-.48,.48]){
   line(still,brass,.079,[[side*.77,1.32,z],[x,1.81,z],[x*1.1,2.87,z],[x*.893,3.9,z],[side*.495,4.57,z]],34)
   line(still,iron,.058,[[side*.45,4.75,z],[side*1.24,5.99,z-.29],[side*1.69,6.75,z-.41]],12)
  }
  for(const y of [1.06,2.86,4.21])bar(still,gold,[x*.958,y,0],[x*1.21,y,0],.135,14)
 }
 // Evaluate the view ray at both glass walls and at the moving liquid level.
 // The meniscus, submerged glow and reflected windows stay on the sphere as it rotates.
 const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{phase:time},
  vertexShader:`varying vec3 p, eye;
   void main(){
    p=normalize(position);
    eye=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 p, eye;
   uniform float phase;
   float level(vec2 u){
    return .055+.032*sin(5.*u.x+phase*1.37)+.021*cos(8.*u.y-phase)+.012*sin(12.*length(u)-phase*3.);
   }
   float lace(vec3 u){
    vec3 q=u*6.4+vec3(phase*.3,-phase*.91,phase*.17);
    q+=.67*sin(q.yzx*1.62);
    return pow(max(0.,1.-abs(sin(q.x)+cos(q.y)+sin(q.z))),3.);
   }
   void main(){
    vec3 n=normalize(p),i=normalize(eye);
    float edge=pow(1.-clamp(dot(-i,n),0.,1.),2.4);
    vec3 ray=refract(i,n,.81);
    float path=-2.*dot(ray,n);
    vec3 farP=n+ray*path;
    float nearH=n.y-level(n.xz),farH=farP.y-level(farP.xz);
    float wet=1.-smoothstep(-.009,.009,min(nearH,farH));
    float top=step(0.,nearH)*wet;
    vec3 hit=n+ray*clamp(-nearH/min(-.04,ray.y),0.,path);
    hit=n+ray*clamp((level(hit.xz)-n.y)/min(-.04,ray.y),0.,path);
    float swirl=lace(n)+.47*lace(.79*farP)+.26*lace(1.49*n);
    float curl=pow(.5+.5*cos(33.*length(hit.xz)+3.*sin(hit.x*6.+phase)-phase*3.),4.);
    float froth=exp(-abs(nearH)*67.)+.62*exp(-abs(farH)*50.);
    float heart=exp(-length((n.xy+vec2(.11,.67))*vec2(2.3,3.1)));
    vec3 solution=vec3(.001,.046,.009)+vec3(.002,.29,.026)*swirl+vec3(.003,.51,.068)*heart;
    solution=mix(solution,vec3(.001,.186,.029)+vec3(.023,.64,.084)*(curl+.54*lace(hit)),top);
    vec3 tint=mix(vec3(.002,.023,.011),solution,wet)+vec3(.055,.97,.21)*froth;
    vec3 r=reflect(i,n);
    float strip=exp(-abs(r.x+.79)*13.)*smoothstep(.01,.39,r.y);
    float glint=pow(max(0.,dot(r,normalize(vec3(.51,.82,.54)))),37.);
    tint+=vec3(.26,.71,.52)*(edge*.49+strip*.51+glint*1.1)+vec3(.004,.088,.036)*pow(edge,.39);
    gl_FragColor=vec4(tint,clamp(.67+wet*.31+edge*.52+glint+strip,.67,.995));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 const globe=mesh(still,new T.SphereGeometry(R,56,36),glass,0,cy,0)
 globe.castShadow=false;globe.renderOrder=2
 const retortLight=light(still,0,2.23,1.19,0x40ffad,28,6.35)
 light(still,-.94,2.99,-1.26,0x21e996,22,5.1)
 // Real bubbles have a bright curved rim, a dark centre and an offset catchlight.
 function bubbles(p,x,y,z,r,h,count,color){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)}},
   vertexShader:`varying vec3 N;
    void main(){N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 N;
    uniform vec3 tint;
    void main(){
     float f=.05+.72*pow(1.-abs(N.z),1.38)+.89*pow(max(0.,dot(N,vec3(-.48,.62,.62))),16.);
     gl_FragColor=vec4(tint*1.4,f);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`})
  const points=new T.InstancedMesh(new T.SphereGeometry(1,8,6),material,count)
  points.position.set(x,y,z);points.renderOrder=3;points.frustumCulled=false
  p.add(points)
  const data=Array.from({length:count},()=>[TAU*random(),sqrt(random()),random(),random()*.34+.22,.019+.071*random()**3])
  const dummy=new T.Object3D()
  animated.push(t=>{
   for(const [i,[a,b,c,s,w]] of data.entries()){
    const f=(c+t*s)%1,d=r*b*sqrt(1-(1-f)**2)
    dummy.position.set(d*cos(a)+.049*sin(t*3+a*19),h*(f-1),d*sin(a))
    dummy.scale.setScalar(w*(.46+.66*f)*Math.min(1,(1-f)*22))
    dummy.updateMatrix();points.setMatrixAt(i,dummy.matrix)
   }
   points.instanceMatrix.needsUpdate=true
  })
 }
 bubbles(still,0,cy+.087,0,R-.133,1.47,102,0x9effc3)
 function gauge(p,x,y,z,r,offset){
  const face=group(p,x,y,z)
  face.scale.setScalar(r)
  cylinder(face,iron,0,0,0,1,.96,.52,32).rotation.x=PI/2
  cylinder(face,paper,0,0,.265,.87,.87,.05,32).rotation.x=PI/2
  ring(face,gold,0,0,.308,.927,.097,false)
  for(let i=-10;i<=10;i++){
   const a=i*.237
   box(face,Math.abs(i)>7?berry:black,.706*sin(a),.706*cos(a),.31,.033,i%5?.124:.248,.02).rotation.z=-a
  }
  const needle=box(face,berry,0,0,.347,.078,.964,.039)
  needle.geometry.translate(0,.24,0);needle.userData.dynamic=true
  oval(face,brass,0,0,.385,.124,.124,.042)
  animated.push(t=>{needle.rotation.z=.52*sin(t*.93+offset)+.08*cos(t*8)+.22})
 }
 gauge(still,0,.68,1.493,.375,0)
 for(const side of [-1,1]){
  const X=side*2.349
  line(still,copper,.114,[[.38*side,4.65,0],[1.17*side,4.65,0],[2.04*side,4.57,0],[X,4.29,0],[X,3.71,0]],27,14)
  for(const y of [3.72,4.032,1.49,.44])cylinder(still,brass,X,y,0,.174,.174,.079,14)
  cylinder(still,iron,X,.16,0,.48,.57,.32,20)
  cylinder(still,copper,X,.698,0,.322,.416,.79,20)
  cylinder(still,brass,X,1.083,0,.401,.436,.125,22)
  cylinder(still,teal,X,1.429,0,.167,.167,.643,14)
  for(const s of [-1,1])cylinder(still,brass,X+s*.185,1.421,0,.026,.026,.621,8)
  cylinder(still,brass,X,1.783,0,.212,.247,.119,18)
  line(still,copper,.103,[[X,.67,0],[X,.69,.503],[X*.86,.59,.97],[X*.53,.56,.834]],28)
  for(const z of [.46,.78])ring(still,brass,X*(z===.46?1:.928),.659,z,.119,.036,false,14)
 }
 const coil=[]
 for(let i=0;i<=78;i++){
  const u=i/78,a=u*TAU*4,r=.441*Math.min(1,u*13,(1-u)*13)
  coil.push([2.349+r*sin(a),1.819+1.91*u,r*cos(a)])
 }
 line(still,copper,.084,coil,112,11)
 cylinder(still,luminous,2.349,2.75,0,.081,.081,1.819,14)
 bar(still,brass,[2.3,3.58,0],[2.73,3.9,.09],.071)
 gauge(still,2.772,3.975,.156,.348,2)
 cylinder(still,copper,-2.349,2.786,0,.134,.134,1.84,14)
 for(const x of [-2.682,-2.016]){
  cylinder(still,iron,x,2.697,0,.047,.047,1.774,10)
  for(const y of [2.03,3.49])box(still,brass,x, y,0,.51,.104,.18,.022)
 }
 const piston=motion(still,-2.349,2.59,0,p=>{
  cylinder(p,brass,0,0,0,.26,.26,.293,18)
  box(p,brass,0,0,0,.894,.144,.19,.015)
  for(const x of [-.336,.336])cylinder(p,steel,x,0,0,.107,.107,.274)
 })
 animated.push(t=>{piston.position.y=2.729+.478*sin(1.6*t)})
 gauge(still,-2.361,3.509,.167,.296,3)
 // A wall-mounted regulator drives the two pistons behind the retort.
 const control=stations[1]
 cylinder(control,iron,0,.56,.981,.119,.165,1.12,12)
 cylinder(control,brass,0,.069,.981,.346,.407,.138)
 cylinder(control,enamel,0,1.12,.981,.3,.3,.287,20).rotation.x=PI/2
 const valve=motion(control,0,1.115,.731,p=>{
  ring(p,copper,0,0,0,.308,.042,false)
  for(let i=0;i<6;i++){
   const a=i*PI/3
   bar(p,brass,[0,0,0],[.306*cos(a),.306*sin(a),0],.019)
  }
  cylinder(p,brass,0,0,0,.068,.068,.28).rotation.x=PI/2
 })
 line(root,copper,.096,[[-2.448,1.31,-2.78],[-2.48,1.31,-2.197],[-2.48,.97,-1.31],[-2.49,1.12,-.71],[-2.81,1.12,-.71]],25)
 const turn=t=>1.49*sin(t*1.45)
 animated.push((t,a)=>{valve.rotation.z=a[1]?turn(t):0})
 // A broad-bellied casting hangs over a bed of live embers.
 const hearth=group(stations[0],0,0,1.182)
 shadow(-.3,0,2.13,2.72,2.33)
 cylinder(hearth,darkstone,0,.072,0,.887,.961,.144,24)
 cylinder(hearth,fire,0,.183,0,.489,.554,.072,24)
 const coal=new T.DodecahedronGeometry(1)
 for(let i=0;i<34;i++){
  const a=i*2.4,d=.13+random()*.49
  const bit=oval(hearth,i%4?black:fire,d*sin(a),.208,d*cos(a),.127,.082,.106,coal)
  bit.rotation.y=a
 }
 for(let i=0;i<12;i++){
  const a=i*TAU/12
  stone(hearth,mat.stone,.771*sin(a),.127,.771*cos(a),.391,.24,.286).rotation.y=a
  if(i%3===0)bar(hearth,iron,[.54*sin(a),.21,.54*cos(a)],[.444*sin(a),.558,.444*cos(a)],.066)
 }
 lathe(hearth,iron,0,0,0,[[0,.305],[.33,.327],[.511,.381],[.689,.528],[.73,.684],[.69,.822],[.598,.929],[.657,.961],[.646,.991],[.561,.99],[.558,.93],[.584,.881]],40)
 for(const [y,r,t,m] of [[.49,.653,.026,brass],[.81,.688,.036,copper],[.938,.627,.049,brass],[.984,.627,.019,gold]])
  ring(hearth,m,0,y,0,r,t)
 for(let i=0;i<18;i++){
  const a=i*TAU/18
  oval(hearth,brass,.706*sin(a),.791,.706*cos(a),.033)
 }
 for(const s of [-1,1]){
  bar(hearth,brass,[.624*s,.77,0],[.809*s,.77,0],.076)
  ring(hearth,brass,s*.808,.736,0,.155,.035,false).rotation.y=PI/2
 }
 const broth=cylinder(hearth,flow,0,.928,0,.576,.58,.059,36)
 broth.castShadow=false
 flow.onBeforeCompile=shader=>{
  shader.uniforms.phase=time
  shader.vertexShader='varying vec2 brew;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n brew=position.xz;')
  shader.fragmentShader='varying vec2 brew; uniform float phase;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   float eddy=length(brew)*28.+sin(13.*brew.x+phase)+sin(9.*brew.y-phase*2.);
   totalEmissiveRadiance*=.69+.28*sin(eddy+phase*1.7);
  `)
 }
 bubbles(hearth,0,1.045,0,.542,.22,36,0xff94f1)
 const vapour=Array.from({length:10},()=>halo(hearth,0,1,0,.4,0xdc99ff,.19))
 const potGlow=light(hearth,0,1.23,0,0xdf5bff,4.2,2.76)
 const embers=light(hearth,0,.323,.441,0xff6211,4.4,2.62)
 animated.push(t=>{
  flow.emissiveIntensity=1.26+.17*sin(t*4.8)
  embers.intensity=4.6+.72*sin(8*t)+.64*sin(11.41*t)
  potGlow.intensity=3.69+.51*sin(t*4.7)
  retortLight.intensity=27+1.85*sin(t*2.26)
  for(const [i,puff] of vapour.entries()){
   const u=(i*.318+t*.58)%1
   puff.position.set(.267*sin(i*7+u*3.29)+u*.26,.965+u*1.28,.241*cos(i*4+u*4))
   puff.scale.set(.27+.62*u,.41+.82*u,1)
   puff.material.opacity=.225*(1-u)**1.4
  }
 })
 function candle(p,x,y,z,h,lit=false){
  cylinder(p,brass,x,y+.018,z,.091,.103,.036,12)
  cylinder(p,wax,x,y+h/2,z,.061,.066,h,10)
  for(let i=0;i<3;i++)oval(p,wax,x+.06*sin(i*2),y+h-.036,z+.06*cos(i*2),.012,.025+.056*random(),.014)
  cylinder(p,black,x,y+h+.018,z,.009,.008,.044,6)
  oval(p,flame,x,y+h+.071,z,.033,.061,.033)
  cylinder(p,flame,x+.006,y+h+.131,z,.001,.026,.074,7).rotation.z=-.24
  if(lit)halo(p,x,y+h+.075,z,.69,0xff991f,.44)
 }
 const {flask,setOverview,groundGlass}=apothecaryGlass(kit,time)
 function book(p,x,y,z,w,h,m){
  box(p,paper,x,y+h*.5,z,w-.014,h*.918,.26)
  for(const u of [-1,1])box(p,m,x+u*w*.46,y+h*.5,z,.016,h,.292)
  box(p,m,x,y+h*.5,z+.137,w,h,.031)
  for(const mark of [.171,.745,.836])box(p,brass,x,y+mark*h,z+.157,w,.012,.014)
 }
 function apothecary(x,z,yaw,w,rows){
  const rack=group(root,x,0,z)
  rack.rotation.y=yaw
  box(rack,bark,0,.48,0,w,.96,.769,.019)
  box(rack,bark,0,1+rows*.294,-.193,w,rows*.619,.142,.018)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++){
   const x=w*(i-2.5)/6,y=.212+.279*j
   box(rack,wood,x,y,.412,w/6-.031,.255,.094,.014)
   box(rack,brass,x,y,.475,.121,.064,.022)
   oval(rack,brass,x,y,.502,.033)
  }
  for(const sx of [-.49,0,.49])box(rack,wood,sx*w,1+rows*.292,.139,.102,.605*rows,.53,.013)
  for(let i=0;i<=rows;i++){
   const h=.97+.607*i
   box(rack,wood,0,h,.129,w+.13,.086,i?.593:.887,.012)
   box(rack,brass,0,h-.006,i?.431:.58,w+.168,.021,.021)
   for(const side of [-1,1]){
    for(let j=0;j<5;j++){
     const x=side*(.226+j*(w*.48-.373)/4),a=random()
     if(i===rows&&j>2)continue
     if(j===0&&i===1){candle(rack,x,h+.047,.267,.31,true);continue}
     if(i===2&&side<0){
      book(rack,x,h+.044,.158,.127,.317+random()*.164,j%2?berry:enamel)
      book(rack,x-.139,h+.044,.158,.129,.276+random()*.192,j%2?wood:moss)
     }else flask(rack,x,h+.045,.211+random()*.054,Math.floor(random()*6),.078+.054*a,.276+.202*a)
    }
   }
  }
 }
 apothecary(5.45,-4.33,-.076,3.714,1)
 apothecary(7.61,-1.49,-PI/2,4.21,4)
 apothecary(-7.396,-1.543,PI/2,4.169,3)
 function bench(p,w,d,h){
  for(let j=-1;j<=1;j++)box(p,wood,0,h-.064,.906+j*d/3,w,.128,d/3-.009,.012)
  for(const s of [-1,1]){
   const x=s*(w/2-.132)
   for(const j of [-1,1]){
    const z=.906+j*(d/2-.109)
    box(p,wood,x,h*.445,z,.122,h*.89,.149,.016)
    box(p,brass,x,.105,z,.147,.097,.172,.009)
    box(p,iron,x,h-.14,z,.155,.123,.184,.013)
   }
   box(p,wood,x,h-.214,.906,.154,.111,d-.061,.011)
   box(p,wood,0,h-.187,.906+s*(d/2-.061),w-.218,.145,.093,.021)
  }
  const pos=p.localToWorld(v(0,0,.906))
  shadow(pos.x,0,pos.z,w*1.35,d*2.16)
 }
 const distill=stations[2],garden=stations[3],script=stations[4]
 bench(distill,2.22,.947,.821)
 bench(garden,2.21,.877,.813)
 bench(script,2.07,.851,.883)
 const receiver=flask(distill,.161,.821,.716,1,.109,.253,'measure')
 for(const [i,x] of [-.905,-.673,-.466].entries())
  flask(distill,x,.821,1.191,i+2,.099,.303+i*.067,['bulb','jar','cone'][i])
 candle(distill,-.872,.821,.791,.35,true)
 light(distill,-.81,1.332,.77,0xffad5e,3.61,2.94)
 const beaker=group(distill,.697,.821,.892)
 cylinder(beaker,iron,0,.039,0,.291,.317,.078)
 cylinder(beaker,brass,0,.095,0,.215,.284,.081)
 cylinder(beaker,flame,0,.161,0,.135,.165,.114)
 ring(beaker,brass,0,.222,0,.227,.019)
 for(let i=0;i<3;i++)cylinder(beaker,iron,.196*cos(i*2.09),.139,.196*sin(i*2.09),.015,.016,.156)
 flask(beaker,0,.191,0,3,.236,.594,'boiler')
 line(beaker,copper,.036,[[0,.718,0],[0,.864,0],[-.106,.943,.02],[-.258,.891,.118],[-.399,.749,.182],[-.399,.522,.182]],21)
 flask(beaker,-.398,0,.182,0,.106,.384,'cone',false)
 ring(beaker,brass,-.399,.514,.182,.042,.009)
 const pour=mesh(distill,new T.CylinderGeometry(.013,.008,1,10),paint(0x067f65,.15,0,0x02ac75,.54))
 pour.userData.dynamic=true;pour.castShadow=false
 const ripple=ring(distill,paint(0x79dbba,.12,.2),.161,receiver,.716,1,.035,true,22)
 ripple.userData.dynamic=true;ripple.castShadow=false
 lathe(garden,trim,0,.813,.69,[[.054,0],[.242,.013],[.241,.051],[.151,.079],[.227,.158],[.245,.246],[.21,.251],[.153,.118],[0,.101]])
 ring(garden,brass,0,1.016,.69,.229,.018)
 cylinder(garden,moss,0,.953,.69,.167,.122,.057)
 for(let i=0;i<3;i++){
  flask(garden,.618+.204*(i%2),.813,.66+i*.217,i,.108,.29+random()*.18,['bulb','measure','jar'][i])
  candle(garden,-.913+i*.169,.813,.571+i*.081,.243+random()*.217,i===0)
 }
 for(const s of [-1,1]){
  const half=group(script,.158*s,.937,.727)
  half.rotation.z=s*.11
  box(half,berry,0,-.029,0,.331,.073,.486,.012)
  box(half,paper,0,.013,0,.303,.047,.455,.009)
  for(let j=0;j<8;j++)box(half,iron,0,.0385,(j-3.5)*.043,.149+random()*.09,.003,.005)
 }
 for(let i=0;i<3;i++)book(script,.42+i*.136,.883,1.035,.132,.35+i*.037,i===1?enamel:berry)
 flask(script,-.464,.883,.758,5,.087,.171,'jar',false)
 groundGlass()
 candle(script,-.731,.883,.663,.391,true)
 // Thick roots break through the arcade. Leaves fold along a raised midrib.
 const blade=new T.BufferGeometry()
 blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.26,.43,.04,0,.51,.17,.26,.43,.04,0,1,-.046],3))
 blade.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,.42,.5,.5,1,.42,.5,1],2))
 blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);blade.computeVertexNormals()
 for(const m of [leaf,moss,sage])m.side=T.DoubleSide
 function spray(p,x,y,z,count,len,hang=false){
  for(let j=0;j<count;j++){
   const part=mesh(p,blade,[sage,moss,leaf][j%3],x,y,z)
   part.rotation.set((hang?PI:0)+.38+random()*1.071,j*2.4,0,'YXZ')
   part.scale.setScalar(len*(.44+random()*.82))
  }
 }
 for(const s of [-1,1]){
  const x=s<0?-7.09:7.62
  for(let i=0;i<5;i++){
   const a=i*1.257
   line(root,bark,.117+random()*.09,[[x-s*1.05,.097,-3.58+sin(a)],[x+.37*sin(a),.76,-4.39+.54*cos(a)],
    [x+.41*cos(a),2.76,-4.48+.39*sin(a)],[x-.674*s,4.386+.34*cos(a),-4.341+.32*sin(a)],
    [x-2.21*s,5.114+.37*sin(a),-4.56+.26*cos(a)],[x-4.688*s,5.316,-4.57]],29,9)
  }
  for(let j=0;j<17;j++){
   const u=random(),tx=x-3.611*s*u,ty=3.789+1.369*sqrt(u)+random()*.363,tz=-4.061-.5*random()
   spray(root,tx,ty,tz,9,.527,true)
   if(j%3)continue
   const length=random()*.79+.363
   line(root,moss,.017,[[tx,ty,tz],[tx+.08,ty-.49*length,tz+.153],[tx-.117,ty-length,tz+.193]],8,5)
   for(let i=0;i<9;i++)oval(root,purple,tx+.038*sin(i*4)-.091*i/9,ty-length*i/9,tz+.195,.088-.006*i,.076,.059)
  }
 }
 const stalk=paint(0xad9171,.87)
 const fins=paint(0x47aaa2,.69,0,0x32b6ab,.37)
 const caps=[0x26808a,0x244766,0x53616c,0x64465b].map(c=>{
  const cap=paint(c,.68,.018,c,.058)
  cap.map=cap.bumpMap=kit.textures.stone;cap.bumpScale=.014
  return cap
 })
 function mushroom(p,x,y,z,h,angle,kind){
  const f=group(p,x,y,z)
  f.scale.setScalar(h)
  const bend=.167*angle,lean=.203*(random()-.5)
  const stem=lathe(f,stalk,0,0,0,[[.118,0],[.097,.111],[.061,.294],[.053,.473],[.062,.597],[.089,.682],[.156,.72]],10)
  const pos=stem.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   const u=pos.getY(i)/.72
   pos.setX(i,pos.getX(i)+bend*(1-cos(u*PI))*.5)
   pos.setZ(i,pos.getZ(i)+lean*u*u)
  }
  stem.geometry.computeVertexNormals()
  const hat=group(f,bend,.708,lean)
  hat.rotation.set(.41*random()-.14,random()*TAU,-.276*angle)
  const width=.695+.461*random()
  hat.scale.set(width,.622+.827*random(),width*(.81+random()*.282))
  const peak=.25+random()*.15,fold=random()*TAU
  const cap=lathe(hat,caps[kind],0,0,0,[[.446,-.017],[.472,.019],[.426,.099],[.327,peak*.57],[.212,peak*.84],[.081,peak],[0,peak*.962]],20)
  const skin=lathe(hat,fins,0,0,0,[[0,.02],[.162,.013],[.311,-.006],[.451,-.025],[.467,.012]],20)
  // Use the same rippled lip for the cap and gills so they meet along the edge.
  for(const {geometry:g} of [cap,skin]){
   const pos=g.attributes.position
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z)
    const k=1+.071*sin(3*a+fold)+.034*cos(5*a-fold)
    pos.setXYZ(i,x*k,pos.getY(i)+r*(.099*sin(4*a+fold)+.048*sin(7*a-fold)),z*k)
   }
   g.computeVertexNormals()
  }
  for(let j=0;j<11;j++){
   const a=j*TAU/11
   bar(hat,fins,[.093*cos(a),.014,.093*sin(a)],[.379*cos(a),-.022,.379*sin(a)],.008,5)
  }
 }
 for(const [x,z,n,s,r] of [[-6.52,-3.31,5,1.29,.495],[-3.36,-4.526,4,.662,.431],[-6.19,.577,7,1.16,.623],
  [6.336,1.653,4,.92,.384],[5.68,4.212,4,.531,.318],[-5.33,3.942,5,.628,.448]]){
  shadow(x,0,z,1.95,1.271)
  const turn=random()*TAU
  for(let i=0;i<n;i++){
   const a=i*2.4+turn,d=r*sqrt(i/n),u=x+d*cos(a),w=z+d*sin(a)
   const scale=s*(i===0?1.13:.284+random()*.464)
   const rock=oval(root,darkstone,u,.04,w,.24,.146,.193,coal)
   rock.rotation.y=a
   spray(root,u,.109,w,10,.313+.202*random())
   mushroom(root,u,.112,w,scale,1.47*cos(a),i===0?0:Math.floor(random()*caps.length))
  }
 }
 light(root,-6.09,1.272,.447,0x42edd2,7.69,3.74)
 light(root,5.624,1.02,3.562,0x34dcca,5.24,3.26)
 light(root,-4.68,1.65,2.39,0xff9f43,5.68,3.66)
 light(root,6.157,2.38,-2.37,0xff9739,11.81,4.59)
 for(const [x,z] of [[-2.247,3.64],[1.711,-.66],[-2.707,-2.703],[4.981,-3.42]]){
  const pile=group(root,x,0,z)
  pile.rotation.y=random()*.97
  for(let k=0;k<3;k++)box(pile,k===1?enamel:berry,0,.073+.123*k,0,.524,.12,.369,.018).rotation.y=random()*.39
  for(let i=0;i<2;i++)candle(pile,.148*i-.066,.442,0,.237+random()*.243,i===1)
 }
 const motes=new T.BufferGeometry(),xyz=[]
 for(let i=0;i<276;i++)xyz.push(random()*13-6.5,random()*5.2,random()*8-4)
 motes.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const particles=new T.Points(motes,new T.PointsMaterial({size:.024,transparent:true,blending:T.AdditiveBlending,depthWrite:false,color:0xb9f9a5,opacity:.51}))
 root.add(particles)
 const up=v(0,1,0),a=v(),b=v(),delta=v()
 function equip(i,{tool}){
  if(i===1)return
  motion(tool,0,0,0,p=>{
   if(i===0){
    cylinder(p,wood,0,.499,0,.034,.043,1.241)
    cylinder(p,brass,0,1.036,0,.049,.051,.077)
    oval(p,brass,0,1.11,0,.05)
    oval(p,bark,0,0,0,.093,.163,.048)
   }else if(i===2){
    flask(p,0,-.103,0,0,.108,.418,'pour',false)
   }else if(i===3){
    cylinder(p,trim,0,0,0,.038,.067,.362)
    oval(p,trim,0,-.173,0,.068,.063,.068)
    cylinder(p,brass,0,.133,0,.046,.049,.039)
   }else{
    bar(p,brass,[.049,-.118,.087],[-.147,.353,-.261],.011)
    oval(p,paper,-.117,.286,-.209,.042,.154,.023).rotation.set(-.64,0,.271)
   }
  })
 }
 function pouring(t){
  const angle=1.709+.261*sin(t*1.91)
  const y=1.291+.063*cos(t*1.91)
  return {angle,y}
 }
 function pose(i,t,{left,right,torso,head,tool,grip,relax,flat}){
  torso.rotation.x=[.342,.25,.311,.377,.416][i]
  head.rotation.x=.093+.043*sin(t*2.213+i)
  head.rotation.y=.113*cos(t*1.17+i)
  if(i===0){
   const u=t*2.14
   a.set(.104+.254*cos(u),.711,1.163+.223*sin(u))
   b.set(-.155+.13*cos(u),1.333,.499+.095*sin(u))
   delta.subVectors(b,a)
   tool.position.copy(a);tool.scale.y=delta.length()
   tool.quaternion.setFromUnitVectors(up,delta.normalize())
   right.position.copy(b)
   left.position.lerpVectors(a,b,.662)
   grip(right,delta.x,delta.y,delta.z,.045)
   grip(left,delta.x,delta.y,delta.z,.038)
   torso.rotation.z=-.067*cos(u)
  }else if(i===1){
   const u=turn(t)
   for(const s of [-1,1]){
    const hand=s<0?right:left
    hand.position.set(s*.308*cos(u),1.115+s*.308*sin(u),.731)
    grip(hand,-sin(u),cos(u),0,.042)
   }
   torso.rotation.z=.084*sin(t*1.45)
  }else if(i===2){
   const {angle,y}=pouring(t)
   tool.position.set(.161-.285*sin(angle),y,.716)
   tool.rotation.z=-angle
   // Cup the bulb on the near side and steady the receiving flask.
   right.position.set(-.022,.054,-.137).applyQuaternion(tool.quaternion).add(tool.position)
   relax(right,.65)
   right.rotation.set(-1.43,-1.81,.175-angle,'ZYX')
   left.position.set(.299,.961,.707)
   relax(left,.65)
   left.rotation.set(-.07,.15,.54)
   head.rotation.y=.203
  }else if(i===3){
   const u=t*5.24
   right.position.set(-.083+.081*sin(u),1.147+.078*cos(u),.68+.046*cos(u))
   tool.position.copy(right.position);tool.rotation.z=.273
   grip(right,-sin(.273),cos(.273),0,.052)
   left.position.set(.274,1.065,.676)
   relax(left,.55)
   left.rotation.set(-.51,.378,.68)
   torso.rotation.x+=.036*sin(u)
  }else{
   right.position.set(-.193+.072*sin(t*5),1.093,.657+.042*cos(t*4))
   tool.position.copy(right.position)
   grip(right,-.196,.471,-.348,.012)
   left.position.set(.25,1.026,.639)
   flat(left)
   left.rotation.set(-PI/2,0,PI/2+.11,'ZXY')
  }
 }
 function update(t,active){
  time.value=t
  for(const fn of animated)fn(t,active)
  particles.position.set(.118*sin(t*.48),.216*sin(t*.363),.151*cos(t*.37))
  const {angle,y}=pouring(t)
  pour.visible=ripple.visible=!!active[2]&&angle>PI*.5
  const top=y+.285*cos(angle)
  const stream=Math.min(1,Math.max(0,(angle-PI*.5)*9))
  pour.scale.set(stream,top-receiver,stream)
  pour.position.set(.161,(top+receiver)*.5,.716)
  ripple.scale.setScalar(.028+.026*sin(t*12)**2)
 }
 return {turnScale:.65,seats,routes,perches,equip,pose,update,setOverview,target:[0,1.625,.18],skyCrop:[.089,.347,.763,.615,.84,.24],azimuth:.148,elevation:.372,distance:17.35,exposure:1.09}
}

// The glass, tincture and stopper are separate solids. The profiles below
// are in fractions of a vessel's radius and height, baked to metres so
// refraction has the same optical thickness after static batching.
function apothecaryGlass({T,mat,mesh,group,scene},time){
 const glass=new T.MeshPhysicalMaterial({
  name:'Apothecary glass',color:0xe4f6ee,roughness:.072,metalness:0,ior:1.49,
  transmission:.978,thickness:.028,attenuationColor:0x93cfba,attenuationDistance:.21,
  envMapIntensity:1.6
 })
 // The room environment is deliberately diffuse. Add the narrow mullions
 // of the high window and reflected candlelight to the polished contours.
 glass.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float horizon=smoothstep(-.19,.18,r.y)*(1.-smoothstep(.79,.96,r.y));
   float pane=(exp(-abs(r.x+.72)*27.)+.48*exp(-abs(r.x+.48)*41.))*horizon;
   float flame=exp(-abs(r.x-.65)*24.-abs(r.y-.17)*4.3);
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   #ifndef USE_TRANSMISSION
    outgoingLight=totalDiffuse*.14+totalSpecular;
    diffuseColor.a+=.31*rim+.27*pane+.18*flame;
   #endif
   outgoingLight+=vec3(.78,1.07,1.32)*(pane*.79+rim*.20)+vec3(1.85,.96,.32)*flame;
   #include <opaque_fragment>`)
 }
 // At tower scale the vessels occupy only a few pixels. Avoid a second
 // full-room transmission pass there, retaining the reflective shell.
 function setOverview(overview){
  if(overview===glass.transparent)return
  glass.transparent=overview
  glass.depthWrite=!overview
  glass.opacity=overview?.105:1
  glass.transmission=overview?0:.978
  glass.needsUpdate=true
 }
 const colors={Jade:0x00a978,Azure:0x1175bc,Amethyst:0x8a2ac9,Amber:0xd9540e,Honey:0xd28a11,Ruby:0x9e1239}
 const liquids=Object.entries(colors).map(([name,color])=>{
  const m=new T.MeshStandardMaterial({name:'Elixir '+name,color,roughness:.14,metalness:0})
  m.onBeforeCompile=shader=>{
   // UV.y runs from the punt to the meniscus, regardless of flask shape.
   // A long path through the centre absorbs more light than a grazing ray.
   shader.uniforms.simmerTime=time
   shader.vertexShader='varying vec2 elixir;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n elixir=uv;')
   shader.fragmentShader='varying vec2 elixir;uniform float simmerTime;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float fillHeight=elixir.y;
    float incidence=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float foot=exp(-abs(fillHeight-.125)*15.);
    float meniscus=smoothstep(.958,.999,fillHeight);
    float scatter=.115+.64*pow(1.-incidence,1.7)+1.35*foot;
    vec3 transmitted=diffuseColor.rgb*scatter;
    outgoingLight=totalDiffuse*(.18+.26*meniscus)+totalSpecular*.31+transmitted;
    outgoingLight+=meniscus*(diffuseColor.rgb*.94+vec3(.04,.039,.025));
    if(elixir.x>1.5){
     // A second UV tile marks the heated flask. The bubble columns
     // rise at different rates and disappear at the free surface.
     float column=floor(elixir.x*24.);
     float seed=fract(sin(column*47.21)*319.25);
     vec2 q=fract(vec2(elixir.x*24.,fillHeight*4.2-simmerTime*(.8+seed*1.1)+seed*14.))-.5;
     float circle=length(q);
     float lit=exp(-abs(circle-.12)*32.)*(.22+smoothstep(.0,.1,q.y));
     float heat=exp(-fillHeight*3.6)+lit*seed*smoothstep(.06,.2,fillHeight)*(1.-smoothstep(.84,.95,fillHeight));
     outgoingLight+=vec3(1.89,.46,.025)*heat;
    }
    #include <opaque_fragment>`)
  }
  return m
 })
 const cork=mat.wood.clone()
 cork.color.setHex(0xe5ac6f)
 cork.roughness=.94
 const enamel=new T.MeshStandardMaterial({color:0xe3d4a0,roughness:.38,metalness:.22})
 // Small curved parchment seals on the storage jars. Dye, border and
 // alchemical mark share a material on every rack, including the side bays.
 const seal=new T.MeshStandardMaterial({color:0xe5c790,roughness:.86})
 seal.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 sealUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n sealUV=uv;')
  shader.fragmentShader='varying vec2 sealUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=abs(sealUV*2.-1.);
   float border=max(p.x,p.y);
   float mark=abs(p.x*1.54+p.y-.54);
   float ink=max(1.-smoothstep(.045,.12,mark),1.-smoothstep(.028,.082,abs(border-.82)));
   ink=max(ink,1.-smoothstep(.075,.16,length(p)));
   diffuseColor.rgb*=mix(vec3(1.-.21*border),vec3(.26,.073,.032),ink);
  `)
 }
 const profiles={
  bulb:[[.48,0],[.61,.017],[.78,.064],[.91,.13],[.988,.22],[1,.29],[.967,.367],
    [.883,.446],[.746,.514],[.503,.598],[.352,.668],[.301,.734],[.297,.84]],
  jar:[[.79,0],[.913,.017],[.988,.055],[1,.119],[.992,.55],[.966,.618],[.91,.66],
    [.68,.705],[.543,.726],[.508,.762],[.508,.84]],
  cone:[[.81,0],[.933,.019],[.996,.06],[.988,.115],[.933,.18],[.373,.632],
    [.315,.704],[.31,.84]],
  measure:[[.87,0],[.946,.018],[.986,.059],[.99,.12],[1,.82],[1.018,.865]]
 }
 const shapes=['bulb','jar','cone','bulb','jar']
 function flask(parent,x,y,z,kind,r,h,form,stoppered=true){
  const seed=Math.abs(Math.sin(x*34.7+y*114.26+z*239.5)*4521.31)%1
  const shelf=!form
  form??=shapes[Math.floor(seed*shapes.length)]
  const measure=form==='measure',hot=form==='boiler',held=form==='pour'
  const bottle=group(parent,x,y,z)
  const body=profiles[form]??profiles.bulb
  const neck=body.at(-1)[0],wall=measure?.054:.072
  const segments=shelf?16:hot?44:28
  function surface(material,rows,level=0){
   const points=rows.map(([radius,height])=>new T.Vector2(radius*r,height*h))
   const g=new T.LatheGeometry(points,segments)
   const {position,uv}=g.attributes
   if(level)for(let j=0;j<position.count;j++)
    uv.setXY(j,uv.getX(j)+(hot?2:0),Math.min(1,Math.max(0,(position.getY(j)/h-.055)/(level-.055))))
   if(measure&&material===glass){
    // A raised pouring lip on the far edge of the rolled rim.
    for(let j=0;j<position.count;j++){
     const a=2*Math.PI*uv.getX(j)
     const spout=Math.max(0,Math.cos(a+1.62))**32*Math.max(0,position.getY(j)/h-.76)
     position.setXYZ(j,position.getX(j)-spout*r*1.27,position.getY(j)+spout*h*.23,position.getZ(j))
    }
    g.computeVertexNormals()
   }
   const object=mesh(bottle,g,material)
   object.castShadow=material===cork
   return object
  }
  const lip=measure?.054:.103
  const rim=[[neck+lip*.74,.868],[neck+lip,.886],[neck+lip,.908],[neck+lip*.68,.922],
   [neck,.925],[neck-wall,.907],[neck-wall,.865]]
  // Continue through the mouth and back down the inside wall to the
  // raised floor. This also leaves a hollow bore under the seated cork.
  const inside=body.slice(2).reverse().map(([a,b])=>[a-wall,Math.max(.052,b)])
  surface(glass,[[0,.019],...body,...rim,...inside,[body[0][0]-.12,.055],[0,.071]])
  function radiusAt(level){
   const i=body.findIndex(point=>point[1]>=level)
   const [a,b]=body[i-1],[c,d]=body[i]
   return a+(c-a)*(level-b)/(d-b)
  }
  const level=hot?.384:measure?.476:form==='jar'?.328+.241*seed:.239+.187*seed
  const edge=radiusAt(level)-wall-.009
  const contents=[[0,.074],[body[0][0]-.135,.058],
    ...body.filter(([,b])=>b>.06&&b<level).map(([a,b])=>[a-wall-.009,b])]
  if(held){
   // The bulb tilts in the worker's palm. Keep the free surface level
   // in world space and show it through the far wall above the waterline.
   const moving=liquids[kind].clone()
   moving.name='Pouring tincture'
   moving.side=T.DoubleSide
   moving.onBeforeCompile=shader=>{
    shader.vertexShader='varying float depthInBulb;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     depthInBulb=(modelMatrix*vec4(position-vec3(0.,.104,0.),0.)).y;`)
    shader.fragmentShader='varying float depthInBulb;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(depthInBulb>.006)discard;
     float line=exp(-abs(depthInBulb-.006)*145.);
     outgoingLight=outgoingLight*.13+diffuseColor.rgb*(gl_FrontFacing?.21:.64)+vec3(.17,.66,.46)*line;
     #include <opaque_fragment>`)
   }
   surface(moving,[[0,.074],...body.slice(2).map(([a,b])=>[a-wall-.01,b]),[neck-wall-.01,.919]])
  }else{
   // The liquid climbs the wall, then curves down to a flat centre.
   surface(liquids[kind],[...contents,[edge,level],[edge*.97,level+.005],
     [edge*.913,level-.009],[edge*.792,level-.014],[0,level-.014]],level+.005)
  }
  if(!measure){
   surface(mat.brass,[[neck+.022,.771],[neck+.032,.774],[neck+.032,.792],[neck+.022,.796]])
   if(stoppered){
    surface(cork,[[neck-wall-.016,.845],[neck-wall-.004,.916],[neck+.018,.932],
     [neck+.023,1.005],[neck-.019,1.022],[0,1.022]])
    if(hot||seed>.72)surface(mat.copper,[[neck+.034,.947],[neck+.034,.967]])
   }
  }
  if(form==='jar'&&stoppered){
   const paper=new T.LatheGeometry([.259,.507].map(b=>new T.Vector2((radiusAt(b)+.01)*r,b*h)),12,
    (shelf?seed*.54-.27:-.62)-.561,1.122)
   mesh(bottle,paper,seal).castShadow=false
  }else if(measure||form==='cone'&&!shelf){
   // Enamel graduations follow the glass rather than floating on a card.
   for(let j=0;j<7;j++){
    const a=.18+j*(measure?.091:.066),span=j%2?.245:.51
    const curve=new T.LatheGeometry([a,a+.013].map(b=>new T.Vector2((radiusAt(b)+.009)*r,b*h)),6,-.57,span)
    mesh(bottle,curve,enamel).castShadow=false
   }
  }
  if(!held&&!hot){
   const center=bottle.localToWorld(new T.Vector3(0,.003,0))
   footprints.push({center,r,color:liquids[kind].color})
  }
  return y+(level-.01)*h
 }
 const footprints=[]
 function groundGlass(){
  // A single draw for all contact shadows and pools of refracted light.
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:`varying vec2 q; varying vec3 hue;
    void main(){
     q=uv*2.-1.;hue=instanceColor;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec2 q;varying vec3 hue;
    void main(){
     float shadow=.81*(1.-smoothstep(.38,.84,length(q)));
     float crescent=exp(-abs(length(q-vec2(.29,-.16))-.46)*15.)*smoothstep(.21,.64,q.x);
     gl_FragColor=vec4(mix(vec3(.013,.005,.003),hue*1.42,crescent),max(shadow,crescent*.5));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`})
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,footprints.length)
  const dummy=new T.Object3D()
  dummy.rotation.x=-Math.PI/2
  for(const [i,{center,r,color}] of footprints.entries()){
   dummy.position.copy(center)
   dummy.scale.setScalar(r*3.04)
   dummy.updateMatrix()
   marks.setMatrixAt(i,dummy.matrix)
   marks.setColorAt(i,color)
  }
  scene.add(marks)
 }
 return {flask,setOverview,groundGlass}
}
