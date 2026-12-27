import * as T from './three.module.min.js'
import {stationPath,createRoomTraffic} from './tower-routes.js'
import {createRoomEffects} from './tower-effects.js'
import {forgeKit,batchForge,surfaceNormals} from './forge-kit.js'
import {createRoomWorker,walkingCycle} from './forge-workers.js'
import {buildForge} from './forge.js'
import {buildObservatory} from './observatory.js'
import {buildSkyport} from './skyport.js'
import {buildAlchemy} from './alchemy.js'
import {buildTowerShell} from './tower-shell.js'
import {buildFoundation} from './tower-foundation.js'
import {towerOpenings,towerSizes,towerProjection,lowerFloor} from './tower-camera.js'

const {sin,cos,PI,min,max}=Math
const night='room-night.jpg'
const rooms=[buildObservatory,buildSkyport,buildForge,buildAlchemy]
// Both roof terraces open onto a single star field. Keep the moon above
// the eastern meridian, with the same mountains below the two parapets.
const westSky=[.024,.055,.601,.85,.52,.58]

// Frame the moon between the two open ribs. Sample the real lunar disc
// and penumbra from the same panorama, independently of the horizon crop.
function observatoryMoon(scene,vista){
 const center=new T.Vector2(),scale=new T.Vector2()
 const moon=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{sky:{value:vista},center:{value:center},scale:{value:scale}},
   depthTest:true,depthWrite:false,transparent:true,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
   fragmentShader:`varying vec2 v;
    uniform sampler2D sky;
    uniform vec2 center,scale;
    void main(){
      vec2 q=vec2(.726,.791)+(v-center)*scale;
      float radius=length((q-vec2(.726,.791))*vec2(1.777,1.));
      if(radius>.136)discard;
      gl_FragColor=vec4(texture2D(sky,q).rgb,1.-smoothstep(.063,.136,radius));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }))
 moon.renderOrder=-999
 moon.frustumCulled=false
 scene.add(moon)
 return (aspect,turn,rise,zoom,panX,panY)=>{
   center.set(.5+(.29-turn*.25)*zoom/aspect+panX,.677+rise*.38*zoom-panY)
   scale.set(.624*aspect/zoom,1.11/zoom)
 }
}

function reflections(renderer){
 // Cool windows and warm lanterns reflect off polished metal without
 // capturing the whole room in a cubemap on every frame.
 const w=128,h=64,pixels=new Float32Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const longitude=(x/w-.5)*PI*2,latitude=(y/h-.5)*PI
   const u=cos(longitude)*cos(latitude),v=sin(latitude),z=sin(longitude)*cos(latitude)
   const moonlight=v>0&&v<.81&&(u>.57||z<-.72&&u>-.16)?(Math.abs(sin(longitude*14))>.17?1.65:.25):0
   const fire=max(0,-u*.68-z*.71+v*.13)**24*3
   const low=.07+max(0,v)*.085
   pixels.set([low+moonlight*.71+fire,low+moonlight*.91+fire*.36,low+moonlight*1.26+fire*.067,1],4*(y*w+x))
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
// A focused room and its live opening use the same scene and animated rig.
export function createRoomRenderer(lensColor=()=>undefined){
 function appearance(e){return [e.agent,e.src,lensColor(e.agent)]}
 function outfit(e){return {identity:e.agent,provider:e.src,lensHue:lensColor(e.agent)}}
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true,alpha:false})
 if(!context)throw new Error('WebGL 2 is unavailable')
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,preserveDrawingBuffer:true})
 renderer.setClearColor(0,0)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const camera=new T.PerspectiveCamera(30,1,.1,80)
 const environment=reflections(renderer)
 const hdr=!!context.getExtension('EXT_color_buffer_float')
 const renderScene=lightingPass(renderer,camera)
 const shade=contactShadow(),patch=new T.PlaneGeometry(1,1)
 const loader=new T.TextureLoader(),textures=new Map()
 function texture(file,repeat=true){
   if(!textures.has(file))textures.set(file,loader.loadAsync(file).then(map=>{
     map.colorSpace=T.SRGBColorSpace
     map.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
     if(repeat){
       map.wrapS=map.wrapT=T.RepeatWrapping
       map.surfaceNormals=surfaceNormals(T,map)
     }
     return map
   }))
   return textures.get(file)
 }
 let lastScene,revision=0
 canvas.addEventListener('webglcontextrestored',()=>{lastScene=null;revision++})
 function resize(width,height){
   const ratio=min(globalThis.devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)))
   const w=max(1,Math.round(width*ratio)),h=max(1,Math.round(height*ratio))
   if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
 }
 const paths=rooms.map(()=>null),traffic=createRoomTraffic(paths)
 const wardrobe=Promise.all([texture('gnome-faces.jpg',false),texture('gnome-fabric.jpg',false)])
   .then(([faces,fabric])=>({faces,fabric}))
 const loaded=new Map()
 function load(index){
   if(!loaded.has(index))loaded.set(index,index===-1?buildOverview():buildInterior(index))
   return loaded.get(index)
 }
 async function buildInterior(index){
   const build=rooms[index]
   const [floor,stone,metal,sky,wood,costume]=await Promise.all([
     texture('forge-floor.jpg'),texture('forge-stone.jpg'),texture('forge-metal.jpg'),
     texture(night,false),build!==buildForge?texture('room-wood.jpg'):null,wardrobe
   ])
   // The image is shared, each lens needs its own crop and UV transform.
   const scene=new T.Scene(),vista=sky.clone()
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
   Object.assign(room,costume)
   const moon=index===0?observatoryMoon(scene,vista):null
   batchForge(T,scene)
   paths[index]=room.routes.map(stationPath)
   const effects=createRoomEffects(kit,room,index)
   const {seats,azimuth=-.206,elevation=.396,distance=17.7,exposure=1.06}=room
   const target=new T.Vector3(...(room.target??[-.45,1.48,.12]))
   const crew=[]
   function createWorker(i){
     const [x,y,z,yaw]=seats[i]
     const worker=createRoomWorker(T,i,room)
     if(yaw!=null)worker.root.rotation.y=yaw
     const parent=room.parentFor?.(i)??scene
     // The trough is rotated relative to the hall. Resolve its local bench
     // into the same coordinates as the stairs before moving the rig.
     worker.home=parent.localToWorld(new T.Vector3(x,y,z))
     const rotation=parent.getWorldQuaternion(new T.Quaternion())
     worker.facing=worker.root.rotation.y+new T.Euler().setFromQuaternion(rotation,'YXZ').y
     scene.add(worker.root)
     worker.shadow=kit.shadow(0,0,0,1.55,1.13)
     return worker
   }
   // Warm the first rig during room loading, before the first entrance.
   crew[0]=createWorker(0)
   crew[0].root.visible=crew[0].shadow.visible=false
   const temp=new T.Vector3()
   function project(x,y,z,w,h){
     temp.set(x,y,z).project(camera)
     return [(temp.x+1)*w*.5,(1-temp.y)*h*.5,temp.z]
   }
   const shadows=[]
   scene.traverse(o=>{if(o.isLight&&o.castShadow)shadows.push(o.shadow)})
   let lastShadow=-1
   // Separate caches prevent a paused close-up from reusing the overview's
   // projection, and let all four openings retain a frame between updates.
   const main={},opening={}
   // Seeking resets the mechanism once, whichever camera next sees it.
   let snapMotion=false
   function resetMotion(animateFirstFrame){
     effects.clear()
     snapMotion=!animateFirstFrame||main.time!=null||opening.time!=null
   }
   function draw({width,height,angles,zoom,panX,panY,t,occupants},output,refresh=true){
     if(context.isContextLost())return null
     const [yaw,tilt]=angles
     const cache=output?opening:main
     const walking=occupants.some(actor=>actor.moving)
     const cast=occupants.map(p=>[p.slot,appearance(p.e),!!p.e.waiting,!!p.e.offDuty,p.moving,p.outbound]).join(':')
     const key=[revision,width,height,yaw,tilt,zoom,panX,panY,output?.width,cast,effects.revision].join(':')
     const elapsed=t-cache.time
     if((output||lastScene===scene)&&cache.key===key&&elapsed>=0&&
       (elapsed===0||!walking&&(elapsed<1/48||output&&!refresh&&elapsed<.21))){
       for(const point of cache.points)point.e=occupants.find(p=>p.slot===point.slot).e
       return cache.points
     }
     if(!output)resize(width,height)
     const points=[]
     for(const shadow of shadows){
       shadow.autoUpdate=!output
       if(output&&(cast!==cache.cast||t<lastShadow||t-lastShadow>=.12||cache.revision!==revision)){
         shadow.needsUpdate=true
         lastShadow=t
       }
     }
     renderer.toneMappingExposure=exposure
     const aspect=width/height
     // Keep foreground piers outside the line of sight to the benches.
     const turn=(yaw+.24)*(room.turnScale??.95)
     const rise=(tilt-.49)*1.16
     const az=azimuth+turn,pitch=elevation+rise
     const dx=distance*cos(pitch)*sin(az),dz=distance*cos(pitch)*cos(az)
     camera.position.set(dx,distance*sin(pitch),dz).add(target)
     camera.lookAt(target)
     camera.fov=2*Math.atan(max(room.minHalfFov??.234,.415/aspect))*180/PI
     camera.setViewOffset(width*zoom,height*zoom,(zoom-1)*width/2-panX,(zoom-1)*height/2-panY,width,height)
     camera.updateMatrixWorld()
     scene.background=index<2&&output?null:vista
     moon?.(aspect,turn,rise,zoom,panX/width,panY/height)
     frameSky(vista,index<2?westSky:room.skyCrop,aspect,turn,rise,zoom,panX/width,panY/height)
     const active=[]
     for(let i=0;i<seats.length;i++){
       const actor=occupants.find(p=>p.slot===i)
       if(!actor&&!crew[i])continue
       const worker=crew[i]??=createWorker(i)
       worker.root.visible=worker.shadow.visible=!!actor
       if(!actor)continue
       const {e,moving,distance,outbound,turn=0}=actor
       active[i]=!moving&&!e.waiting&&!e.offDuty
       let gait
       if(moving){
         gait=paths[index][i].gait(distance,outbound,worker.facing,turn)
         worker.root.position.set(...gait.position)
         worker.root.rotation.y=gait.yaw
       }else{
         worker.root.position.copy(worker.home)
         worker.root.rotation.y=worker.facing
       }
       worker.shadow.position.copy(worker.root.position)
       worker.shadow.position.y+=.012
       worker.update(t,{moving,...outfit(e),waiting:e.waiting||e.offDuty,...gait})
       const {x,y,z}=worker.root.position
       if(y<-.85)continue
       const [left,bottom,depth]=project(x,y,z,width,height)
       const [right,top]=project(x,y+worker.height,z,width,height)
       points.push({slot:i,moving,x:(left+right)/2,y:bottom,s:bottom-top,e,depth})
     }
     effects.update(t,occupants,(slot,e,x,y,z)=>{
       const [left,bottom,depth]=project(x,y,z,width,height)
       const [right,top]=project(x,y+.61,z,width,height)
       points.push({bird:true,slot,e,x:(left+right)/2,y:bottom,s:bottom-top,depth})
     })
     room.update(t,active,snapMotion)
     room.setOverview?.(!!output)
     snapMotion=false
     kit.reflectWater?.(renderer,camera,t,!!output)
     renderScene(scene,output,index,t)
     points.sort((a,b)=>b.depth-a.depth)
     Object.assign(cache,{key,time:t,points,cast,revision})
     lastScene=output?null:scene
     return points
   }
   return {canvas,draw,exposure,traffic,effects,resetMotion}
 }

 async function buildOverview(){
   // Keep construction of the four halls in separate tasks. A door opened
   // while the tower loads can reuse the same in-flight scene.
   const interiors=[]
   for(let n=0;n<rooms.length;n++){
     interiors.push(await load(n))
     await new Promise(resolve=>requestAnimationFrame(resolve))
   }
   const [floor,stone,metal,wood,sky,costume]=await Promise.all([
     texture('forge-floor.jpg'),texture('forge-stone.jpg'),texture('forge-metal.jpg'),
     texture('room-wood.jpg'),texture(night,false),wardrobe
   ])
   const shell=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,120)
   shell.environment=environment;shell.environmentIntensity=.45
   const vista=sky.clone()
   shell.background=vista
   const kit=forgeKit(T,shell,{floor,stone,metal,wood,vista})
   const tick=buildTowerShell(kit)
   buildFoundation(kit)
   batchForge(T,shell)
   canvas.addEventListener('webglcontextrestored',()=>{
     for(const light of shell.children)if(light.castShadow&&light.shadow)light.shadow.needsUpdate=true
   })

   // Pool rigs by lane position. A crossing occupies the bridge only,
   // so a walker is never rendered simultaneously in either cutaway.
   const walkers=[]
   function walkBridge(crossings,t,layout,points){
     for(const worker of walkers)worker.root.visible=worker.shade.visible=false
     for(const [i,{x,direction,lower,e,turn=0}] of crossings.entries()){
       if(!walkers[i]){
         const worker=createRoomWorker(T,0,{...costume,pose(){}})
         worker.root.traverse(o=>{if(o.isMesh)o.castShadow=false})
         worker.root.scale.setScalar(.81)
         worker.shade=new T.Mesh(patch,shade)
         worker.shade.rotation.x=-PI/2
         worker.shade.scale.set(1.15,.61,1)
         shell.add(worker.root,worker.shade)
         walkers.push(worker)
       }
       const worker=walkers[i],forward=direction*cos(turn)
       const z=-.87+.35*forward,y=lower?lowerFloor+.002:.397
       worker.root.visible=worker.shade.visible=true
       worker.root.position.set(x,y,z)
       worker.shade.position.set(x,y+.016,z)
       worker.root.rotation.y=direction*PI/2+turn
       worker.update(t,{moving:true,strideWeight:Math.abs(forward),
         stridePhase:x*Math.sign(forward)*2*PI/(walkingCycle*worker.root.scale.z),...outfit(e)})
       const [u,v]=layout.project(x,y,z)
       const [,head]=layout.project(x,y+worker.height*worker.root.scale.y,z)
       points.push({inside:-1,moving:true,e,x:u,y:v,s:v-head})
     }
   }

   // Light stays linear until the final ACES pass. Each opening gets its
   // own color buffer, sharing one multisample, depth and bloom scratch set.
   const plane=new T.PlaneGeometry(1,1)
   const openings=interiors.map(({exposure},n)=>{
     const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType})
     const material=new T.MeshBasicMaterial({map:target.texture,transparent:n<2,depthWrite:n>=2})
     material.color.setScalar(exposure)
     const portal=new T.Mesh(plane,material)
     portal.scale.set(...towerSizes[n],1)
     portal.position.set(...towerOpenings[n],0)
     shell.add(portal)
     return {target,portal}
   })
   let phase=0,previous='',last=-1,points=[]
   function draw(options){
     if(context.isContextLost())return null
     const {width,height,angles,t,occupants,crossings=[],travel,zoom,panX,panY}=options
     const layout=towerProjection(options)
     const {roomSize,roomPoint}=layout
     const key=[revision,width,height,...angles,zoom,panX,panY,travel?.room,travel?.fraction,
       ...interiors.map(room=>room.effects.revision),...crossings.map(p=>[appearance(p.e),p.x,p.direction,p.lower]),
       ...occupants.flatMap((list,n)=>list.map(p=>[n,p.slot,appearance(p.e),!!p.e.waiting,!!p.e.offDuty,p.moving,p.outbound]))].join(':')
     const walking=occupants.some(list=>list.some(actor=>actor.moving))
     if(lastScene===shell&&previous===key&&t>=last&&(t===last||!walking&&t-last<1/64)){
       for(const p of points)if(p.inside>=0)p.e=occupants[p.inside].find(a=>a.slot===p.slot).e
       return {points,layout}
     }
     resize(width,height)
     layout.aim(lens)
     const density=max(1.25,min(2,globalThis.devicePixelRatio||1))
     // Reuse the same MSAA scratch framebuffer for the different bays.
     // The perspective lens and picking use each bay's actual aspect ratio.
     const pixels=min(1536,max(384,Math.ceil(roomSize(1)[0]*density/128)*128))
     const bufferWidth=travel?min(1536,max(768,Math.round(width*density))):pixels
     points=[]
     for(const [n,{target,portal}] of openings.entries()){
       const [roomWidth,roomHeight]=roomSize(n)
       const [x,y]=roomPoint(n,.5,.5)
       portal.visible=x+roomWidth*.53>=0&&x-roomWidth*.53<=width&&y+roomHeight*.56>=0&&y-roomHeight*.56<=height
       if(!portal.visible)continue
       const approaching=travel?.room===n
       if(travel&&!approaching&&target.width>1)continue
       // Quantization avoids reallocating GPU storage on every wheel tick.
       target.setSize(bufferWidth,Math.round(bufferWidth*9/16))
       const crew=interiors[n].draw({
         width:roomWidth,height:roomHeight,angles,zoom:1,panX:0,panY:0,t,occupants:occupants[n]
       },target,approaching||(walking?n===phase:n%2===phase%2))
       if(!crew)return null
       for(const p of crew){
         const u=p.x/roomWidth,v=p.y/roomHeight
         if(u<0||u>1||v<0||v-p.s/roomHeight>1)continue
         const [x,y]=roomPoint(n,u,v)
         points.push({...p,x,y,s:p.s*cos(layout.tilt),inside:n})
       }
     }
     walkBridge(crossings,t,layout,points)
     // Walkers refresh on every animation frame. Spread the remaining
     // stationary interiors over four frames while a route is active.
     phase=(phase+1)%openings.length
     frameSky(vista,westSky,width/height,(angles[0]+.24)*.95,(angles[1]-.49)*1.16,1,0,0)
     tick(t)
     renderer.toneMappingExposure=1
     renderer.setRenderTarget(null)
     renderer.render(shell,lens)
     lastScene=shell;previous=key;last=t
     return {points,layout}
   }
   return {canvas,draw,interiors,traffic}
 }
 return {load}
}

// Crop in top-left image coordinates. Keep the moon round when a
// side panel changes the aspect ratio, then apply parallax and the same zoom
// and pan as the foreground.
function frameSky(vista,crop,aspect,turn,rise,zoom,panX,panY){
 // The last two values pin the composition to a point in the crop.
 let [u,v,w,h,anchorX=.5,anchorY=.5]=crop??[.10,.357,.86,.612]
 {
   const ratio=aspect*vista.image.height/vista.image.width
   const fitW=min(w,h*ratio),fitH=min(h,w/ratio)
   u+=(w-fitW)*anchorX;v+=(h-fitH)*anchorY
   w=fitW;h=fitH
 }
 const limit=crop===westSky ? .66 : 1
 const skyX=min(limit-w,max(0,u+turn*.26))
 const skyY=min(1-h,max(0,1-v-h-rise*.28))
 vista.repeat.set(w/zoom,h/zoom)
 vista.offset.set(skyX+w*((zoom-1)*.5-panX)/zoom,skyY+h*((zoom-1)*.5+panY)/zoom)
}

// Short-range ambient occlusion at feet and stone joints, plus a soft halo
// from bright lights. Reconstruct view coordinates from the actual zoomed lens.
function lightingPass(renderer,camera){
 const gl=renderer.getContext()
 if(!gl.getExtension('EXT_color_buffer_float'))return (scene,output=null)=>{
   renderer.setRenderTarget(output)
   renderer.render(scene,camera)
 }
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const bright=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 quad.frustumCulled=false
 const pixel=new T.Vector2(),halo={value:1}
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
 // Localized single scattering around the window, quay, hearth and vessel.
 // Each ray ends at the nearest opaque surface, even during pan and zoom.
 const volumes=[
   [[3.7,3.1,-2.65],[.41,.61,1.03]],
   [[-2.6,1.2,-2.71],[.78,.42,.18]],
   [[-4.34,2.1,-2.9],[1.2,.42,.1]],
   [[.1,2.3,-2.39],[.2,.83,.48]]
 ]
 const emitter={value:new T.Vector3()},tint={value:new T.Vector3()},seconds={value:0}
 const grade=new T.ShaderMaterial({uniforms:{...common,halo,emitter,tint,seconds,depth:{value:main.depthTexture},glowMap:{value:bright.texture},
     inverseLens:{value:camera.projectionMatrixInverse},lens:{value:camera.projectionMatrix}},
   vertexShader,depthTest:false,depthWrite:false,
   fragmentShader:`varying vec2 v;
    uniform vec2 pixel;
    uniform float halo,seconds;
    uniform vec3 emitter,tint;
    uniform sampler2D source,depth,glowMap;
    uniform mat4 inverseLens,lens;
    vec3 positionAt(vec2 q){
      vec4 pos=inverseLens*vec4(vec3(q,texture2D(depth,q).r)*2.-1.,1.);
      return pos.xyz/pos.w;
    }
    vec3 shorter(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
    float haze(vec3 pos){
      float len=length(pos);
      vec3 ray=pos/len;
      float mid=dot(ray,emitter);
      float lo=max(0.,mid-4.),hi=min(len,mid+4.);
      if(hi<=lo||length(ray*mid-emitter)>4.)return 0.;
      float stepSize=(hi-lo)/7.;
      vec3 p=ray*(lo+.5*stepSize)-emitter;
      float density=0.;
      for(int i=0;i<7;i++){
        float falloff=max(0.,1.-dot(p,p)*.0625);
        float eddy=sin(p.y*3.4-seconds*.41+sin(p.x*2.1+seconds*.22))*sin(p.z*2.6+p.x*1.44);
        density+=falloff*falloff*(.79+.21*eddy);
        p+=ray*stepSize;
      }
      return 1.-exp(-density*stepSize*.016);
    }
    float occlusion(vec3 pos){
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
        light+=texture2D(glowMap,v+dir*pixel*halo*(6.+r*r*56.)).rgb*.0475;
      }
      vec4 surface=texture2D(source,v);
      vec3 pos=positionAt(v);
      vec3 color=surface.rgb*mix(occlusion(pos),1.,smoothstep(1.1,3.,max(surface.r,surface.b)));
      color=mix(color,tint,haze(pos));
      // Both roof terraces share the sky. Preserve coverage even along
      // thin silhouettes like the mooring lines and meridian trusses.
      gl_FragColor=vec4(color+light*.39,surface.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
 return (scene,output=null,index,t)=>{
   const [center,color]=volumes[index]
   emitter.value.fromArray(center).applyMatrix4(camera.matrixWorldInverse)
   tint.value.fromArray(color)
   seconds.value=t
   const w=output?.width??gl.drawingBufferWidth,h=output?.height??gl.drawingBufferHeight
   halo.value=output?min(1,h/800):1
   main.setSize(w,h);bright.setSize(Math.ceil(w/8),Math.ceil(h/8))
   pixel.set(1/w,1/h)
   renderer.setRenderTarget(main);renderer.render(scene,camera)
   quad.material=glow;renderer.setRenderTarget(bright);renderer.render(quad,ortho)
   quad.material=grade;renderer.setRenderTarget(output);renderer.render(quad,ortho)
 }
}
