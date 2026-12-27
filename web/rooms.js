import * as T from './three.module.min.js'
import {forgeKit,batchForge} from './forge-kit.js'
import {createRoomWorker} from './forge-workers.js'
import {buildForge} from './forge.js'
import {buildObservatory} from './observatory.js'
import {buildSkyport} from './skyport.js'
import {buildAlchemy} from './alchemy.js'

const {sin,cos,PI,min,max}=Math
const night='room-night.jpg'
const rooms=[
 [buildObservatory,night],
 [buildSkyport,'room-sunset.jpg'],
 [buildForge,'forge-vista.jpg'],
 [buildAlchemy,night]
]

function reflections(renderer){
 // Cool windows and warm lanterns reflect off polished metal without
 // capturing the whole room in a cubemap on every frame.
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
 filter.dispose();radiance.dispose()
 return env.texture
}
function contactShadow(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64)
 fade.addColorStop(0,'rgba(12,6,5,.97)');fade.addColorStop(.37,'rgba(14,8,7,.62)');fade.addColorStop(1,'rgba(14,8,7,0)')
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}

// All four interiors share a context, lighting pass, and texture cache.
// The tower requests a scene only when its door is opened.
export function createRoomRenderer(){
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true,alpha:false})
 if(!context)throw new Error('WebGL 2 is unavailable')
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,preserveDrawingBuffer:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const camera=new T.PerspectiveCamera(30,1,.1,80)
 const environment=reflections(renderer)
 const renderScene=lightingPass(renderer,camera)
 const shade=contactShadow(),patch=new T.PlaneGeometry(1,1)
 const loader=new T.TextureLoader(),textures=new Map()
 function texture(file,repeat=true){
   if(!textures.has(file))textures.set(file,loader.loadAsync(file).then(map=>{
     map.colorSpace=T.SRGBColorSpace
     map.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
     if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
     return map
   }))
   return textures.get(file)
 }
 let lastScene
 canvas.addEventListener('webglcontextrestored',()=>{lastScene=null})
 async function load(index){
   const [build,sky]=rooms[index]
   const [floor,stone,metal,vista,wood]=await Promise.all([
     texture('forge-floor.jpg'),texture('forge-stone.jpg'),texture('forge-metal.jpg'),
     texture(sky,false),build!==buildForge?texture('room-wood.jpg'):null
   ])
   const scene=new T.Scene()
   scene.environment=environment
   scene.environmentIntensity=.46
   scene.background=vista
   const kit=forgeKit(T,scene,{floor,stone,metal,vista,wood})
   kit.shadow=(x,y,z,w,h,parent=scene)=>{
     const smudge=new T.Mesh(patch,shade)
     smudge.rotation.x=-PI/2;smudge.position.set(x,y+.012,z);smudge.scale.set(w,h,1)
     parent.add(smudge);return smudge
   }
   const room=build(kit)
   batchForge(T,scene)
   const {seats,azimuth=-.206,elevation=.396,distance=17.7,exposure=1.06}=room
   const target=new T.Vector3(...(room.target??[-.45,1.48,.12]))
   const crew=[]
   function createWorker(i){
     const [x,y,z,yaw]=seats[i]
     const worker=createRoomWorker(T,i,room)
     if(yaw!=null)worker.root.rotation.y=yaw
     const parent=room.parentFor?.(i)??scene
     parent.add(worker.root)
     worker.shadow=kit.shadow(x,y,z,1.55,1.13,parent)
     return worker
   }
   const temp=new T.Vector3()
   function project(x,y,z,w,h){
     temp.set(x,y,z).project(camera)
     return [(temp.x+1)*w*.5,(1-temp.y)*h*.5,temp.z]
   }
   let previous='',last=-1,points=[]
   function draw({width,height,angles,zoom,panX,panY,t,occupants}){
     if(context.isContextLost())return null
     const [yaw,tilt]=angles
     const key=[width,height,yaw,tilt,zoom,panX,panY,...occupants.map(p=>[p.slot,p.e.agent,!!p.e.waiting,!!p.e.offDuty,p.approach])].join(':')
     if(lastScene===scene&&previous===key&&t>=last&&t-last<1/48){
       // A seek or privacy toggle can change the caption on a frozen frame.
       for(const point of points)point.e=occupants.find(p=>p.slot===point.slot).e
       return points
     }
     previous=key;last=t;lastScene=scene
     renderer.toneMappingExposure=exposure
     const ratio=min(globalThis.devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)))
     const w=Math.round(width*ratio),h=Math.round(height*ratio)
     if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
     const aspect=width/height
     // Keep foreground piers outside the line of sight to the benches.
     const turn=(yaw+.24)*(room.turnScale??.95)
     const rise=(tilt-.49)*1.16
     const az=azimuth+turn,pitch=elevation+rise
     const dx=distance*cos(pitch)*sin(az),dz=distance*cos(pitch)*cos(az)
     camera.position.set(dx,distance*sin(pitch),dz).add(target)
     camera.lookAt(target)
     camera.fov=2*Math.atan(max(.234,.415/aspect))*180/PI
     camera.setViewOffset(width*zoom,height*zoom,(zoom-1)*width/2-panX,(zoom-1)*height/2-panY,width,height)
     camera.updateMatrixWorld()
     frameSky(vista,room.skyCrop,aspect,turn,rise,zoom,panX/width,panY/height)
     const active=[]
     points=[]
     for(let i=0;i<seats.length;i++){
       const actor=occupants.find(p=>p.slot===i)
       if(!actor&&!crew[i])continue
       const worker=crew[i]??=createWorker(i)
       worker.root.visible=worker.shadow.visible=!!actor
       if(!actor)continue
       const {e,approach}=actor,moving=approach>0
       active[i]=!moving&&!e.waiting&&!e.offDuty
       const [sx,sy,sz]=seats[i]
       worker.root.position.set(sx,sy,sz)
       if(moving)worker.root.translateZ(-approach*[1.12,.96,1.25,1.5,1.1][i])
       worker.shadow.position.x=worker.root.position.x;worker.shadow.position.z=worker.root.position.z
       worker.update(t,{moving,waiting:e.waiting||e.offDuty})
       const {x,y,z}=worker.root.getWorldPosition(temp)
       const [left,bottom,depth]=project(x,y,z,width,height)
       const [right,top]=project(x,y+1.88,z,width,height)
       points.push({slot:i,x:(left+right)/2,y:bottom,s:bottom-top,e,depth})
     }
     room.update(t,active)
     renderScene(scene)
     return points.sort((a,b)=>b.depth-a.depth)
   }
   return {canvas,draw}
 }
 return {load}
}

