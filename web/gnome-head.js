// The artisans share a skeleton. All facial detail lives in head space,
// so the goggles, nose and whiskers follow the worker's gaze in profile.
export function sculptGnome({T,head,joint,add,oval,bar,box,ring,loft,hood,piping,
  beard,strand,midtone,skin,blush,lens,brass,steel,iron,leather,dark,edging}){
 const {PI,cos,sin,abs}=Math,tau=2*PI
 const vec=(...p)=>new T.Vector3(...p)
 const eyes=joint(head),whiskers=joint(head)
 eyes.position.y=.036
 const pearl=0xfff4d9
 function surface(bone,color,rows,sides,sample){
   const p=[],shade=[],indices=[]
   const hair=color===beard||color===midtone||color===strand
   const flow=[]
   for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
     const angle=tau*i/sides
     const [x,y,z,l]=sample(j,angle,i)
     p.push(x,y,z);shade.push(l)
     // Stretch the shared grain along the curl. A circular projection
     // keeps it continuous across the join on the back of the lock.
     if(hair)flow.push(.42*sin(angle+.21)+.015*sin(j*.38),.073*j/(rows-1)+.05*cos(angle))
     if(!j)continue
     const k=j*sides+i,next=j*sides+(i+1)%sides
     indices.push(k-sides,next-sides,k,next-sides,next,k)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
   if(hair)g.setAttribute('flow',new T.Float32BufferAttribute(flow,2))
   g.setIndex(indices);g.computeVertexNormals()
   add(bone,color,g)
 }
 // Transport a cross-section along the centreline without letting its
 // frame flip as a curl doubles back. Fluting and highlights follow
 // the length of each lock, including the underside and the turned tip.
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
       oval(bone,brass,[x,y,z],[d,d*1.45,d])
     }
     return [x,y,z,shade*(1+ridge*3.4+.12*cos(u))]
   })
 }
 // Felt crown and folded tip. The band sits above a brim that curves up
 // over the eyes and falls away behind the ears.
 sweep(head,hood,[[0,.127,-.017,.326,.66],[0,.227,-.027,.322],[0,.261,-.039,.302,.59],
   [.006,.313,-.054,.307,1.13],[.017,.36,-.07,.264,.64],[.042,.416,-.089,.247],
   [.086,.457,-.134,.215,.68],[.141,.5,-.188,.182,1.06],[.213,.523,-.239,.151,.62],
   [.295,.529,-.287,.139,1.08],[.368,.513,-.343,.105,.74],[.429,.487,-.392,.091],
   [.484,.435,-.413,.074,.77],[.512,.367,-.42,.058],[.494,.303,-.416,.046],
   [.445,.28,-.398,.03],[.41,.31,-.378,.02],[.427,.342,-.361,.003]],
   {axis:[1,0,0],sides:28,flat:1.04,groove:.048,embroidery:true})
 function band(m,rows){
   surface(head,m,rows.length,38,(j,a)=>{
     const [rx,rz,y,l]=rows[j],rise=.095*cos(a)+.03+.012*sin(3*a-.35)
     return [rx*sin(a),y+rise,rz*cos(a)-.019,l]
   })
 }
 band(hood,[[.297,.298,.051,.5],[.392,.351,.016,.61],[.409,.365,.029,1],
   [.397,.359,.044,1.21],[.348,.323,.071,1.05],[.327,.313,.106,.83],[.304,.298,.143,.72]])
 band(piping,[[.407,.364,.023,.74],[.413,.37,.032,1.04],[.403,.365,.041,1.11]])
 band(leather,[[.329,.314,.083,.54],[.343,.33,.098,1.12],[.334,.326,.172,1],
   [.326,.309,.191,.6]])
 for(const h of [.101,.171])
   band(edging,[[.342,.33,h-.006,.87],[.345,.333,h,1.3],[.34,.328,h+.007,.81]])
 for(let j=0;j<32;j++){
   const a=j*tau/32,y=.166+.095*cos(a)+.012*sin(3*a-.35)
   oval(head,brass,[.342*sin(a),y,.328*cos(a)-.019],[.009,.01,.009])
 }
 box(head,brass,[0,.074,-.352],[.127,.079,.028])
 box(head,dark,[0,.074,-.369],[.09,.051,.015])
 bar(head,brass,[0,.073,-.378],[.062,.073,-.378],.008)
 // Wide brow, low cheekbones, and a softer taper at the jaw.
 loft(head,skin,[[-.183,.115,.123,.065,0,.51],[-.131,.213,.161,.079,0,.82],
   [-.063,.262,.202,.061],[-.012,.276,.221,.052],[.052,.264,.216,.053],
   [.102,.248,.208,.044,0,.88],[.157,.235,.19,.016,0,.6],[.184,.145,.14,.016]],26)
 oval(head,beard,[0,-.055,-.085],[.307,.229,.233])
 oval(head,0x482329,[0,-.112,.275],[.077,.042,.029])
 oval(head,0xc36f64,[0,-.132,.299],[.042,.011,.013])
 oval(head,pearl,[0,-.106,.302],[.042,.012,.008])
 const sphere=new T.SphereGeometry(1,20,14)
 function rounded(bone,color,at,size){add(bone,color,sphere,vec(...at),vec(...size))}
 for(const s of [-1,1]){
   // A turned helix and inset concha give the ears depth from both sides.
   const side=pts=>pts.map(([x,...more])=>[s*x,...more])
   sweep(head,skin,side([[.208,-.052,.049,.038],[.259,-.027,.058,.088],
     [.311,.009,.053,.076],[.362,.039,.03,.046],[.43,.081,-.019,.003]]),{flat:.61,sides:12,groove:0})
   sweep(head,0xb75642,side([[.248,-.048,.098,.007],[.274,-.021,.109,.045],
     [.322,.022,.095,.034],[.388,.057,.026,.002]]),{flat:.31,groove:0})
   sweep(head,skin,side([[.252,.017,.099,.013],[.309,.049,.089,.022],
     [.376,.067,.042,.013],[.43,.081,-.019,.002]]),{groove:0})
   ring(head,brass,[s*.287,-.081,.089],.033,.009,true)
   // Nape curls escape the hat and turn out over the rolled collar.
   for(let i=0;i<4;i++){
     const a=i*.436+.17,x=.253*sin(a),z=-.251*cos(a)-.035
     sweep(head,i%2?beard:midtone,side([[x,.044,z,.074,.58],[x*1.08,-.077,z-.012,.088],
       [x*1.13,-.184,z-.024,.077],[x*1.36,-.263+i*.012,z-.036,.06],
       [x*1.45,-.206+i*.013,z-.077,.029],[x*1.38,-.165+i*.012,z-.069,.003]]),
       {sides:10,axis:[1,0,.48],groove:.084})
   }
   rounded(head,skin,[s*.147,-.024,.194],[.118,.079,.075])
   rounded(head,blush,[s*.151,-.022,.212],[.092,.058,.064])
   // Deep lids and small bright catchlights keep a gaze at room distance.
   const x=s*.108
   oval(eyes,0x743727,[x,.002,.252],[.068,.045,.021],s*.165)
   oval(eyes,pearl,[x,.002,.261],[.059,.036,.024],s*.146)
   oval(eyes,0x43201b,[s*.105,.002,.282],[.029,.032,.012])
   oval(eyes,0x180f13,[s*.104,.002,.29],[.019,.026,.01])
   oval(eyes,0xfffbef,[s*.104-.008,.014,.301],[.009,.009,.005])
   sweep(head,skin,side([[.049,.021,.275,.004],[.102,.002,.28,.013],
     [.154,.018,.258,.008],[.182,.028,.24,.002]]),{groove:0,steps:2})
   sweep(head,strand,side([[.027,.082,.269,.009],[.07,.097,.271,.028],
     [.119,.122,.244,.032],[.168,.123,.223,.022],[.206,.094,.188,.003]]),
     {sides:11,flat:.81,groove:.073})
   // Brass goggles sit on the hat, leaving both eyes and brows visible.
   const gx=s*.122,gy=.299,gz=.301
   bar(head,dark,[gx,gy,.217],[gx,gy,gz+.016],.115)
   for(const [z,r,w,m] of [[gz-.038,.114,.018,brass],[gz-.014,.111,.009,edging],
      [gz+.017,.112,.015,brass],[gz+.029,.098,.008,steel]])ring(head,m,[gx,gy,z],r,w,true)
   rounded(head,0x11242e,[gx,gy,gz+.021],[.098,.098,.037])
   rounded(head,lens,[gx,gy+.003,gz+.029],[.091,.09,.035])
   oval(head,0xf3f7ff,[gx-.036,gy+.035,gz+.061],[.019,.024,.007],-.47)
   oval(head,0xbddbe9,[gx+.037,gy-.04,gz+.058],[.029,.008,.005],.73)
   bar(head,leather,[s*.207,.29,.269],[s*.295,.18,.108],.041)
   // Pierced pinion and teeth on the temple, readable from the side.
   const pivot=vec(s*.338,.185,.066),axle=vec(s,.1,.383).normalize()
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
 bar(head,brass,[-.044,.311,.315],[.044,.311,.315],.022)
 // A warm flushed nose with separate nostril wings.
 rounded(head,skin,[0,.032,.265],[.076,.086,.066])
 for(const s of [-1,1]){
   rounded(head,blush,[s*.082,-.025,.316],[.052,.045,.048])
   oval(head,0x833c2d,[s*.076,-.049,.354],[.021,.009,.012],-s*.28)
 }
 rounded(head,blush,[0,-.007,.337],[.103,.082,.089])
 // Broad, sweeping moustaches, individual sideburns and an underlayer
 // of curls. Smooth clumps establish the silhouette before the ridges.
 for(const s of [-1,1]){
   const side=pts=>pts.map(([x,...more])=>[s*x,...more])
   sweep(head,midtone,side([[.234,.019,.141,.036],[.256,-.079,.157,.064],
     [.277,-.16,.099,.061],[.322,-.192,.049,.04],[.37,-.159,.018,.01],[.363,-.14,.02,.002]]))
   sweep(head,strand,side([[.016,-.059,.302,.046],[.096,-.077,.314,.058],
     [.18,-.106,.306,.052],[.254,-.101,.278,.041],[.314,-.064,.234,.031],
     [.331,-.015,.203,.019],[.311,.017,.187,.003]]),{sides:14,groove:.058,flat:1.09})
   sweep(head,midtone,side([[.055,-.107,.313,.018],[.151,-.136,.302,.027],
     [.233,-.128,.284,.024],[.283,-.103,.258,.008],[.306,-.072,.251,.002]]))
   sweep(whiskers,beard,side([[.156,-.073,.172,.065,.63],[.206,-.142,.173,.097],
     [.206,-.235,.135,.084],[.252,-.282,.105,.054],[.315,-.268,.091,.026],[.33,-.213,.088,.002]]))
   sweep(whiskers,midtone,side([[.133,-.109,.214,.063,.48],[.163,-.193,.233,.078],
     [.137,-.256,.256,.076],[.176,-.333,.261,.049],[.222,-.353,.242,.024],
     [.245,-.321,.217,.002]]),{sides:13,groove:.085})
 }
 sweep(whiskers,beard,[[0,-.115,.179,.195,.55],[.01,-.214,.202,.184],
   [-.012,-.317,.23,.116],[.023,-.388,.236,.06],[.049,-.441,.213,.002]],
   {axis:[1,0,0],flat:1.18,sides:20,groove:.062})
 sweep(whiskers,strand,[[.01,-.144,.256,.055,.69],[-.022,-.202,.291,.102],
   [-.004,-.269,.305,.089],[.062,-.342,.297,.063],[.07,-.402,.274,.044],
   [.031,-.447,.258,.028],[-.022,-.442,.238,.002]],{sides:16,groove:.082,flat:.74})
 sweep(whiskers,midtone,[[-.084,-.128,.236,.056,.7],[-.129,-.222,.272,.07],
   [-.092,-.298,.292,.065],[-.108,-.384,.266,.04],[-.157,-.408,.239,.02],[-.191,-.369,.226,.002]])
 return (t,id,moving)=>{
   const phase=(t+id*.731)%4.27
   eyes.scale.y=Math.min(1,.06+abs(phase-1.18)*12.5, .06+abs(phase-3.97)*15)
   whiskers.rotation.x=-.033+.035*sin(t*2.56+id)+(moving?.062*sin(t*7):0)
   whiskers.rotation.z=.028*sin(t*2.1+id)
 }
}
