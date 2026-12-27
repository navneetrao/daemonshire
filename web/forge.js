import {buildHall} from './forge-hall.js'
import {buildHearth} from './forge-hearth.js'
import {buildStations} from './forge-stations.js'

function lightHall(T,scene){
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
function atmosphere({T,scene,random}){
 const {sin,cos}=Math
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
export function buildForge(kit){
 const {T,scene,shadow}=kit
 const seats=[[.15,0,.12],[-6.35,.52,-2.9],[4.05,0,2.65],[3.2,0,-3.2],[-5.5,0,.35]]
 scene.fog=new T.FogExp2(0x80756d,.008)
 // Water darkens the stone and collects in low spots beside the trough.
 kit.mat.floor.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec2 uvFloor=vRoughnessMapUv;
     vec2 delta=vec2(uvFloor.x,-uvFloor.y)*5.5-vec2(4.4,3.0);
     vec2 basin=mat2(.87,-.5,.5,.87)*delta;
     float pools=texture2D(roughnessMap,uvFloor*.67).g;
     float wet=(1.-smoothstep(.6,2.3,length(basin*vec2(1.,.52))))*
            smoothstep(.31,.45,pools+.065*sin(uvFloor.y*88.));
     roughnessFactor=mix(clamp(roughnessFactor,.26,.69),.145,wet);
     diffuseColor.rgb*=1.-.33*wet;
   `)
 }
 // Pivot the whole bay around the smith so the rim, spout, steam and
 // tool tips share a transform, even as the scene is batched.
 const quench=kit.group(scene,3.28,0,2.38)
 quench.rotation.y=-.52
 kit.quenchBay=kit.group(quench,-4.05,0,-2.65)
 const impact=lightHall(T,scene)
 buildHall(kit)
 const furnace=buildHearth(kit),stations=buildStations(kit),dust=atmosphere(kit)
 for(const [x,z,w,d] of [[-.36,.89,2.2,1.65],[3.2,-4.1,4.66,2.5],[-6.41,.35,2.1,3.54],[-4.88,-.59,7.2,.85]])
   shadow(x,0,z,w,d)
 shadow(5.4,0,2.55,2.88,6.06,kit.quenchBay)
 shadow(-3.9,.52,-3.6,5.4,2.46)
 return {
   seats,
   parentFor:i=>i===2?kit.quenchBay:scene,
   update(t,active){
     furnace(t,active[1]);stations(t,active);dust(t)
     impact.intensity=active[0]?1.2+4*Math.max(0,1-Math.abs(t%1-.6)*7):0
   }
 }
}
