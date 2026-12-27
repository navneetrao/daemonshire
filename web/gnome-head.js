import {createGnomeFace} from './gnome-faces.js'

// The artisans share a skeleton. All facial detail lives in head space,
// so the goggles, nose and whiskers follow the worker's gaze in profile.
export function sculptGnome({T,head,joint,add,oval,bar,box,ring,hood,piping,faces,
  lens,brass,steel,leather,dark,edging}){
 const {PI,cos,sin}=Math,tau=2*PI
 const vec=(...p)=>new T.Vector3(...p)
 const animateFace=createGnomeFace(T,head,faces)
 const crown=joint(head),plume=joint(head),glasses=joint(head),charm=joint(crown)
 function surface(bone,color,rows,sides,sample){
   const p=[],shade=[],indices=[]
   for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
     const angle=tau*i/sides
     const [x,y,z,l]=sample(j,angle,i)
     p.push(x,y,z);shade.push(l)
     if(!j)continue
     const k=j*sides+i,next=j*sides+(i+1)%sides
     indices.push(k-sides,next-sides,k,next-sides,next,k)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
   g.setIndex(indices);g.computeVertexNormals()
   add(bone,color,g)
 }
 // Transport a cross-section along the centreline without letting its
 // frame flip as the end of the felt cap doubles back.
 function sweep(bone,color,knots,{sides=9,steps=2,flat=1,axis=[0,0,1],groove=.07,embroidery=false}={}){
   const curve=new T.CatmullRomCurve3(knots.map(([x,y,z])=>vec(x,y,z)))
   const count=(knots.length-1)*steps
   const centers=curve.getPoints(count),tangent=vec(),a=vec(...axis),b=vec()
   let r,shade
   surface(bone,color,count+1,sides,(j,u,i)=>{
     if(i===0){
       tangent.subVectors(centers[Math.min(j+1,count)],centers[Math.max(0,j-1)]).normalize()
       a.addScaledVector(tangent,-a.dot(tangent))
       if(a.lengthSq()<.00001)a.set(1,0,0).addScaledVector(tangent,-tangent.x)
       a.normalize();b.crossVectors(tangent,a)
       const k=Math.min(knots.length-2,Math.floor(j/steps)),f=j/steps-k
       r=knots[k][3]*(1-f)+knots[k+1][3]*f
       shade=(knots[k][4]??1)*(1-f)+(knots[k+1][4]??1)*f
     }
     const ridge=groove*(sin(u*4+j*.16)+.46*sin(u*7-j*.187))
     const c=r*flat*cos(u)*(1+ridge),s=r*sin(u)*(1+ridge),o=centers[j]
     const x=o.x+a.x*c+b.x*s,y=o.y+a.y*c+b.y*s,z=o.z+a.z*c+b.z*s
     if(embroidery&&j<=17&&j>=6&&(j+i*3)%11===0){
       const d=j%2?.009:.006
       oval(bone,edging,[x,y,z],[d*.54,d*1.5,d*.52])
       oval(bone,brass,[x,y,z],[d*1.25,d*.45,d*.58])
     }
     return [x,y,z,shade*(1+ridge*3.4+.12*cos(u))]
   })
 }
 // Felt crown and folded tip. The band sits above a brim that curves up
 // over the eyes and falls away behind the ears.
 sweep(crown,hood,[[0,.167,-.017,.244,.46],[0,.238,-.027,.309],[0,.261,-.039,.302,.59],
   [.006,.313,-.054,.307,1.13],[.017,.36,-.07,.264,.64],[.042,.416,-.089,.247],
   [.086,.457,-.134,.215,.68],[.141,.5,-.188,.182,1.06],[.213,.523,-.239,.151,.62],
   [.295,.529,-.287,.139,1.08],[.368,.513,-.343,.105,.74],[.429,.487,-.392,.091],
   [.484,.435,-.413,.074,.77],[.512,.367,-.42,.058],[.494,.303,-.416,.046],
   [.445,.28,-.398,.03],[.41,.31,-.378,.02],[.427,.342,-.361,.003]],
   {axis:[1,0,0],sides:28,flat:1.04,groove:.048,embroidery:true})
 function band(m,rows){
   surface(head,m,rows.length,38,(j,a)=>{
     const [rx,rz,y,l]=rows[j],rise=.134*cos(a)+.03+.012*sin(3*a-.35)
     return [rx*sin(a),y+rise,rz*cos(a)-.019,l]
   })
 }
 // The tilted hatband and the separately posed crown meet at a recessed
 // strip of felt. It must cover the nape even on the short ranger's cap.
 surface(head,hood,6,44,(j,a)=>{
   const t=j/5,base=.135+.134*cos(a)+.012*sin(3*a-.35)
   const r=.318+.004*sin(t*PI*2+a*3)-.05*t*t
   return [r*sin(a),base+(.336-base)*t,.95*r*cos(a)-.023,.59+.34*t]
 })
 band(dark,[[.213,.195,.016,.36],[.319,.297,.044,.46],[.333,.31,.103,.42],[.264,.252,.175,.34]])
 band(hood,[[.229,.216,.043,.23],[.297,.298,.051,.5],[.392,.351,.016,.61],[.409,.365,.029,1],
   [.397,.359,.044,1.21],[.348,.323,.071,1.05],[.327,.313,.106,.83],[.304,.298,.143,.72]])
 band(piping,[[.407,.364,.023,.74],[.413,.37,.032,1.04],[.403,.365,.041,1.11]])
 band(leather,[[.329,.314,.083,.54],[.343,.33,.098,1.12],[.334,.326,.172,1],
   [.326,.309,.191,.6]])
 for(const h of [.101,.171])
   band(edging,[[.342,.33,h-.006,.87],[.345,.333,h,1.3],[.34,.328,h+.007,.81]])
 for(let j=0;j<32;j++){
   const a=j*tau/32,y=.166+.134*cos(a)+.012*sin(3*a-.35)
   oval(head,brass,[.342*sin(a),y,.328*cos(a)-.019],[.009,.01,.009])
 }
 box(head,brass,[0,.074,-.352],[.127,.079,.028])
 box(head,dark,[0,.074,-.369],[.09,.051,.015])
 bar(head,brass,[0,.073,-.378],[.062,.073,-.378],.008)
 const sphere=new T.SphereGeometry(1,20,14)
 function rounded(bone,color,at,size){add(bone,color,sphere,vec(...at),vec(...size))}
 for(const s of [-1,1]){
   if(s>0)ring(head,brass,[.282,-.066,.049],.024,.005,true)
   // Brass goggles sit on the hat, leaving both eyes and brows visible.
   const gx=s*.116,gy=.335,gz=.298
   bar(head,dark,[gx,gy,.217],[gx,gy,gz+.016],.109)
   for(const [z,r,w,m] of [[gz-.038,.108,.015,brass],[gz-.014,.11,.008,edging],
      [gz+.017,.105,.012,brass],[gz+.029,.096,.005,steel]])ring(head,m,[gx,gy,z],r,w,true)
   rounded(head,0x11242e,[gx,gy,gz+.021],[.098,.098,.037])
   rounded(head,lens,[gx,gy+.003,gz+.029],[.091,.09,.035])
   for(let i=0;i<10;i++){
     const a=i*tau/10
     oval(head,edging,[gx+.106*cos(a),gy+.106*sin(a),gz+.029],[.004,.004,.003])
   }
   bar(head,leather,[s*.207,.321,.269],[s*.295,.18,.108],.041)
   // Pierced pinion and teeth on the temple, readable from the side.
   const pivot=vec(s*.338,.195,.066),axle=vec(s,.1,.383).normalize()
   const across=vec(-.383,0,s).normalize(),vertical=vec().crossVectors(across,axle)
   const bearing=new T.Quaternion().setFromUnitVectors(vec(0,0,1),axle)
   add(head,brass,new T.TorusGeometry(.079,.016,5,20),pivot,null,bearing)
   oval(head,brass,pivot.toArray(),[.031,.032,.031])
   for(let i=0;i<10;i++){
     const a=tau*i/10,d=across.clone().multiplyScalar(cos(a)).addScaledVector(vertical,sin(a))
     const point=r=>pivot.clone().addScaledVector(d,r).toArray()
     bar(head,brass,point(.081),point(.111),.016)
     if(i%2===0)bar(head,brass,point(.013),point(.078),.009)
   }
 }
 bar(head,brass,[-.044,.35,.315],[.044,.35,.315],.022)
 // A barred pheasant feather tucked behind the ranger's temple gear.
 const quill=t=>[.318+t*.19+t*t*.085,.165+t*.659-.185*t*t,.048-.186*t]
 for(let j=0;j<16;j++)bar(plume,edging,quill(j/16),quill((j+1)/16),.0057-j*.00028)
 for(let j=0;j<36;j++){
   const t=.14+j*.022,line=quill(t),tip=quill(t+.085)
   for(const s of [-1,1]){
     const w=s*.057*sin((t-.1)*PI)**.68*(.92+.09*sin(j*9))
     const tint=(j+3*s)%11<3?0x5a3020:j%3===0?0xd28946:0xa45325
     bar(plume,tint,line,[tip[0]+w,tip[1]-.48*w,tip[2]-.1*w],.0067)
   }
 }
 // The elder wears a pair of wire reading spectacles low on the bridge
 // of the nose. Keep both sight lines clear of the low rim of the cap.
 for(const s of [-1,1]){
   ring(glasses,brass,[.119*s,-.021,.295],.057,.0046,true)
   bar(glasses,brass,[.176*s,-.021,.295],[.258*s,.034,.087],.0033)
   bar(glasses,brass,[.064*s,-.006,.295],[0,.017,.33],.004)
 }
 charm.position.set(.455,.275,-.398)
 ring(charm,brass,[0,-.008,0],.02,.004,true)
 ring(charm,brass,[0,-.087,0],.051,.004,true)
 bar(charm,brass,[0,-.025,0],[0,-.041,0],.005)
 for(let i=0;i<8;i++){
   const a=i*PI/4,r=i%2?.024:.047
   bar(charm,brass,[0,-.087,0],[r*cos(a),-.087+r*sin(a),0],i%2?.003:.005)
 }
 oval(charm,steel,[0,-.087,0],[.015,.015,.009])
 return (t,id,moving)=>{
   const kind=Math.abs(id)%3
   animateFace(t,id,moving,kind)
   plume.visible=kind===1
   glasses.visible=charm.visible=kind===2
   crown.rotation.y=kind===1?.77:kind===2?-.093:.14
   crown.scale.y=kind===1?.92:kind===2?1.1:1
   crown.position.y=.2*(1-crown.scale.y)
   charm.rotation.z=.07*sin(2.7*t+id)+(moving?.21*sin(6.1*t):0)
 }
}
