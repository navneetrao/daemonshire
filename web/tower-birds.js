import {batchForge} from './forge-kit.js'

// Geometry and finishes are shared across a flock. The transforms, blink and
// wing shape weights belong to each bird so replay can seek to any instant.
const models=new WeakMap()

function buildBird(T,phoenix){
 const {PI,sin,cos}=Math
 const v=(...xyz)=>new T.Vector3(...xyz)
 const colors={
  mantle:phoenix?[0xa11e0b,0xf37613]:[0x4c352a,0x906044],
  covert:phoenix?[0xbe3109,0xffc32b]:[0x65412b,0xb29068],
  flight:phoenix?[0xfbc63e,0xf13809]:[0x815e42,0x3c281e],
  breast:phoenix?[0xe55710,0xffdf61]:[0xab815b,0xf4d5a1],
  face:phoenix?[0xffa924,0xffed80]:[0xdcb889,0xffeed0],
  shade:phoenix?[0x621209,0xab2807]:[0x35241f,0x573930],
  mask:phoenix?[0x461108,0x90210d]:[0x271c1d,0x432b23],
  eye:[0xffa408,0xffe54a],pupil:[0x0d090b,0x160f12],glint:[0xfffbee,0xfffbee],
  horn:[0x654129,0xd89c46],brass:[0x92601c,0xffce59],leather:[0x45251c,0x98542e],
  vellum:[0xc69958,0xffedbf],wax:[0xa0231d,0xe33a22],tip:[0xff5b0c,0xffe762]
 }
 // Columns are finishes, rows run from the calamus to the tip. This keeps
 // bars and pale tips on the feather even when it folds beside the body.
 const names=Object.keys(colors),w=names.length,h=16
 const pigment=new Uint8Array(w*h*4),lit=pigment.slice(),metal=pigment.slice()
 for(const [x,key] of names.entries()){
  const [a,b]=colors[key]
  for(let j=0;j<h;j++){
   const k=(w*j+x)*4,u=j/(h-1)
   const barred=!phoenix&&(key==='flight'||key==='covert')
   const shade=barred&&(j===7||j===11)?.59:barred&&j>=14?1.49:1
   const fire=key==='glint'?1.7:key==='eye'?1.02:phoenix&&key==='tip'?1.14:
    phoenix&&['breast','flight','face','covert','mantle'].includes(key)?.39:0
   for(let n=0;n<3;n++){
    const shift=16-8*n
    const channel=shade*(((a>>shift)&255)*(1-u)+((b>>shift)&255)*u)
    pigment[k+n]=Math.min(255,channel)
    lit[k+n]=Math.min(255,fire*channel)
   }
   pigment[k+3]=lit[k+3]=255
   metal.set([0,key==='brass'?81:key==='pupil'?47:210,key==='brass'?173:4,255],k)
  }
 }
 function atlas(data,srgb){
  const tex=new T.DataTexture(data,w,h)
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
 }
 const finish=atlas(metal,false)
 const mat=new T.MeshStandardMaterial({map:atlas(pigment,true),emissiveMap:atlas(lit,true),
  emissive:0xffffff,emissiveIntensity:phoenix?1.65:1.16,roughnessMap:finish,metalnessMap:finish,metalness:1})
 function joint(name){
  const p=new T.Group();p.name=name;return p
 }
 function add(p,key,g,x=0,y=0,z=0){
  const uv=g.attributes.uv
  const u=(names.indexOf(key)+.5)/w
  for(let i=0;i<uv.count;i++)uv.setXY(i,u,(.5+(h-1)*uv.getY(i))/h)
  const o=new T.Mesh(g,mat)
  o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o)
  return o
 }
 function oval(p,key,x,y,z,rx,ry,rz,n=8,rows=5){
  const m=add(p,key,new T.SphereGeometry(1,n,rows),x,y,z)
  m.scale.set(rx,ry,rz);return m
 }
 const up=v(0,1,0)
 function rod(p,key,a,b,r,tip=r,n=6){
  const start=v(...a),end=v(...b),axis=end.clone().sub(start)
  const m=add(p,key,new T.CylinderGeometry(tip,r,axis.length(),n),...start.lerp(end,.5).toArray())
  m.quaternion.setFromUnitVectors(up,axis.normalize())
  return m
 }
 // Loft a ridged, tapered vane on a curved spine. Its normal is radial on
 // the folded wing, dorsal in flight, and forward on the cheek and breast.
 function feather(p,key,a,b,width,depth,normal=[0,0,1],bow=0,n=5){
  const start=v(...a),end=v(...b),axis=end.clone().sub(start).normalize()
  const top=v(...normal).projectOnPlane(axis).normalize(),across=top.clone().cross(axis)
  const coords=[],uv=[],indices=[]
  for(const [j,[t,r]] of [[0,.31],[.38,1],[.78,.77],[1,.022]].entries()){
   const mid=start.clone().lerp(end,t).addScaledVector(top,sin(PI*t)*bow)
   for(let k=0;k<n;k++){
    const a=2*PI*k/n,q=mid.clone().addScaledVector(across,cos(a)*r*width).addScaledVector(top,sin(a)*r*depth)
    coords.push(q.x,q.y,q.z);uv.push(k/n,t)
    if(j){
     const i=j*n+k,next=j*n+(k+1)%n
     indices.push(i-n,next-n,i,next-n,next,i)
    }
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return add(p,key,g)
 }
 // Batch each rigid piece at identity, before adding the animated hierarchy.
 function attach(parent,p,x=0,y=0,z=0){
  batchForge(T,p)
  parent.add(p);p.position.set(x,y,z)
  return p
 }
 const root=joint('bird'),chest=joint('chest'),feet=joint('feet'),head=joint('head'),eyes=joint('eyes')
 // Thorax pivot is 22 cm above the perch.
 oval(chest,'mantle',0,.006,-.018,.144,.187,.129,12,8)
 oval(chest,'breast',0,.003,.041,.121,.157,.102,10,7)
 const belly=(x,y)=>.041+.102*Math.sqrt(Math.max(0,1-(x/.121)**2-((y-.003)/.157)**2))
 for(let row=0;row<3;row++)for(let j=-2;j<=2;j++){
  const x=.038*j+.008*(row%2),y=.073-row*.051
  const a=[x,y,belly(x,y)],b=[x*1.08,y-.045,belly(x*1.08,y-.045)]
  feather(chest,(j+row)%2?'covert':'mantle',a,b,.011,.004,[0,0,1],.004,4)
 }
 for(const s of [-1,1]){
  oval(chest,'covert',s*.059,-.114,.005,.048,.066,.057,7,4)
  const x=s*.056
  rod(feet,'horn',[x,.071,0],[x,.018,.021],.016,.013)
  for(let j=-1;j<=1;j++){
   const pad=[x+j*.028,.014,.089-.017*Math.abs(j)]
   rod(feet,'horn',[x+j*.009,.021,.013],pad,.012,.008,5)
   rod(feet,'pupil',pad,[pad[0],.001,pad[2]+.012],.008,.001,5)
  }
  rod(feet,'horn',[x,.021,.015],[x,.007,-.033],.011,.004,5)
 }
 if(!phoenix){
  // A cross-body leather sling, folded flap, rolled letter and sealing wax.
  const strap=[[-.105,.105,.04],[-.063,.074,.117],[.003,.017,.146],[.098,-.054,.095]]
  for(let i=1;i<strap.length;i++)rod(chest,'leather',strap[i-1],strap[i],.011,.011,5)
  const bag=add(chest,'leather',new T.BoxGeometry(.107,.072,.033),.084,-.062,.109)
  bag.rotation.z=.201
  add(chest,'horn',new T.BoxGeometry(.109,.033,.012),.082,-.051,.129).rotation.z=.201
  rod(chest,'vellum',[.002,-.043,.144],[.156,-.012,.113],.021,.021,9)
  rod(chest,'brass',[.061,-.031,.132],[.086,-.026,.127],.024,.024,9)
  oval(chest,'wax',.068,-.04,.154,.019,.018,.009,7,4)
  oval(chest,'brass',.068,-.04,.162,.007,.006,.003,6,3)
 }
 attach(root,chest,0,.22,0)
 attach(root,feet)
 // Two nested facial discs frame the orbit. The bill bends at the cere.
 oval(head,'mantle',0,.005,-.008,.167,.125,.134,12,8)
 for(const s of [-1,1]){
  const x=s*.065
  oval(head,'shade',x,0,.064,.098,.107,.068,10,6)
  oval(head,phoenix?'covert':'face',x,-.005,.079,.088,phoenix?.074:.096,.069,10,7)
  oval(head,'mask',x,.007,.125,.058,phoenix?.046:.063,.035,10,6)
  oval(eyes,'pupil',x,0,.152,.046,.046,.015,9,5)
  oval(eyes,'eye',x,0,.162,.036,.037,.014,10,5)
  oval(eyes,'pupil',x,0,.172,.018,.026,.008,8,5)
  oval(eyes,'glint',x-.007,.012,.18,.0075,.008,.004,6,4)
  feather(head,'covert',[s*.008,.033,.149],[s*.153,.09,.082],.027,.014,[0,0,1],.016)
  feather(head,'face',[s*.015,.043,.161],[s*.122,.071,.127],.012,.009,[0,0,1],.004)
  if(!phoenix){
   feather(head,'shade',[s*.067,.061,.018],[s*.178,.168,-.069],.047,.033,[0,0,1],.014,6)
   feather(head,'covert',[s*.094,.073,.078],[s*.164,.155,-.019],.026,.019,[0,0,1],.005)
   feather(head,'mantle',[s*.117,.039,.016],[s*.182,.099,-.08],.024,.019)
  }else{
   feather(head,'flight',[s*.047,.042,.03],[s*.137,.191,-.239],.043,.036)
   feather(head,'tip',[s*.021,.056,.035],[s*.055,.229,-.173],.031,.022)
   feather(head,'covert',[s*.13,.021,.066],[s*.185,.075,-.238],.028,.021,[s,0,0])
  }
  for(let j=0;j<3;j++){
   const x=s*(.128+j*.011),y=-.014-.027*j
   feather(head,j===1?'breast':'covert',[x*.84,y+.017,.116],[x,y-.035,.076],.014,.008)
  }
 }
 if(phoenix)feather(head,'tip',[0,.065,.034],[0,.246,-.04],.025,.024)
 const bill=phoenix?.244:.185
 rod(head,'brass',[0,-.016,.133],[0,-.035,bill],.023,.021,8)
 rod(head,'horn',[0,-.035,bill],[0,-.074,bill-.005],.021,.002,8)
 attach(chest,head,0,.174,.045)
 attach(head,eyes,0,.007,0)
 if(phoenix)head.scale.set(.85,.91,1.092)
 // The same pinions get three 3D poses. Their roots remain at the humerus
 // while their outer ends spread, overlap and flex behind each wing stroke.
 function wing(side,bend){
  const folded=bend===null,p=joint(side===1?'port':'starboard')
  const normal=folded?[side,0,0]:[0,1,0]
  function point(u,q,h){
   if(folded)return [side*(.019+.031*sin(PI*u)+h-.009*q),.023-.219*u-.028*q,.072-.133*u-.145*q]
   const wrist=Math.max(0,(u-.38)/.62)
   return [side*(.613*u-.027*wrist*wrist),.047*sin(PI*u)+h-.029*q+bend*.131*wrist*wrist,
    .073+.071*sin(PI*u)-.124*u-(.296-.132*u)*q]
  }
  function pinion(key,a,b,c,d,h,r){
   feather(p,key,point(a,b,h),point(c,d,h),r*(folded?.614:1),.011,normal,.009)
  }
  for(let j=0;j<8;j++){
   const t=j/7
   pinion('flight',.32-.063*t,.14+.43*t,1.025-.435*t**1.6,.01+1.079*t,j*.001,.043)
  }
  for(let j=0;j<6;j++){
   const t=j/5
   pinion(j%2?'mantle':'flight',.019+.194*t,.032+.26*t,.077+.445*t,1-.036*t,.008,.045)
  }
  for(let j=0;j<8;j++){
   const t=j/7
   pinion(j%3?'covert':'breast',.036+.332*t,.061,.083+.66*t,.687-.434*t,.022,.049)
  }
  for(let j=0;j<6;j++){
   const t=j/5
   pinion(j%2?'mantle':'covert',.006+.296*t,-.006,.075+.473*t,.39-.354*t,.036,.045)
  }
  batchForge(T,p)
  return p
 }
 for(const s of [-1,1]){
  const rest=wing(s,null),birdWing=rest.children[0],g=birdWing.geometry
  const flex=[wing(s,-1),wing(s,1)]
  for(const key of ['position','normal'])
   g.morphAttributes[key]=flex.map(p=>p.children[0].geometry.attributes[key])
  birdWing.updateMorphTargets()
  chest.add(rest);rest.position.set(s*.111,.061,-.014)
 }
 const tail=joint('tail')
 for(let i=-3;i<=3;i++){
  const length=phoenix?.37:.205-.009*Math.abs(i)
  feather(tail,i%2?'flight':'covert',[i*.014,.012,0],[i*.033,-.089+.007*Math.abs(i),-length],
   .034,.009,[0,1,0],.011)
 }
 attach(chest,tail,0,-.088,-.073)
 if(phoenix)for(const i of [-1,0,1]){
  const streamer=joint('plume'+i),z=i?-.637:-.827
  feather(streamer,'flight',[0,0,0],[i*.156,.021,z],.047,.014,[0,1,0],-.077,6)
  feather(streamer,'tip',[0,.008,-.076],[i*.157,.053,z-.043],.019,.012,[0,1,0],-.062,5)
  attach(tail,streamer,i*.044,-.018,-.083)
 }
 root.userData.dynamic=true
 return root
}

export function createTowerBird(T,phoenix=false){
 if(!models.has(T))models.set(T,new Map())
 const cache=models.get(T)
 if(!cache.has(phoenix))cache.set(phoenix,buildBird(T,phoenix))
 const root=cache.get(phoenix).clone(true)
 const part=name=>root.getObjectByName(name)
 const chest=part('chest'),feet=part('feet'),head=part('head'),eyes=part('eyes'),tail=part('tail')
 const wings=[part('starboard'),part('port')]
 const streamers=phoenix?[-1,0,1].map(i=>part('plume'+i)):[]
 const {sin,cos,abs,max,min}=Math
 function pose(t,flight=0,{effort=1,brake=0}={}){
  const u=max(0,min(1,flight)),f=u*u*(3-2*u),rest=1-f
  const phase=t*(phoenix?12.8:17.3),cycle=((phase/(2*Math.PI))%1+1)%1
  // A quick, broad downstroke and a slower recovery replace the propeller beat.
  const beat=phoenix?sin(phase):cycle<.42?cos(Math.PI*cycle/.42):-cos(Math.PI*(cycle-.42)/.58)
  const power=phoenix?1:max(0,min(1,effort)),landing=phoenix?0:max(0,min(1,brake))
  const pitch=f*(1.004-(phoenix?.048:.024)*power*beat-.22*landing)+rest*.017*sin(t*2.27)
  chest.position.y=.22+.115*f-(phoenix?.017:.006)*f*power*beat+.0028*rest*sin(2.27*t)
  chest.rotation.x=pitch
  const tuck=f*(1-.88*landing)
  feet.position.set(0,.108*sin(1.42*tuck)+.113*tuck*tuck,-.218*sin(tuck*(1.004-(phoenix?.048:.024)*power*beat)))
  feet.rotation.x=1.42*tuck
  head.rotation.set(-pitch+.065*f+rest*(-.105+.045*sin(2.18*t)),
   (phoenix?.113+.344*rest:.04+.417*rest)*Math.tanh(2.56*sin(.971*t)+.67*sin(2.31*t)),rest*.096*sin(1.22*t))
  const blink=abs(((t%4.37+4.37)%4.37)-1.93)
  eyes.scale.y=(.044+.956*min(1,(blink/.085)**2))*(phoenix?.787:1)
  const flex=.5+.5*power*cos(phase-(phoenix?.24:.5))
  for(let i=0;i<2;i++){
   const p=wings[i],s=i===0?-1:1
   p.rotation.set(-pitch+f*(.145*power*cos(phase)+.24*landing),
    s*f*(.037-.073*power*beat+.12*landing),s*f*(.118+(.07+.739*power)*beat),'XYZ')
   const weights=p.children[0].morphTargetInfluences
   weights[0]=f*flex;weights[1]=f*(1-flex)
  }
  tail.rotation.set(-pitch+.113*f*power*cos(phase-.68)+.24*f*landing+.021*rest*sin(2.43*t),.039*sin(1.89*t),0)
  tail.scale.x=1+.36*f*landing
  for(let i=0;i<streamers.length;i++){
   const angle=3.47*t-1.47*i
   streamers[i].rotation.set(.056+.094*sin(angle),.119*sin(angle*.77),.17*cos(angle))
  }
 }
 pose(0,0)
 return {root,pose}
}