// Crop in top-left image coordinates. Keep the moon and sun round when a
// side panel changes the aspect ratio, then apply parallax and the same zoom
// and pan as the foreground. The Forge keeps its original painted framing.
function frameSky(vista,crop,aspect,turn,rise,zoom,panX,panY){
 // The last two values pin the composition to a point in the crop.
 let [u,v,w,h,anchorX=.5,anchorY=.5]=crop??[.21644,.04168,.71,.73]
 if(crop){
   const ratio=aspect*vista.image.height/vista.image.width
   const fitW=min(w,h*ratio),fitH=min(h,w/ratio)
   u+=(w-fitW)*anchorX;v+=(h-fitH)*anchorY
   w=fitW;h=fitH
 }
 const skyX=min(1-w,max(0,u+turn*.26))
 const skyY=min(1-h,max(0,1-v-h-rise*.28))
 vista.repeat.set(w/zoom,h/zoom)
 vista.offset.set(skyX+w*((zoom-1)*.5-panX)/zoom,skyY+h*((zoom-1)*.5+panY)/zoom)
}

// Short-range ambient occlusion at feet and stone joints, plus a soft halo
// from bright lights. Reconstruct view coordinates from the actual zoomed lens.
function lightingPass(renderer,camera){
 const gl=renderer.getContext()
 if(!gl.getExtension('EXT_color_buffer_float'))return scene=>renderer.render(scene,camera)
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
 return scene=>{
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   main.setSize(w,h);bright.setSize(Math.ceil(w/8),Math.ceil(h/8))
   pixel.set(1/w,1/h)
   renderer.setRenderTarget(main);renderer.render(scene,camera)
   quad.material=glow;renderer.setRenderTarget(bright);renderer.render(quad,ortho)
   quad.material=grade;renderer.setRenderTarget(null);renderer.render(quad,ortho)
 }
}
