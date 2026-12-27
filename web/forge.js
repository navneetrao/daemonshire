import * as T from './three.module.min.js'
import {forgeKit,batchForge} from './forge-kit.js'
import {buildHall} from './forge-hall.js'
import {buildHearth} from './forge-hearth.js'
import {buildStations} from './forge-stations.js'
import {createForgeWorker} from './forge-workers.js'

const seats=[[.15,0,.12],[-6.35,.52,-2.9],[4.05,0,2.65],[3.2,0,-3.2],[-5.5,0,.35]]
const {sin,cos,PI,min,max}=Math
function lightHall(T,scene,renderer){
 // A low-resolution radiance map accounts for the two banks of windows and
 // the hearth in polished metal without a per-frame cubemap capture.
 const w=128,h=64,pixels=new Float32Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const longitude=(x/w-.5)*PI*2,latitude=(y/h-.5)*PI
   const u=cos(longitude)*cos(latitude),v=sin(latitude),z=sin(longitude)*cos(latitude)
   const daylight=v>0&&v<.81&&(u>.57||z<-.72&&u>-.16)?(Math.abs(sin(longitude*14))>.17?1.65:.25):0
   const fire=max(0,-u*.68-z*.71+v*.13)**24*3
   const low=.07+max(0,v)*.085
   pixels.set([low+daylight*.71+fire,low+daylight*.91+fire*.36,low+daylight*1.26+fire*.067,1],4*(y*w+x))
 }
 const radiance=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType)
 radiance.mapping=T.EquirectangularReflectionMapping;radiance.needsUpdate=true
 const filter=new T.PMREMGenerator(renderer)
 const env=filter.fromEquirectangular(radiance)
 scene.environment=env.texture;scene.environmentIntensity=.46
 filter.dispose();radiance.dispose()
 scene.add(new T.HemisphereLight(0xfff3e8,0x9c7066,.46))
 const daylight=new T.DirectionalLight(0xd6eaff,3.65)
 daylight.position.set(5.3,6.4,-9)
 daylight.castShadow=true
 const shadow=daylight.shadow
 shadow.mapSize.set(2048,2048)
 Object.assign(shadow.camera,{left:-10,right:10,bottom:-8,top:8,near:.2,far:33})
 shadow.normalBias=.016;shadow.bias=-.00022;shadow.radius=2
 scene.add(daylight,daylight.target)
 const bounce=new T.PointLight(0xafd8ff,23,11)
 bounce.position.set(6.4,3.3,-.6);scene.add(bounce)
 const front=new T.DirectionalLight(0xffe1c1,.85)
 front.position.set(-4,6,6);scene.add(front)
 const impact=new T.PointLight(0xff6e17,0,2.9)
 impact.position.set(-.38,1.17,.89);scene.add(impact)
 return impact
}
function atmosphere({scene,random}){
 const shape=new T.BufferGeometry()
 const pts=[]
 for(let i=0;i<320;i++)pts.push(random()*14-7,random()*6,random()*8-4)
 shape.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 const dust=new T.Points(shape,new T.PointsMaterial({
   size:.016,transparent:true,opacity:.39,depthWrite:false,blending:T.AdditiveBlending,color:0xffe1c3
 }))
 scene.add(dust)
 // A thin haze catches light just inside the lancets.
 for(const x of [1.36,3.98,6.5,7.38]){
   const g=new T.PlaneGeometry(2,1)
   const {position,uv}=g.attributes
   for(let i=0;i<4;i++){
     const f=uv.getY(i)
     position.setXYZ(i,x+(uv.getX(i)-.5)*(2.6-f)-(1-f)*3.15,f*5.02,-4.76+(1-f)*4.45)
   }
   const shaft=new T.Mesh(g,new T.ShaderMaterial({
     transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
     vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`varying vec2 v;
      void main(){
        float mask=pow(sin(3.14159*v.x),2.)*sin(3.14159*v.y);
        float streaks=.55+.23*sin(37.*v.x)+.16*sin(81.*v.x);
        gl_FragColor=vec4(.68,.83,1.,mask*streaks*.067);
      }`
   }))
   shaft.renderOrder=2;scene.add(shaft)
 }
 return t=>{dust.position.set(.23*sin(t*.34),.19*sin(t*.53),.17*cos(t*.42))}
}
function contactShadow(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64)
 fade.addColorStop(0,'rgba(12,6,5,.97)');fade.addColorStop(.37,'rgba(14,8,7,.62)');fade.addColorStop(1,'rgba(14,8,7,0)')
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
export async function createForge(){
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true,alpha:false})
 if(!context)throw new Error('WebGL 2 is unavailable')
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,preserveDrawingBuffer:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.06
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,80)
 const loader=new T.TextureLoader()
 const [floor,stone,vista,metal]=await Promise.all(['forge-floor.jpg','forge-stone.jpg','forge-vista.jpg','forge-metal.jpg'].map(file=>loader.loadAsync(file)))
 for(const tex of [floor,stone,vista,metal]){
   tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
 }
 floor.wrapS=floor.wrapT=stone.wrapS=stone.wrapT=T.RepeatWrapping
 metal.wrapS=metal.wrapT=T.RepeatWrapping
 scene.background=vista
 scene.fog=new T.FogExp2(0x80756d,.008)
 const kit=forgeKit(T,scene,{floor,stone,vista,metal})
 // Pivot the whole bay around the smith so the rim, spout, steam and
 // tool tips share a transform, even as the scene is batched.
 const quench=kit.group(scene,3.28,0,2.38)
 quench.rotation.y=-.52
 kit.quenchBay=kit.group(quench,-4.05,0,-2.65)
 const impact=lightHall(T,scene,renderer)
 buildHall(kit)
 const furnace=buildHearth(kit),stations=buildStations(kit),dust=atmosphere(kit)
 batchForge(T,scene)
 const shade=contactShadow(),patch=new T.PlaneGeometry(1,1)
 function shadow(x,y,z,w,h,parent=scene){
   const smudge=new T.Mesh(patch,shade)
   smudge.rotation.x=-PI/2;smudge.position.set(x,y+.012,z);smudge.scale.set(w,h,1)
   parent.add(smudge);return smudge
 }
 for(const [x,z,w,d] of [[-.36,.89,2.2,1.65],[3.2,-4.1,4.66,2.5],[-6.41,.35,2.1,3.54],[-4.88,-.59,7.2,.85]])
   shadow(x,0,z,w,d)
 shadow(5.4,0,2.55,2.88,6.06,kit.quenchBay)
 shadow(-3.9,.52,-3.6,5.4,2.46)
 const crew=seats.map(([x,y,z],i)=>{
   const worker=createForgeWorker(T,i)
   worker.root.position.set(x,y,z)
   const parent=i===2?kit.quenchBay:scene
   parent.add(worker.root)
   worker.shadow=shadow(x,y,z,1.55,1.13,parent)
   return worker
 })
 const temp=new T.Vector3()
 const renderScene=forgeLightingPass(renderer,scene,camera)
 function project(x,y,z,w,h){
   temp.set(x,y,z).project(camera)
   return [(temp.x+1)*w*.5,(1-temp.y)*h*.5,temp.z]
 }
 let previous='',last=-1,points=[]
 canvas.addEventListener('webglcontextrestored',()=>{previous=''})
 function draw({width,height,angles,zoom,panX,panY,t,occupants}){
   if(context.isContextLost())return null
   const [yaw,tilt]=angles
   const key=[width,height,yaw,tilt,zoom,panX,panY,...occupants.map(p=>[p.slot,p.e.agent,!!p.e.waiting,!!p.e.offDuty,p.approach])].join(':')
   if(previous===key&&t>=last&&t-last<1/48){
     // A seek or privacy toggle can change the caption on a frozen frame.
     for(const point of points)point.e=occupants.find(p=>p.slot===point.slot).e
     return points
   }
   previous=key;last=t
   const ratio=min(globalThis.devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)))
   const w=Math.round(width*ratio),h=Math.round(height*ratio)
   if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
   const aspect=width/height
   const az=-.206+(yaw+.24)*.95,elevation=.396+(tilt-.49)*1.16
   const distance=17.7,dx=distance*cos(elevation)*sin(az),dz=distance*cos(elevation)*cos(az)
   const target=new T.Vector3(-.45,1.48,.12)
   camera.position.set(dx,distance*sin(elevation),dz).add(target)
   camera.lookAt(target)
   camera.fov=2*Math.atan(max(.234,.415/aspect))*180/PI
   camera.setViewOffset(width*zoom,height*zoom,(zoom-1)*width/2-panX,(zoom-1)*height/2-panY,width,height)
   camera.updateMatrixWorld()
   vista.repeat.set(.71/zoom,.73/zoom)
   const skyX=min(.29,max(0,.27+az*.26)),skyY=min(.27,.23-(elevation-.39)*.28)
   vista.offset.set(skyX+(1-1/zoom)*.355-panX/(width*zoom)*.71,skyY+(1-1/zoom)*.365+panY/(height*zoom)*.73)
   const active=[]
   points=[]
   for(const [i,worker] of crew.entries()){
     const actor=occupants.find(p=>p.slot===i)
     worker.root.visible=worker.shadow.visible=!!actor
     if(!actor)continue
     const {e,approach}=actor,moving=approach>0
     active[i]=!moving&&!e.waiting&&!e.offDuty
     worker.root.position.set(...seats[i])
     if(moving)worker.root.translateZ(-approach*[1.12,.96,1.25,1.5,1.1][i])
     worker.shadow.position.x=worker.root.position.x;worker.shadow.position.z=worker.root.position.z
     worker.update(t,{moving,waiting:e.waiting||e.offDuty})
     const {x,y,z}=worker.root.getWorldPosition(temp)
     const [left,bottom,depth]=project(x,y,z,width,height)
     const [right,top]=project(x,y+1.88,z,width,height)
     points.push({slot:i,x:(left+right)/2,y:bottom,s:bottom-top,e,depth})
   }
   furnace(t,active[1]);stations(t,active);dust(t)
   impact.intensity=active[0]?1.2+4*max(0,1-Math.abs(t%1-.6)*7):0
   renderScene()
   return points.sort((a,b)=>b.depth-a.depth)
 }
 return {canvas,draw}
}

