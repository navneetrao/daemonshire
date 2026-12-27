// The workstation coordinates are shared with the smith, quench and bench poses.
export function buildStations(kit){
 const {T,scene,mat,box,group,cylinder,stone,quenchBay}=kit
 const {sin,cos,PI,min,max}=Math
 const {iron,steel,wood,brass,copper,darkstone,gold,black}=mat
 const up=new T.Vector3(0,1,0)
 const props=group(scene)
 const effects=group(scene)
 effects.userData.dynamic=true
 let seed=187
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function mesh(parent,material,geometry,x,y,z){
  const part=new T.Mesh(geometry,material)
  part.position.set(x,y,z)
  part.castShadow=part.receiveShadow=parent!==effects
  parent.add(part)
  return part
 }
 function rod(parent,m,a,b,r,tip=r,sides=10){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start)
  const part=cylinder(parent,m,...start.lerp(end,.5).toArray(),tip,r,axis.length(),sides)
  part.quaternion.setFromUnitVectors(up,axis.normalize())
  return part
 }
 function plate(parent,m,shape,x,y,z,depth,bevel=.008){
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:14})
  return mesh(parent,m,geo.translate(0,0,-depth/2),x,y,z)
 }
 function ring(parent,m,x,y,z,r,bore,h,teeth=0){
  const shape=new T.Shape(),hole=new T.Path()
  if(teeth){
   for(let i=0;i<teeth;i++)for(const [phase,radius] of [[0,.81],[.22,.81],[.27,1],[.73,1],[.78,.81]]){
    const a=(i+phase)*PI*2/teeth
    shape[i+phase?'lineTo':'moveTo'](cos(a)*r*radius,sin(a)*r*radius)
   }
   shape.closePath()
  }else shape.absarc(0,0,r,0,2*PI,false)
  hole.absarc(0,0,bore,0,2*PI,true)
  shape.holes.push(hole)
  const part=plate(parent,m,shape,x,y,z,h,.006)
  part.rotation.x=-PI/2
  return part
 }
 function rivet(parent,x,y,z,r=.022,m=steel){
  cylinder(parent,m,x,y,z,r,r*1.13,r*.72,6).rotation.x=PI/2
 }
 function toolPail(x,z,r,h){
  const pail=group(props,x,0,z)
  const n=14
  cylinder(pail,black,0,h*.39,0,r*.95,r*.88,h*.78,n)
  for(let i=0;i<n;i++){
   const angle=i*2*PI/n
   const piece=box(pail,wood,sin(angle)*r,h/2,cos(angle)*r,2*r*Math.tan(PI/n)-.005,h+rand()*.018,.047,.004)
   piece.rotation.y=angle
  }
  for(const y of [.17,.79]){
   mesh(pail,iron,new T.CylinderGeometry(r+.032,r+.032,h*.105,n,1,true),0,y*h,0)
   rivet(pail,0,y*h,r+.034,.018)
  }
  for(let j=0;j<9;j++){
   const u=cos(j*2.4)*r*.69,v=sin(j*2.4)*r*.69
   const end=[u*1.57,h*(1.16+rand()*.65),v*1.57]
   rod(pail,j%3?steel:iron,[u*.5,.13,v*.5],end,.021,j%2?.018:.031,7)
   if(j%3===1)rod(pail,wood,end,[end[0]+u*.16,end[1]+.16,end[2]+v*.16],.035)
  }
 }
 function bench(x,z,y,w,d,rotation=0){
  const top=group(props,x,y,z)
  top.rotation.y=rotation
  for(let j=0;j<4;j++)box(top,wood,0,-.064,(j-1.5)*d/4,w,.128,d/4-.009,.012)
  for(const side of [-1,1]){
   const u=side*(w/2-.16)
   box(top,wood,u,-.175,0,.17,.13,d,.015)
   for(const v of [-1,1]){
    const edge=v*(d/2-.12)
    box(top,wood,u,-(y+.21)/2,edge,.148,y-.21,.145,.014)
    box(top,iron,u,.06-y,edge,.17,.118,.17,.01)
    box(top,iron,u,-.096,v*(d/2+.004),.22,.19,.03,.006)
    if(v===1)for(const dx of [-.066,.066])rivet(top,u+dx,-.09,d/2+.024)
    box(top,wood,u-side*.16,-.335,edge,.091,.432,.115,.012).rotation.z=side*.83
   }
  }
  box(top,wood,0,-y+.21,0,w-.26,.11,.13,.014)
  return top
 }
 function mallet(parent,x,z,a){
  const hammer=group(parent,x,.055,z)
  hammer.rotation.y=a
  rod(hammer,wood,[-.29,0,0],[.18,0,0],.034,.022)
  box(hammer,steel,.162,0,0,.12,.108,.28,.016)
  box(hammer,iron,.162,0,0,.135,.118,.088,.008)
 }

 // Forged anvil. The thin polished strike plate is flush with the hot tooth at .85.
 const anvil=group(props,-.36,0,.89)
 stone(anvil,darkstone,0,.12,0,.96,.24,.63)
 box(anvil,iron,0,.267,0,.74,.073,.48,.017)
 const web=new T.Shape()
 web.moveTo(-.36,.296)
 web.bezierCurveTo(-.25,.35,-.21,.36,-.21,.48)
 web.bezierCurveTo(-.21,.61,-.35,.645,-.45,.668)
 web.lineTo(-.45,.79)
 web.lineTo(.49,.79)
 web.lineTo(.49,.694)
 web.bezierCurveTo(.28,.682,.178,.594,.178,.492)
 web.bezierCurveTo(.178,.381,.279,.353,.36,.296)
 web.closePath()
 plate(anvil,iron,web,0,0,0,.346,.014)
 box(anvil,steel,.02,.821,0,1,.058,.39,.009)
 rod(anvil,steel,[-.418,.721,0],[-.86,.771,0],.135,.015,16)
 box(anvil,black,.402,.851,0,.083,.003,.087)
 for(const side of [-1,1]){
  for(const d of [-1,1]){
   box(anvil,iron,.28*side,.337,.164*d,.153,.066,.136,.012)
   cylinder(anvil,steel,.28*side,.379,.182*d,.027,.03,.021,6)
  }
 }
 toolPail(-1.37,1.05,.189,.422)
 const chipShape=new T.DodecahedronGeometry(1)
 for(let j=0;j<54;j++){
  const a=rand()*PI,r=.53+rand()**2*.46,size=.014+rand()**3*.047
  const chip=mesh(anvil,[iron,darkstone,steel][j%3],chipShape,cos(a)*r,size*.24,sin(a)*r*.86)
  chip.scale.set(size*1.5,size*.45,size)
  chip.rotation.set(rand()*.4,rand()*PI,rand()*.37)
 }
 const rear=bench(3.2,-4.14,.9,3.16,.99)
 ring(rear,brass,-.43,.085,0,.466,.214,.15,16).rotation.z=.16
 ring(rear,steel,-.43,.193,0,.258,.213,.061)
 for(let i=0;i<3;i++)ring(rear,i===1?copper:brass,.48,.039+i*.08,-.15,.25,.165,.067)
 for(let j=0;j<3;j++)ring(rear,brass,1.04+j*.168,.117,-.272+j*.134,.084,.057,.225)
 mallet(rear,.766,.231,-.14)
 const wheel=group(props,.84,.72,-4.54)
 wheel.rotation.x=1.38
 ring(wheel,brass,0,0,0,.756,.49,.135,18)
 ring(wheel,iron,0,0,0,.187,.095,.237)
 for(let j=0;j<6;j++){
  const a=j*PI/3
  box(wheel,brass,.335*cos(a),0,-.335*sin(a),.327,.102,.107,.013).rotation.y=a
 }
 toolPail(1.46,-3.8,.329,.782)
 toolPail(5.38,-3.52,.339,.868)
 function crate(x,z,w,h,d){
  const bin=group(props,x,0,z)
  for(const side of [-1,1]){
   for(let j=0;j<3;j++){
    box(bin,wood,0,h*(j+.5)/3,side*d/2,w,h/3-.009,.052,.005)
    box(bin,wood,side*w/2,h*(j+.5)/3,0,.052,h/3-.009,d,.005)
   }
   for(const u of [-1,1])box(bin,wood,side*(w/2-.033),h*.5,u*d/2,.074,h+.04,.105,.008)
   for(const y of [.08,h-.08])rivet(bin,side*(w/2-.033),y,d/2+.058)
  }
  return bin
 }
 crate(2.3,-4.02,.787,.59,.75)
 const parts=crate(4.237,-3.777,.977,.535,.796)
 for(let i=0;i<6;i++)ring(parts,i%3?brass:copper,(i%3-1)*.285,.513+rand()*.119,i<3?-.18:.18,.128,.089,.299)

 // The bare patch in the middle of the table is where the fourth helper sets a billet.
 const stack=bench(-6.448,.35,.85,2.04,1.086,-PI/2)
 const billet=new T.Shape([[-.308,0],[.308,0],[.264,.128],[-.264,.128]].map(([x,y])=>new T.Vector2(x,y)))
 for(const side of [-1,1])for(let row=0;row<3;row++){
  for(let k=0;k<3-row;k++){
   const block=plate(stack,row===2?gold:brass,billet,side*.594+(k-1+row*.5)*.258,.011+row*.151,0,.221,.009)
   block.rotation.y=PI/2+(rand()-.5)*.097
  }
 }
 toolPail(6.42,-3.6,.279,.615)

 // The trough is open along the smith's side. Its copper supply enters from the raised end.
 const tank=group(quenchBay,5.4,0,2.55)
 const waterEffects=group(quenchBay)
 waterEffects.userData.dynamic=true
 const patina=mat.stone.clone()
 patina.color.setHex(0x468778)
 patina.metalness=.36
 patina.roughness=.56
 patina.bumpScale=.004
 box(tank,black,0,.295,0,1.71,.59,4.6)
 for(const side of [-1,1]){
  const x=.789*side
  for(let j=0;j<6;j++){
   const z=(j-2.5)*.699
   stone(tank,darkstone,x,.276,z,.281,.552,.694)
   stone(tank,mat.stone,x,.649,z,.296,.205,.692)
  }
  const z=2.223*side
  stone(tank,darkstone,0,.27,z,1.875,.551,.26)
  stone(tank,mat.stone,0,.649,z,1.884,.207,.273)
  for(const v of [-1.809,1.831]){
   box(tank,patina,x,.759,v,.32,.038,.107,.009)
   box(tank,patina,x+side*.155,.39,v,.037,.764,.106,.008)
   box(tank,copper,x+side*.159,.681,v,.047,.078,.111,.005)
   cylinder(tank,brass,x,.787,v,.027,.027,.024,6)
  }
  box(tank,patina,side*.591,.373,2.373,.129,.75,.04,.008)
  box(tank,patina,side*.591,.761,2.224,.129,.042,.335,.007)
  box(tank,copper,side*.591,.697,2.378,.143,.092,.043,.006)
  for(const y of [.113,.673])rivet(tank,side*.591,y,2.404,.026,brass)
 }
 stone(tank,darkstone,0,1.12,-2.223,1.65,.766,.32)
 stone(tank,mat.stone,0,1.558,-2.223,1.716,.134,.423)
 box(tank,iron,0,1.203,-2.038,.434,.53,.057,.018)
 for(const x of [-.17,.17])for(const y of [1.013,1.393])rivet(tank,x,y,-1.993,.026)
 for(const [z,r,h] of [[-1.993,.16,.067],[-1.918,.108,.119],[-1.725,.072,.36],[-1.575,.092,.069]]){
  cylinder(tank,r>.1?patina:copper,0,1.254,z,r,r,h,18).rotation.x=PI/2
 }
 const elbow=new T.QuadraticBezierCurve3(new T.Vector3(0,1.254,-1.552),new T.Vector3(0,1.254,-1.396),new T.Vector3(0,1.1,-1.396))
 mesh(tank,copper,new T.TubeGeometry(elbow,10,.072,12),0,0,0)
 cylinder(tank,brass,0,1.096,-1.396,.087,.083,.068)
 cylinder(tank,black,0,1.061,-1.396,.061,.061,.008)
 // Combine environment reflections with the window bars and hot metal mirrored in the ripples.
 const seconds={value:0},immersion={value:0}
 const reflectionMap={value:null},reflectionLens={value:new T.Matrix4()},reflecting={value:0}
 const water=new T.MeshStandardMaterial({color:0x0c292a,metalness:.12,roughness:.26})
 water.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{seconds,immersion,reflectionMap,reflectionLens,reflecting})
  shader.vertexShader='varying vec3 basinPosition; varying vec2 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n basinPosition=(modelMatrix*vec4(position,1.)).xyz;pool=vec2(position.x,-position.y);')
  shader.fragmentShader=`
   varying vec3 basinPosition;
   varying vec2 pool;
   uniform float seconds, immersion, reflecting;
   uniform mat4 reflectionLens;
   uniform sampler2D reflectionMap;
   // A moving network of refracted highlights. Fade out cells that are
   // smaller than a pixel rather than shimmering across a distant room.
   float caustic(vec2 p) {
    vec2 cell=floor(p),local=fract(p);
    vec2 nearest=vec2(8.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 k=vec2(float(i),float(j)),id=cell+k;
     vec2 phase=vec2(dot(id,vec2(17.14,4.74)),dot(id,vec2(3.19,13.21)));
     vec2 delta=k+.5+.339*sin(phase+seconds*vec2(.824,-.911))-local;
     float d=dot(delta,delta);
     nearest=vec2(min(d,nearest.x),min(nearest.y,max(d,nearest.x)));
    }
    float edge=nearest.y-nearest.x,aa=max(.01,fwidth(edge));
    return (1.-smoothstep(.008,.048+aa*.66,edge))*(1.-smoothstep(.12,.79,aa));
   }
   // Filter distant crests as their spacing approaches the projected pixel size.
   vec3 ripple(vec2 offset,float phase){
    float r=length(offset)+.009*sin(21.*offset.x+seconds)*cos(18.*offset.y-seconds);
    float a=29.*r-phase;
    float envelope=exp(-2.65*r)*(1.-smoothstep(1.2,3.1,fwidth(a)));
    return vec3(offset/max(r,.005)*sin(a),smoothstep(.45,1.,cos(a)))*envelope;
   }
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec2 q=pool, dip=q-vec2(-.15,.10);
   vec2 flow=q+vec2(0.,1.396);
   vec3 tap=ripple(flow,seconds*6.4), quench=immersion*ripple(dip,seconds*5.);
   vec2 slope=.029*vec2(sin(11.*q.y+seconds*1.4+sin(5.*q.x)),cos(9.*q.x-seconds));
   slope+=.017*vec2(cos(22.*q.x+6.*q.y+2.*seconds),sin(18.*q.y+7.*q.x-seconds));
   slope+=.013*vec2(cos(66.*q.y+21.*q.x+seconds),sin(47.*q.y-44.*q.x-seconds));
   slope+=.084*tap.xy+.098*quench.xy;
   vec3 nWater=normalize(vec3(slope.x,1.,slope.y));
   normal=mat3(viewMatrix)*nWater;
   vec3 reflection=reflect(normalize(basinPosition-cameraPosition),nWater);
   vec3 wall=basinPosition+reflection*((8.-basinPosition.x)/max(.001,reflection.x));
   float bay=abs(fract((wall.z+5.)/3.72)-.5);
   float sky=smoothstep(.08,.28,reflection.x)*(1.-smoothstep(.25,.41,bay))*smoothstep(.8,1.5,wall.y);
   float rim=smoothstep(0.,.15,min(.66-abs(q.x),2.125-abs(q.y)));
   float light=pow(max(0.,1.-length((dip+slope*.29)*vec2(4.6,1.65))),2.);
   float churn=length(flow)+.018*sin(37.*flow.x+seconds*4.)*cos(42.*flow.y-seconds*3.);
   float foam=(1.-smoothstep(.042,.135,churn))*(.55+.45*tap.z);
   vec2 ray=q*vec2(3.562,4.017)+slope*1.713+vec2(.17*sin(seconds),-.08*seconds);
   ray+=.164*sin(3.57*ray.yx+seconds*.819+sin(1.37*ray));
   float caustics=caustic(ray)*(.677+.313*sin(2.839*q.x+1.732*q.y+seconds*.922));
   totalEmissiveRadiance+=rim*(vec3(.042,.107,.091)*caustics*(.37+.63*sky)
     +vec3(.077,.139,.18)*sky*(.62+6.*slope.x)*(1.-.82*reflecting)
     +vec3(.09,.17,.19)*(tap.z+quench.z)+vec3(.32,.48,.52)*foam
     +vec3(1.9,.49,.055)*light*immersion);
  `).replace('#include <opaque_fragment>',`
   // Keep the narrow daylight reflection from washing out the deeper water.
   float glint=max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b));
   outgoingLight=(.45+.55*rim)*(totalDiffuse+totalEmissiveRadiance+vec3(.55,.84,.93)*totalSpecular/(1.+5.5*glint));
   if(reflecting>.5){
    vec4 clip=reflectionLens*vec4(basinPosition+.377*vec3(slope.x,0.,slope.y),1.);
    vec2 uvRefl=clip.xy/clip.w*.5+.5;
    vec3 reflected=texture2D(reflectionMap,clamp(uvRefl,.002,.998)).rgb;
    float incidence=clamp(dot(nWater,normalize(cameraPosition-basinPosition)),0.,1.);
    float fresnel=.112+.71*pow(1.-incidence,3.21);
    vec3 silver=reflected/(1.+.16*reflected)*vec3(.74,.89,.96);
    outgoingLight+=silver*fresnel*(.63+.37*rim);
   }
   #include <opaque_fragment>
  `)
 }
 const surface=mesh(waterEffects,water,new T.PlaneGeometry(1.384,4.242),5.4,.63,2.55)
 surface.castShadow=false
 surface.rotation.x=-PI/2
 surface.receiveShadow=true
 // Only the trough uses a second camera. Crop its frustum tightly to the
 // water quadrilateral so a small framebuffer resolves the reflected room.
 const mirror=new T.PerspectiveCamera(),clipPlane=new T.Plane(),clip=new T.Vector4()
 const projected=new T.Matrix4(),previous=new T.Matrix4(),crop=new T.Matrix4()
 const point=new T.Vector3(),forward=new T.Vector3(),eye=new T.Vector3(),corner=new T.Vector4()
 const halfW=surface.geometry.parameters.width/2,halfD=surface.geometry.parameters.height/2
 let target,busy=false,last=-Infinity
 function bounds(matrix){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const x of [-halfW,halfW])for(const y of [-halfD,halfD]){
   point.set(x,y,0).applyMatrix4(surface.matrixWorld).applyMatrix4(matrix)
   x0=min(x0,point.x);x1=max(x1,point.x)
   y0=min(y0,point.y);y1=max(y1,point.y)
  }
  return [x0,x1,y0,y1]
 }
 kit.reflectWater=(renderer,camera,t,overview=false)=>{
  if(busy||!surface.visible||!camera.isPerspectiveCamera)return
  surface.updateWorldMatrix(true,false)
  const level=surface.matrixWorld.elements[13]
  eye.setFromMatrixPosition(camera.matrixWorld)
  if(eye.y<=level+.008){reflecting.value=0;return}
  projected.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const resolution=overview?96:224
  if(target?.width===resolution&&reflecting.value&&previous.equals(projected)&&
    t>=last&&t-last<(overview ? .31 : .105))return
  const [left,right,bottom,top]=bounds(projected)
  if(left>1||right< -1||bottom>1||top< -1)return

  eye.y=2*level-eye.y
  camera.getWorldDirection(forward).reflect(up)
  mirror.position.copy(eye)
  mirror.up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(up)
  mirror.lookAt(point.copy(eye).add(forward))
  mirror.near=camera.near;mirror.far=camera.far
  mirror.updateMatrixWorld()
  crop.multiplyMatrices(camera.projectionMatrix,mirror.matrixWorldInverse)
  const [x0,x1,y0,y1]=bounds(crop)
  const w=(x1-x0)*1.147,h=(y1-y0)*1.147
  if(!(w>0&&h>0))return
  crop.set(2/w,0,0,-(x1+x0)/w,0,2/h,0,-(y1+y0)/h,0,0,1,0,0,0,0,1)
  const lens=mirror.projectionMatrix.multiplyMatrices(crop,camera.projectionMatrix)
  // Oblique near plane: retain only surfaces above the water. The inverse
  // projection handles a shifted lens as well as a centred perspective.
  clipPlane.set(up,-level-.004).applyMatrix4(mirror.matrixWorldInverse)
  const n=clipPlane.normal
  clip.set(n.x,n.y,n.z,clipPlane.constant)
  const inverse=mirror.projectionMatrixInverse.copy(lens).invert()
  corner.set(Math.sign(n.x),Math.sign(n.y),1,1).applyMatrix4(inverse)
  const span=clip.dot(corner)
  if(span<=.00001)return
  clip.multiplyScalar(2/span)
  const m=lens.elements
  m[2]=clip.x-m[3];m[6]=clip.y-m[7];m[10]=clip.z-m[11];m[14]=clip.w-m[15]
  inverse.copy(lens).invert()
  if(!target){
   target=new T.WebGLRenderTarget(resolution,resolution,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:false
   })
   target.texture.name='Quench trough reflection'
   reflectionMap.value=target.texture
  }else if(target.width!==resolution)target.setSize(resolution,resolution)
  const oldTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
  const shadows=renderer.shadowMap
  const auto=shadows.autoUpdate,dirty=shadows.needsUpdate,xr=renderer.xr.enabled,clear=renderer.autoClear
  busy=true
  try{
   surface.visible=false
   renderer.xr.enabled=false
   shadows.autoUpdate=shadows.needsUpdate=false
   renderer.autoClear=true
   renderer.setRenderTarget(target)
   renderer.render(scene,mirror)
   reflectionLens.value.multiplyMatrices(lens,mirror.matrixWorldInverse)
   reflecting.value=1;previous.copy(projected);last=t
  }finally{
   surface.visible=true
   renderer.xr.enabled=xr;renderer.autoClear=clear
   shadows.autoUpdate=auto;shadows.needsUpdate=dirty
   busy=false
   renderer.setRenderTarget(oldTarget,face,mip)
  }
 }
 const streamMat=new T.MeshStandardMaterial({color:0x7794a3,metalness:.44,roughness:.17,transparent:true,opacity:.68,depthWrite:false})
 mesh(waterEffects,streamMat,new T.CylinderGeometry(.048,.032,.443,10),5.4,.847,1.154)
 const shine=new T.MeshBasicMaterial({color:0xb9e6ff,transparent:true,opacity:.62,depthWrite:false})
 const stream=new T.InstancedMesh(new T.SphereGeometry(1,6,4),shine,23)
 waterEffects.add(stream)
 // Reuse one texture for steam and the flash so the standalone version needs no new assets.
 const size=64,rgba=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size-.5,v=y/size-.5
  const a=max(0,1-4*(u*u+v*v))**3
  rgba.set([255,255,255,255*a*(.84+.16*sin(21*u+2*sin(27*v))*cos(37*v+u*26))],4*(y*size+x))
 }
 const smokeMap=new T.DataTexture(rgba,size,size)
 smokeMap.magFilter=T.LinearFilter
 smokeMap.needsUpdate=true
 function haze(color){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:smokeMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  effects.add(sprite)
  return sprite
 }
 const vapor=Array.from({length:10},()=>haze(0xc2d9e8))
 waterEffects.add(...vapor)
 const impact=haze(0xff891e)
 impact.position.set(-.36,.919,.912)
 const embers=new T.InstancedMesh(new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}),46)
 effects.add(embers)
 // Sparks trail tangent to their ballistic paths. Each strike coincides with the hammer bottoming out.
 const paths=Array.from({length:embers.count},()=>{
  const a=rand()*2*PI,speed=1.1+2.66*rand()
  return {x:speed*cos(a),z:speed*sin(a),y:.6+2.6*rand(),delay:.055*rand(),life:.17+rand()*.27}
 })
 const instance=new T.Object3D(),velocity=new T.Vector3(),color=new T.Color()
 stream.frustumCulled=embers.frustumCulled=false
 return function updateStations(t,active){
  seconds.value=t
  immersion.value=active[2]?min(1,max(0,(-sin(2*t)-.03)*1.6)):0
  const age=(t+.4)%1
  impact.visible=!!active[0]&&age<.17
  if(impact.visible){
   impact.material.opacity=(1-age/.17)**2
   impact.scale.setScalar(.64+age*2)
  }
  let count=0
  if(active[0]&&age<.5)for(const s of paths){
   const dt=age-s.delay,f=dt/s.life
   if(f<0||f>=1)continue
   instance.position.set(-.36+dt*s.x,.923+dt*(s.y-5.7*dt),.89+dt*s.z)
   velocity.set(s.x,s.y-11.4*dt,s.z)
   instance.scale.set(.012*(1-f),.021+.012*velocity.length(),.012*(1-f))
   instance.quaternion.setFromUnitVectors(up,velocity.normalize())
   instance.updateMatrix()
   embers.setMatrixAt(count,instance.matrix)
   embers.setColorAt(count++,color.setRGB(1.5*(1-f),.78*(1-f)**2,.12*(1-f)**3))
  }
  embers.count=count
  if(count){embers.instanceMatrix.needsUpdate=true;embers.instanceColor.needsUpdate=true}
  for(let i=0;i<vapor.length;i++){
   const puff=vapor[i],u=(t*.758+i*.1)%1
   puff.visible=!!active[2]
   if(!puff.visible)continue
   const heat=max(0,-sin(2*(t-u/.758)))
   puff.position.set(5.25+.185*sin(i*16+u*3)+u*.33,.651+u*1.32,2.65+.08*cos(i*11+u))
   puff.material.opacity=.29*heat*(1-u)
   puff.material.rotation=u*2.2+i*5.4
   puff.scale.set(.26+.67*u,.32+.73*u,1)
  }
  instance.quaternion.identity()
  for(let i=0;i<stream.count;i++){
   const u=(t*(i<8?3.2:2.2)+i*.618)%1,a=i*2.4
   const r=i<8?.044-.01*u:.046+.156*u
   instance.position.set(5.4+cos(a)*r,.632+(i<8?.427*(1-u*u):.3*u*(1-u)),1.154+sin(a)*r)
   instance.scale.set(.008,i<8?.042+.037*u:.013,.008)
   instance.updateMatrix()
   stream.setMatrixAt(i,instance.matrix)
  }
  stream.instanceMatrix.needsUpdate=true
 }
}
