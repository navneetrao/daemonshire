import {buildHall} from './forge-hall.js'
import {buildHearth} from './forge-hearth.js'
import {buildStations} from './forge-stations.js'

function lightHall(T,scene){
 scene.add(new T.HemisphereLight(0xfff3e8,0x9c7066,.46))
 const moonlight=new T.DirectionalLight(0xb5cfff,2.61)
 moonlight.position.set(5.3,6.4,-9)
 moonlight.castShadow=true
 const shadow=moonlight.shadow
 shadow.mapSize.set(2048,2048)
 Object.assign(shadow.camera,{left:-10,right:10,bottom:-8,top:8,near:.2,far:33})
 shadow.normalBias=.016;shadow.bias=-.00022;shadow.radius=2
 scene.add(moonlight,moonlight.target)
 const bounce=new T.PointLight(0x90baff,14,11)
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
 scene.fog=new T.FogExp2(0x605566,.007)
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
 // Extend the last wedge into a landing under the turn to the west aisle.
 kit.box(scene,kit.mat.stone,-7.59,-.201,3.85,.73,.16,1.1,.008)
 // Leave toe room before each riser. The tread bevel adds 12 mm on top.
 const spiral=[]
 for(let step=37;step>=0;step--){
   const a=Math.PI*.91-step*.22-(step ? .17 : .107),r=step?1.53:1.74
   spiral.push([-5.72+r*Math.cos(a),-.118-step*.164,4.67-r*Math.sin(a)])
 }
 spiral.push([-7.49,-.118,3.675],[-7.6,0,3.16],[-7.63,0,2.73],[-7.56,0,2.26])
 const aisle=[...spiral,[-7.38,0,2.024],[-7.06,0,1.93],[-6.37,0,1.881],[-5.54,0,1.849]]
 const crossing=[...aisle,[-4.67,0,1.672],[-3.84,0,1.369],[-2.73,0,.581],[-2.04,0,.088]]
 const routes=[
   [...crossing,[-1.26,0,-.097],[-.46,0,-.104],seats[0]],
   [...spiral,[-7.55,0,1.61],[-7.54,0,.64],[-7.51,0,-.44],
    [-7.47,.13,-.795],[-7.39,.26,-1.135],[-7.23,.39,-1.475],
    [-7.02,.52,-1.837],[-6.63,.52,-2.303],seats[1]],
   [...aisle,[-4.66,0,1.89],[-3.43,0,2.165],[-1.96,0,2.445],
    [-.42,0,2.61],[1.64,0,2.54],[2.618,0,2.39],[3.28,0,2.38]],
   [...crossing,[-1.452,0,-.098],[-.825,0,-.356],[-.217,0,-.997],
    [.691,0,-1.649],[2.234,0,-2.087],[3.042,0,-2.625],seats[3]],
   [...aisle,[-5.245,0,1.571],[-5.174,0,1.117],[-5.26,0,.653],seats[4]]
 ]
 // A pair of low iron-bound posts keep the birds out of the hammer and
 // bellows strokes. The other three land on the trough cap, bench and gold.
 function stand(x,y,z,yaw){
   const {box,cylinder,mat}=kit
   cylinder(scene,mat.iron,x,y+.056,z,.181,.216,.112,8)
   cylinder(scene,mat.wood,x,y+.507,z,.064,.104,.844,8)
   for(const h of [.198,.835])cylinder(scene,mat.brass,x,y+h,z,.104,.114,.047,8)
   box(scene,mat.wood,x,y+.956,z,.45,.096,.324,.016).rotation.y=yaw
   shadow(x,y,z,.66,.62)
   return [x,y+1.004,z,yaw]
 }
 const trough=kit.quenchBay.localToWorld(new T.Vector3(5.4,1.625,.327))
 const perches=[
   stand(.895,0,1.008,-.75),stand(-7.3,.52,-3.47,.796),
   [...trough.toArray(),-.756],[1.959,.9,-4.021,.692],[-6.478,1.3,.944,.827]
 ]
 for(const [x,z,w,d] of [[-.36,.89,2.2,1.65],[3.2,-4.1,4.66,2.5],[-6.41,.35,2.1,3.54],[-4.88,-.59,7.2,.85]])
   shadow(x,0,z,w,d)
 shadow(5.4,0,2.55,2.88,6.06,kit.quenchBay)
 shadow(-3.9,.52,-3.6,5.4,2.46)
 return {
   seats,routes,perches,
   parentFor:i=>i===2?kit.quenchBay:scene,
   update(t,active){
     furnace(t,active[1]);stations(t,active);dust(t)
     impact.intensity=active[0]?1.2+4*Math.max(0,1-Math.abs(t%1-.6)*7):0
   }
 }
}