// Short-range ambient occlusion at feet and stone joints, plus a soft halo
// from the furnace. Reconstruct view coordinates from the actual zoomed lens.
function forgeLightingPass(renderer,scene,camera){
 const gl=renderer.getContext()
 if(!gl.getExtension('EXT_color_buffer_float'))return ()=>renderer.render(scene,camera)
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const bright=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 quad.frustumCulled=false
 const pixel=new T.Vector2()
 const common={source:{value:main.texture},pixel:{value:pixel}}
 const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const glow=new T.ShaderMaterial({uniforms:common,vertexShader,depthTest:false,depthWrite:false,
   fragmentShader:`varying vec2 v;uniform sampler2D source;uniform vec2 pixel;
    void main(){
      vec3 glow=vec3(0.);
      for(int i=0;i<4;i++)for(int j=0;j<4;j++){
        vec3 c=texture2D(source,v+pixel*(vec2(float(i),float(j))-1.5)*2.).rgb;
        glow+=min(max(c-.85,0.),vec3(3.5));
      }
      gl_FragColor=vec4(glow/16.,1.);
    }`})
 const grade=new T.ShaderMaterial({uniforms:{...common,depth:{value:main.depthTexture},glowMap:{value:bright.texture},
     inverseLens:{value:camera.projectionMatrixInverse},lens:{value:camera.projectionMatrix}},
   vertexShader,depthTest:false,depthWrite:false,
   fragmentShader:`varying vec2 v;
    uniform vec2 pixel;
    uniform sampler2D source,depth,glowMap;
    uniform mat4 inverseLens,lens;
    vec3 positionAt(vec2 q){
      vec4 pos=inverseLens*vec4(vec3(q,texture2D(depth,q).r)*2.-1.,1.);
      return pos.xyz/pos.w;
    }
    vec3 shorter(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
    float occlusion(){
      vec3 pos=positionAt(v);
      if(pos.z < -48.)return 1.;
      vec3 dx=shorter(positionAt(v+vec2(pixel.x,0.))-pos,pos-positionAt(v-vec2(pixel.x,0.)));
      vec3 dy=shorter(positionAt(v+vec2(0.,pixel.y))-pos,pos-positionAt(v-vec2(0.,pixel.y)));
      vec3 n=normalize(cross(dx,dy));
      vec2 radius=vec2(lens[0][0],lens[1][1])*.32/-pos.z;
      float a=6.28*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
      vec2 dir=vec2(cos(a),sin(a));
      float result=0.;
      for(int i=0;i<14;i++){
        dir=mat2(-.737,.676,-.676,-.737)*dir;
        float d=(float(i)+1.)/14.;
        vec3 off=positionAt(v+radius*dir*d)-pos;
        float len=length(off);
        result+=max(0.,dot(off,n)/(len+.003)-.075)*(1.-smoothstep(.08,.78,len));
      }
      return max(.34,1.-result*.125);
    }
    void main(){
      vec3 light=texture2D(glowMap,v).rgb*.24;
      vec2 dir=vec2(1.,0.);
      for(int i=0;i<16;i++){
        dir=mat2(-.737,.676,-.676,-.737)*dir;
        float r=(float(i)+.6)/16.;
        light+=texture2D(glowMap,v+dir*pixel*(6.+r*r*56.)).rgb*.0475;
      }
      vec3 color=texture2D(source,v).rgb;
      color*=mix(occlusion(),1.,smoothstep(1.1,3.,max(color.r,color.b)));
      gl_FragColor=vec4(color+light*.39,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
 return ()=>{
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   main.setSize(w,h);bright.setSize(Math.ceil(w/8),Math.ceil(h/8))
   pixel.set(1/w,1/h)
   renderer.setRenderTarget(main);renderer.render(scene,camera)
   quad.material=glow;renderer.setRenderTarget(bright);renderer.render(quad,ortho)
   quad.material=grade;renderer.setRenderTarget(null);renderer.render(quad,ortho)
 }
}
