// The hearth, lifting tackle and bellows share the raised forge floor.
export function buildHearth({T,scene,mat,box,group,cylinder,stone,batch}){
 const {PI,sin,cos}=Math
 const {iron,steel,wood,brass,copper,darkstone,gold,black}=mat
 const hearth=group(scene,-3.9,0,-3.77)
 const up=new T.Vector3(0,1,0)
 const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{
  const piece=new T.Mesh(geometry,material)
  piece.position.set(x,y,z)
  piece.castShadow=piece.receiveShadow=true
  parent.add(piece)
  return piece
 }
 const disc=(parent,m,x,y,z,r,d,sides=16)=>{
  const p=cylinder(parent,m,x,y,z,r,r,d,sides)
  p.rotation.x=PI/2
  return p
 }
 const stud=(parent,x,y,z,r=.034,m=steel)=>disc(parent,m,x,y,z,r,r*.78,6)
 function link(parent,m,a,b,r){
  const end=new T.Vector3(...b),start=new T.Vector3(...a),axis=end.clone().sub(start)
  const p=cylinder(parent,m,...start.lerp(end,.5).toArray(),r,r,axis.length(),10)
  p.quaternion.setFromUnitVectors(up,axis.normalize())
  return p
 }
 function extrude(parent,m,points,x,y,z,depth,bevel=.012){
  const shape=new T.Shape(points.map(([u,v])=>new T.Vector2(u,v)))
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2})
  geo.translate(0,0,-depth*.5)
  return mesh(parent,geo,m,x,y,z)
 }
 // Concentric sections let the arch read as an actual tunnel from both sides.
 const polar=(r,a)=>[r*sin(a),r*cos(a)]
 function arc(parent,m,x,y,z,inner,outer,depth,start=-PI/2,end=PI/2,steps=40){
  const pts=[]
  for(let i=0;i<=steps;i++)pts.push(polar(outer,start+(end-start)*i/steps))
  for(let i=steps;i>=0;i--)pts.push(polar(inner,start+(end-start)*i/steps))
  return extrude(parent,m,pts,x,y,z,depth,.006)
 }
 const spring=2.02
 const brick=mat.stone.clone()
 brick.color.multiply(new T.Color(0xba7a59))
 brick.roughness=.94
 const hot=brick.clone()
 hot.emissive.setHex(0xfd4110)
 hot.emissiveIntensity=.38
 const slag=new T.MeshStandardMaterial({color:0x41180b,roughness:.9,emissive:0xff4406,emissiveIntensity:.8})
 const ember=new T.MeshBasicMaterial({color:0xffb828})
 const core=new T.MeshBasicMaterial({color:0xffec93})
 box(hearth,black,0,1.75,-1.09,2.5,2,.12)
 disc(hearth,black,0,spring,-1.08,1.22,.12,40)
 box(hearth,iron,0,.71,-.37,3.54,.34,1.75,.045)
 for(let i=0;i<8;i++)stone(hearth,darkstone,(i-3.5)*.43,.715,.445,.41,.33,.31)
 box(hearth,slag,0,.887,-.32,2.48,.045,1.39)
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   stone(hearth,darkstone,side*1.51,.733+j*.371,-.54,.63,.361,1.13)
   stone(hearth,brick,side*1.249,1.015+j*.286,-.53,.176,.277,1.25)
  }
  box(hearth,iron,side*1.49,1.35,.03,.41,1.48,.2,.025)
  for(const y of [.73,1.08,1.66,2.025]){
   box(hearth,steel,side*1.49,y,.048,.48,.13,.28,.012)
   for(const u of [-.13,.13])stud(hearth,side*1.49+u,y,.203,.031,iron)
  }
  for(const z of [-1.03,-.45,.04])
   box(hearth,iron,side*1.82,1.29,z,.12,1.54,.13,.018)
  box(hearth,copper,side*1.77,1.44,-.55,.085,1.21,1.16,.012)
 }
 for(let j=0;j<15;j++){
  const lo=PI*(j/15-.5),hi=lo+PI/15
  arc(hearth,hot,0,spring,-.48,1.15,1.33,1.23,lo+.009,hi-.009,4)
  arc(hearth,darkstone,0,spring,-.56,1.34,1.76,1.03,lo+.008,hi-.008,4)
 }
 arc(hearth,copper,0,spring,-.56,1.761,1.801,1.19)
 for(const z of [-1.064,-.45,.024]){
  arc(hearth,iron,0,spring,z,1.794,1.865,.129)
  for(let j=-7;j<=7;j++){
   const a=PI*j/15,[x,y]=polar(1.88,a)
   const bolt=cylinder(hearth,steel,x,spring+y,z,.033,.034,.037,6)
   bolt.rotation.z=-a
  }
 }
 for(const a of [-1.31,-.75,0,.75,1.31]){
  const [x,y]=polar(1.836,a)
  box(hearth,iron,x,spring+y,-.55,.114,.078,1.245,.009).rotation.z=-a
 }
 arc(hearth,iron,0,spring,.05,1.315,1.695,.184)
 arc(hearth,steel,0,spring,.15,1.342,1.37,.039)
 arc(hearth,steel,0,spring,.15,1.633,1.677,.039)
 for(let j=-9;j<=9;j++){
  const a=j*PI/19,[x,y]=polar(1.508,a)
  if(j%3===0)box(hearth,iron,x,spring+y,.17,.14,.429,.058,.012).rotation.z=-a
  stud(hearth,x,spring+y,j%3===0?.217:.153,.048)
 }
 // A fixed seed keeps the clinker and coals in place during camera moves.
 let seed=76
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const coalShape=new T.DodecahedronGeometry(1)
 for(let i=0;i<105;i++){
  const r=.05+.115*rand(),z=rand()*1.24-.853
  const p=mesh(hearth,coalShape,[black,iron,slag,slag,ember,core][i%6],(rand()-.5)*2.25,.90+r*.3,z)
  p.scale.set(r,r*(.44+.55*rand()),r*.8)
  p.rotation.set(rand(),rand()*4,rand())
 }
 for(let j=-5;j<=5;j++){
  box(hearth,iron,j*.21,.94,.384,.047,.17,.057,.007).rotation.x=.22
 }
 box(hearth,iron,0,.913,.42,2.3,.061,.068,.008)
 // The hoist lifts the damaged lower sector of a clock wheel. Cut the teeth
 // into its profile so their roots and bevels continue down the side faces.
 const lift=group(scene,-2.45,2.34,-2.35)
 const pivot=new T.Group(),rigging=group(pivot,0,-2.28,0)
 const sling=group(rigging)
 sling.rotation.z=.079
 const sector=group(sling)
 sector.rotation.x=-1.18
 const pitch=.18
 const radial=(r,a)=>[sin(a)*r,2.15-cos(a)*r]
 // Sample both root fillets and the worn shoulders of the teeth. Retain the
 // bevels from the extrusion and replace its planar caps with chased faces.
 const rim=[]
 const flank=[[0,2.75],[.105,2.75],[.182,2.747],[.216,2.739],[.236,2.713],
              [.254,2.626],[.284,2.515],[.314,2.476],[.353,2.46],[.43,2.46]]
 for(let tooth=-4;tooth<=4;tooth++){
  rim.push([(tooth-.5)*pitch,2.46])
  for(let i=flank.length-1;i>0;i--)rim.push([(tooth-flank[i][0])*pitch,flank[i][1]])
  for(const [a,r] of flank)rim.push([(tooth+a)*pitch,r])
 }
 rim.push([4.5*pitch,2.46])
 const outline=[...rim.map(([a,r])=>radial(r,a)),...rim.map(([a])=>radial(1.84,a)).reverse()]
 const blank=new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),
  {depth:.46,bevelThickness:.032,bevelSize:.024,bevelSegments:3})
 blank.translate(0,0,-.23)
 const xyz=[],uv=[],colors=[],indices=[]
 function bronze(x,y,z,wear){
  // Low-frequency temper colours, hammer marks and fine oxide pits.
  const scale=.72+.16*sin(5*x+9*y)*cos(4*x-5*z)+.14*cos(15*x-7*y)*sin(19*y+11*z)
                  +.084*sin(59*x+39*y+65*z)*sin(47*x-53*y)
  const b=scale*wear
  colors.push(b,b*(.84+.13*scale),b*(.71+.23*scale))
  xyz.push(x,y,z)
 }
 const {position,uv:sideUV}=blank.attributes
 for(let i=blank.groups[1].start;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const r=Math.hypot(x,2.15-y)
  bronze(x,y,z,Math.abs(z)>.231?1.38:r>2.65?1.02:.76)
  uv.push(sideUV.getX(i),z+.23)
  indices.push(indices.length)
 }
 blank.dispose()
 // Each turned groove has a raised polished lip and a darker recessed bed.
 const profile=[[1.84,0,1.18],[1.89,.002,1.08],[1.913,.002,1.28],[1.925,-.012,.38],
  [1.95,-.012,.61],[1.965,.001,1.24],[1.99,0,.86],[2.025,0,.93],[2.07,0,1],
  [2.12,0,1],[2.17,0,.98],[2.22,0,.96],[2.27,0,.94],[2.315,0,.97],
  [2.33,-.006,.55],[2.344,.001,1.1],[2.371,0,.95],[2.41,0,.91]]
 for(const side of [1,-1]){
  const stride=profile.length+7
  for(const [column,[angle,tip]] of rim.entries()){
   for(let row=0;row<stride;row++){
    const u=(row-profile.length+1)/7
    const [r,depth,wear]=profile[row]||[2.41+(tip-2.41)*u,0,.89+.3*u]
    const [x,y]=radial(r,angle)
    const boundary=!column||column===rim.length-1||!row||row===stride-1
    const dent=.0028*sin(21*x+17*y)*cos(28*y-11*x)+.0014*sin(x*55+y*42)
    const n=xyz.length/3
    bronze(x,y,side*(.262+(boundary?0:depth+dent)),wear)
    uv.push(x*.69,y*.69)
    if(!row||!column)continue
    if(side>0)indices.push(n-stride-1,n-stride,n,n-stride-1,n,n-1)
    else indices.push(n-stride-1,n,n-stride,n-stride-1,n-1,n)
   }
  }
 }
 const casting=new T.BufferGeometry()
 casting.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 casting.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 casting.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 casting.setIndex(indices)
 casting.computeVertexNormals()
 const alloy=gold.clone()
 alloy.vertexColors=true
 alloy.color.multiplyScalar(1.54)
 alloy.metalness=.54
 alloy.emissive.setHex(0x642606)
 alloy.emissiveIntensity=.38
 alloy.roughness=Math.max(.39,alloy.roughness)
 mesh(sector,casting,alloy)
 for(const angle of [-.69,-.36,0,.36,.69]){
  const [x,y]=radial(2.14,angle)
  disc(sector,copper,x,y,.26,.077,.018,16)
  disc(sector,iron,x,y,.268,.059,.011,16)
  stud(sector,x,y,.278,.041,brass).rotation.y=angle*2
 }
 // Rolled I section and a wheeled trolley. Links alternate orientation.
 box(lift,iron,.11,2.76,0,10.65,.265,.1,.01)
 for(const y of [2.605,2.918])box(lift,steel,.11,y,0,10.65,.052,.296,.008)
 for(let i=-10;i<=10;i++)stud(lift,i*.50,2.75,.071,.031,steel)
 // Cantilever the track off the stone piers, clear of the window openings.
 for(const x of [-5.11,5.23]){
  const bracket=group(lift,x,2.63,0)
  box(bracket,iron,0,-.605,-2.194,.395,1.88,.177,.016)
  box(bracket,iron,0,.106,-1.063,.234,.216,2.45,.012)
  box(bracket,steel,0,.139,0,.229,.437,.373,.015)
  for(const y of [.008,.268])stud(bracket,0,y,.192,.04,iron)
  for(const side of [-1,1])for(const y of [.218,-.302,-1.139,-1.39])
   stud(bracket,.122*side,y,-2.092,.038)
  // A curved lower flange stiffens the bracket under the trolley load.
  const rib=[]
  for(let i=0;i<=16;i++){
   const a=i*PI/32
   rib.push([.108+2.05*sin(a),-1.43+1.38*cos(a)])
  }
  for(let i=16;i>=0;i--){
   const a=i*PI/32
   rib.push([.108+1.91*sin(a),-1.43+1.26*cos(a)])
  }
  extrude(bracket,iron,rib,0,0,0,.122).rotation.y=PI/2
  link(bracket,steel,[0,-.041,-1.43],[0,-.445,-1.43],.047)
  link(bracket,steel,[0,-.041,-1.93],[0,-.988,-1.93],.047)
 }
 for(const x of [-.34,.34]){
  box(lift,iron,x,2.61,.12,.204,.5,.15,.018)
  disc(lift,iron,x,2.82,.195,.232,.21,26)
  disc(lift,brass,x,2.82,.306,.177,.036,26)
  disc(lift,iron,x,2.82,.337,.15,.06,26)
  stud(lift,x,2.82,.389,.075)
 }
 box(lift,steel,0,2.351,0,.99,.18,.55,.02)
 for(let i=-2;i<=2;i++)stud(lift,i*.184,2.349,.29)
 const ring=new T.TorusGeometry(.043,.017,6,14)
 function chain(a,b){
  const start=new T.Vector3(...a),end=new T.Vector3(...b)
  const delta=end.clone().sub(start),len=delta.length(),count=Math.round(len/.119)
  const mount=group(rigging,...a)
  mount.quaternion.setFromUnitVectors(up,delta.normalize())
  for(let i=0;i<count;i++){
   const p=mesh(mount,ring,iron,0,(i+.5)*len/count,0)
   p.scale.y=1.79
   p.rotation.y=.27+i*PI/2
  }
 }
 // The jaws pass between teeth and cradle the wheel from underneath.
 // Transform their heels with the wheel so the load always sits on the pads.
 const bar=group(sling,0,.91,-.116)
 box(bar,steel,0,0,0,2.12,.159,.139,.025)
 box(bar,iron,0,0,.056,2.13,.112,.046,.012)
 sector.updateMatrix()
 sling.updateMatrix()
 for(const side of [-1,1]){
  const angle=side*.45
  const jaw=group(sector,...radial(2.15,angle),0)
  jaw.rotation.z=angle
  box(jaw,steel,0,0,-.319,.149,.913,.114,.018)
  jaw.updateMatrix()
  const reach=side*.935
  box(bar,iron,reach,0,0,.188,.174,1.03,.024)
  for(const face of [-1,1]){
   const heel=new T.Vector3(0,-.403*face,-.315).applyMatrix4(jaw.matrix).applyMatrix4(sector.matrix)
   const pin=new T.Vector3(reach,.91,-.116+.473*face)
   const axis=pin.clone().sub(heel),mid=pin.clone().lerp(heel,.5)
   const clamp=group(sling,...mid.toArray())
   clamp.quaternion.setFromUnitVectors(up,axis.clone().normalize())
   box(clamp,steel,0,0,0,.17,axis.length()+.143,.097,.024)
   box(clamp,iron,0,0,face*.046,.129,axis.length()+.1,.022,.01)
   for(const y of [-1,1]){
    const height=y*axis.length()*.5
    disc(clamp,copper,0,height,face*.064,.067,.024)
    stud(clamp,0,height,face*.084,.048)
   }
   const lug=group(bar,reach,.108,.32*face)
   box(lug,steel,0,0,0,.134,.134,.125,.021)
   stud(lug,0,0,.073,.046,brass)
   const anchor=new T.Vector3(reach,1.065,-.116+.32*face).applyMatrix4(sling.matrix)
   chain([side*.282,2.28,face*.19],anchor.toArray())
  }
 }
 // Bake the chains in the hook's local space before hanging the assembly.
 batch(pivot)
 pivot.userData.dynamic=true
 lift.add(pivot)
 pivot.position.y=2.28
 // Hinged bellows. The end of the grip meets the operator's hand at x=-5.68.
 const bellows=group(scene,-5.04,1.41,-2.9)
 for(const dz of [-.26,.26]){
  box(bellows,wood,-.29,-.759,dz,1.05,.13,.105,.013)
  for(const x of [-.69,.108]){
   box(bellows,wood,x,-.525,dz,.108,.647,.11,.01)
   for(const y of [-.71,-.314])stud(bellows,x,y,dz+.076,.036,iron)
  }
 }
 link(bellows,copper,[.05,.01,0],[.32,-.12,-.87],.091)
 link(bellows,iron,[.05,.01,0],[.105,-.016,-.17],.119)
 const upper=group(bellows),pleats=group(bellows)
 upper.userData.dynamic=pleats.userData.dynamic=true
 box(upper,wood,-.362,0,0,.815,.081,.48,.018)
 box(upper,steel,-.64,.008,.218,.105,.111,.092,.01)
 // Allow a full hand between the board edge and each brass stop.
 disc(upper,wood,-.64,0,0,.044,.956)
 for(const z of [-.464,.464])disc(upper,brass,-.64,0,z,.05,.035)
 box(bellows,wood,-.375,-.386,0,.863,.078,.499,.011).rotation.z=.351
 const leather=wood.clone()
 leather.color.multiply(new T.Color(0x713c2a))
 for(let i=0;i<5;i++){
  const y=-.12-i*.122
  extrude(pleats,leather,[[-.724,y],[-.724,y-.12],[0,-.12-i*.024-.024],[0,-.12-i*.024]],0,0,0,.44,.012)
  link(pleats,wood,[-.728,y,.246],[0,-.12-i*.024,.235],.018)
 }
 stud(bellows,0,0,.26,.066)
 const fire=new T.PointLight(0xff7124,74,10,2)
 hearth.add(fire)
 fire.position.set(0,1.65,.61)
 // Rising noise in two layers gives the flame front parallax against the flue.
 const clock={value:0}
 function plume(width,height,y,z,kind){
  const shader=new T.ShaderMaterial({
   uniforms:{time:clock,layer:{value:kind}},
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec2 st;
    void main(){
     st=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec2 st;
    uniform float time,layer;
    float hash(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float turbulence(vec2 p){
     return noise(p)*.53+noise(p*2.13)*.26+noise(p*4.27)*.14+noise(p*8.47)*.07;
    }
    void main(){
     bool smoke=layer>1.5;
     float x=st.x*2.-1.,h=st.y;
     vec2 p=vec2(5.*x+8.15*layer,4.*h-time*(smoke ? .64 : 2.3));
     float bend=turbulence(p*.59+vec2(.42*time,0.))-.5;
     float curl=turbulence(p+vec2(3.*bend,0.));
     float edge=1.-smoothstep(.82,1.,abs(x));
     if(smoke){
      float body=1.-smoothstep(.04,.28+h*.72,abs(x+.48*bend+.16*sin(h*5.)));
      float density=smoothstep(.28,.8,curl)*body*edge*smoothstep(0.,.25,h)*(1.-smoothstep(.55,1.,h));
      gl_FragColor=vec4(mix(vec3(.23,.14,.09),vec3(.04,.035,.03),h),density*.79);
     }else{
      float fuel=.77-h-.31*abs(x+.26*bend)+.98*(curl-.5)+.43*bend+.05*sin(time*3.);
      vec3 hue=mix(vec3(.8,.048,.003),vec3(1.,.36,.009),smoothstep(.0,.26,fuel));
      hue=mix(hue,vec3(1.,.95,.62),smoothstep(.18,.51,fuel));
      float alpha=smoothstep(-.22,.09,fuel)*edge*(1.-smoothstep(.78,1.,h));
      gl_FragColor=vec4(hue*(1.36+1.9*smoothstep(.09,.65,fuel)),alpha);
     }
     #include <colorspace_fragment>
    }`
  })
  const veil=mesh(hearth,new T.PlaneGeometry(width,height,8,1),shader,0,y,z)
  veil.userData.dynamic=true
  veil.castShadow=veil.receiveShadow=false
  veil.renderOrder=kind
  const pos=veil.geometry.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,-.13*pos.getX(i)**2)
 }
 plume(2.72,2.55,2.15,-.69,0)
 plume(2.41,1.77,1.77,.023,1)
 plume(3.7,3.9,4.12,.41,2)
 const flecks=new T.BufferGeometry()
 const particles=Array.from({length:68},()=>[(rand()-.5)*1.96,rand(),.35+rand()*.42,.85+rand()*2.45])
 const points=new T.BufferAttribute(new Float32Array(3*particles.length),3)
 const heat=new T.BufferAttribute(new Float32Array(3*particles.length),3)
 flecks.setAttribute('position',points)
 flecks.setAttribute('color',heat)
 const ash=new T.Points(flecks,new T.PointsMaterial({vertexColors:true,size:.043,
  blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 ash.userData.dynamic=true
 ash.frustumCulled=false
 ash.renderOrder=3
 hearth.add(ash)
 return function(t,pumping){
  clock.value=t
  pivot.rotation.z=.027*sin(t*Math.sqrt(9.81/2.28))
  pivot.rotation.x=.012*cos(t*1.89)
  particles.forEach(([x,offset,speed,rise],i)=>{
   const age=(t*speed+offset)%1
   points.setXYZ(i,x*(1-age*.28)+.13*sin(9*age+i),.94+age*rise,.18+.24*age+.19*sin(i*47))
   const glow=Math.min(1,age*18,(1-age)*4)
   heat.setXYZ(i,glow,glow*(.65-.52*age),glow*.035)
  })
  points.needsUpdate=heat.needsUpdate=true
  const wave=pumping?sin(t*3):0
  upper.rotation.z=-Math.asin((.01+.18*wave)/.64)
  pleats.scale.y=1+wave*.3
  pleats.position.y=.12+wave*.19
  fire.intensity=74+9*wave+3.5*sin(17*t)+2.5*sin(31*t)
  slag.emissiveIntensity=1.2+wave*.28+.19*sin(t*19)
 }
}
