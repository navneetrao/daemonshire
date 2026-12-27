// Skeleton-local head sculpt. The face, jaw and beard share one running
// surface. The three profiles use the same landmarks but different skulls,
// noses, cheekbones, jaw widths and beard lengths. Measurements are in
// metres, texture landmarks are pixels in the 1774 x 887 albedo atlas.
const faceSculpts=[]
function sculptProfile(T,kind){
 const {sin,cos,abs,exp,PI,min,max}=Math
 const cx=[302,893,1482][kind],eye=[90,93,88][kind]
 const width=[1,.94,.98][kind],length=[.293,.342,.392][kind]
 const p=[],uv=[],index=[],color=[],sway=[],blink=[]
 const mix=(a,b,u)=>a+(b-a)*u
 const clamp=x=>min(1,max(0,x))
 const smooth=x=>clamp(x)**2*(3-2*clamp(x))
 const bell=(x,y)=>exp(-x*x-y*y)
 // Eye line, lower lip, beard hem. The scale at the brow keeps it tucked
 // under the hat even when the worker tips their head back.
 const yAt=v=>.048-(min(v,460)-258)*.00102-max(0,v-460)*length/400
 // Scanline, transverse and sagittal radii, centre depth, atlas half-width.
 // As the jaw narrows the beard turns forward to clear the collar.
 const sections=[
   [62,.188,.185,.005,142],[117,.244,.23,.012,176],[176,.27,.242,.018,195],
   [226,.275,.241,.015,198],[260,.274,.238,.014,198],[315,.28,.239,.016,202],
   [370,.276,.235,.026,209],[410,.272,.226,.052,227],[463,.272,.212,.072,246],
   [522,.275,.198,.088,257],[587,.265,.172,.12,266],[650,.246,.15,.141,264],
   [710,.216,.128,.164,251],[773,.185,.105,.19,233],[820,.136,.072,.213,177],
   [853,.077,.047,.227,103],[872,.008,.012,.228,14]
 ]
 function profile(v){
   let i=0
   while(i<sections.length-2&&v>sections[i+1][0])i++
   const a=sections[i],b=sections[i+1],u=clamp((v-a[0])/(b[0]-a[0]))
   const prev=sections[max(0,i-1)],next=sections[min(sections.length-1,i+2)]
   function interpolate(k){
     const m=(b[k]-prev[k])*(b[0]-a[0])/(b[0]-prev[0])
     const n=(next[k]-a[k])*(b[0]-a[0])/(next[0]-a[0])
     return mix(a[k],b[k],smooth(u))+u*(1-u)*((1-u)*m-u*n)
   }
   const beard=smooth((v-417)/282)
   return [interpolate(1)*width*(1+beard*[.095,-.085,.037][kind]),interpolate(2),
     interpolate(3),interpolate(4)]
 }
 // Relief is evaluated in facial landmark space. Its falloff at the
 // temples joins the cranium with a continuous tangent in both profiles.
 function relief(u,v){
   const x=abs(u),h=x-eye
   const bridge=(u-[4,0,-2][kind]+.025*(v-360))
   const nose=[.132,.112,.145][kind],tip=[365,373,393][kind]
   const pad=kind===0?57:kind===1?44:48
   const nasal=.073*bell(bridge/34,(v-297)/89)+nose*bell(bridge/pad,(v-tip)/53)
     +.057*bell((x-51)/25,(v-366)/29)-.014*bell((x-43)/16,(v-389)/10)
   const orbital=.035*bell(h/72,(v-211)/27)-.031*bell(h/65,(v-257)/32)
     +.02*bell(h/38,(v-258)/15)+.012*bell(h/53,(v-282)/11)
   const cheek=.052*bell((x-135)/57,(v-328)/48)-.017*bell((x-157)/43,(v-386)/43)
     -.01*bell((x-74-(v-348)*.62)/11,(v-371)/34)
   const moustache=.055*bell((x-91)/87,(v-427-x*.20)/37)
     -.021*bell(u/53,(v-458)/13)+.016*bell(u/56,(v-474)/14)
   return nasal+orbital+cheek+moustache
 }
 // The two blend shapes keep the brow and roots of the whiskers fixed.
 function vertex(x,y,z,u,v,luma,fall=0,lid=0,advance=0){
   p.push(x,y,z)
   uv.push((cx+u)/1774,1-v/887)
   color.push(luma,luma,luma)
   sway.push(.014*fall,.004*fall,.022*fall)
   blink.push(0,lid,advance)
 }
 function grid(cols,rows,sample,reverse=false){
   const start=p.length/3
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     sample(i/cols,j/rows)
     if(!j||!i)continue
     const d=start+j*(cols+1)+i,c=d-1,b=d-cols-1,a=b-1
     if(reverse)index.push(a,b,c,b,d,c)
     else index.push(a,c,b,b,c,d)
   }
 }
 // More rings through the eyes and nose than at the hidden nape.
 const levels=[64,91,118,138,157,172,185,196,205,214,223,232,240,246,251,256,260,265,269,274,
   281,289,298,307,317,327,337,347,357,366,375,384,393,402,411,420,431,442,452,460,469,479,
   491,505,523,542,562,585,609,630,651,673,695,718,738,757,777,794,808,820,832,843,853,864,872]
 const rows=levels.map(profile)
 function surface(a,v,row){
   const [rx,rz,z0,span]=row
   const beard=smooth((v-385)/255)
   const q=sin(a),u=q*span,front=cos(a)
   const strand=sin(a*13+.92*sin(v*.023+a*4))+.55*sin(a*21-v*.025)
   const fluting=.012*beard*strand
   const x=(rx+fluting)*q
   const y=yAt(v)+beard*(.033*q*q+.008*sin(7*a+v*.016))
   const z=z0+(rz+fluting)*front+relief(u,v)*smooth(front*2.5)
   return [x,y,z,u]
 }
 grid(84,levels.length-1,(f,g)=>{
   const j=Math.round(g*(levels.length-1)),v=levels[j],a=(f-.5)*PI
   const [x,y,z,u]=surface(a,v,rows[j])
   const fall=smooth((v-427)/427)
   const crease=1-.19*smooth((158-v)/55)-.115*smooth((abs(a)-1.05)/.52)
   // Keep texture resolution at grazing angles, especially along the jaw.
   const wrap=mix(u,a*rows[j][3]*2/PI,.52*smooth((v-360)/165))
   vertex(x,y,z,wrap,v,crease,fall)
 })
 // Wrap a second set of UVs around the occiput. Narrow hair samples
 // deliberately exclude the eyes, lips, ears and edge of the atlas.
 grid(32,levels.length-1,(f,g)=>{
   const j=Math.round(g*(levels.length-1)),v=levels[j],a=(f+.5)*PI
   const [x,y,z]=surface(a,v,rows[j])
   const edge=smooth((abs(f-.5)-.26)/.24)*smooth((v-331)/110)
   const u=(.5-f)*mix(min(355,rows[j][3]*1.8),rows[j][3]*2,edge)
   vertex(x,y,z,u,mix(521+min(294,v*.41),v,edge),
     mix(.68+.08*cos(a*21+v*.023),.885,edge),smooth((v-427)/427))
 })
 for(const s of [-1,1]){
   // The helix folds back towards the scalp. The centre of the concha
   // sinks into the head, with a second ridge just inside the rolled rim.
   grid(22,18,(f,g)=>{
     const arc=g*2*PI,h=cos(arc),out=sin(arc)
     const taper=(1-.992*f)**.68
     const x=.226+.186*f+.022*h*taper
     const y=-.021+.104*f+.101*h*taper-.028*sin(PI*f)
     const fold=.035+.037*bell((abs(h)-.79)/.24,0)+.014*bell((h+.15)/.22,0)
     const z=.048-.101*f+taper*out*fold
     const u=212+f*55+9*h*taper
     const v=313-64*f-44*h*taper
     vertex(s*x,y,z,s*u,v,.89+.23*out-.11*(1-h*h))
   },s<0)
   // Break the silhouette with overlapping, tapered locks. Only the
   // ends of the long whiskers move. Temple curls stay under the brim.
   function lock(points,radius,u,v,span,light){
     const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(s*x,y,z)))
     const n=9,path=curve.getPoints(n),frames=curve.computeFrenetFrames(n,false)
     grid(7,n,(f,g)=>{
       const k=Math.round(g*n),a=2*PI*f
       const r=radius*(.02+.98*Math.pow(sin(PI*g),.62))*(1+.12*sin(a*3+g*4))
       const pt=path[k].clone().addScaledVector(frames.normals[k],cos(a)*r)
         .addScaledVector(frames.binormals[k],sin(a)*r*.72)
       vertex(pt.x,pt.y,pt.z,s*(u+sin(a)*radius*1120),v+span*g,light*(.83+.22*g+.11*sin(a*3)),v>405?g*.68:0)
     },true)
   }
   for(let i=0;i<6;i++){
     const a=.17+i*.268,x=.254*cos(a),z=-.222*sin(a)
     lock([[x,.14,z],[x*1.11,-.038,z*1.13],[x*1.14,-.142,z*1.25],
       [x*1.24,-.207-.012*i,z*1.17],[x*1.33,-.185-.01*i,z*1.3]],
       .05,102+i*15,512,254,.87+i*.052)
   }
   // Fine flyaways grow out of the jaw and soften the edge of the
   // underlying beard without hiding the combed hair and braids.
   for(let i=0;i<13;i++){
     const u=i/12,a=.16+1.22*u,x=width*.183*sin(a)
     const z=.193+.04*cos(a),y=-.139-length*(1-.33*a*a)
     const offset=.018*sin(i*7.72+s)
     lock([[x,-.219,z-.055],[x*1.12,y*.85,z-.012],[x*.96+offset,y+.004,z],
       [x+offset*.5,y-.014-.019*cos(i*4.2),z-.018],[x+offset+.021,y+.003,z-.043]],
       .008+.003*sin(i*2.8),28+u*164,563,221,.95+.08*sin(i*4))
   }
   for(let i=0;i<7;i++){
     const h=i/7,x=width*(.237-.043*h),z=.05+h*.122,y=-.21-.159*h
     lock([[x*.87,-.015,z],[x+.009,-.147,z],[x+.013,y,z+.017],
       [x+.051,y-.014,z+.033],[x+.069,y+.018,z+.022]],
       .014-.004*h,201-58*h,435,250,1.02)
   }
   // A lid is a separate sliver tucked under the brow at rest. Its upper
   // edge stays put while the margin descends over the convex cornea.
   grid(18,5,(f,g)=>{
     const r=f*2-1,u=eye*s+r*43,arc=1-.985*r*r
     const v=261-arc*17+g*arc*1.1
     const row=profile(v),a=Math.asin(u/row[3])
     const [x,y,z]=surface(a,v,row),closed=261+arc*9
     const row2=profile(closed)
     const z2=surface(Math.asin(u/row2[3]),closed,row2)[2]
     vertex(x,y,z-.006,u,233+g*10,.86,0,-g*.029*arc,g*(z2-z+.011)+.009)
   })
 }
 const shape=new T.BufferGeometry()
 const attr=(array,size=3)=>new T.Float32BufferAttribute(array,size)
 shape.setAttribute('position',attr(p));shape.setAttribute('uv',attr(uv,2))
 shape.setAttribute('color',attr(color))
 shape.setIndex(index);shape.computeVertexNormals()
 shape.morphAttributes.position=[attr(sway),attr(blink)]
 shape.morphTargetsRelative=true
 return shape
}

export function createGnomeFace(T,head,atlas){
 const geometry=k=>faceSculpts[k]??=sculptProfile(T,k)
 const mat=new T.MeshStandardMaterial({map:atlas??null,vertexColors:true,roughness:.8,
   bumpMap:atlas??null,bumpScale:.00085})
 // Soft reflected light under the hat. Limit the local fire/cauldron key
 // so the skin keeps its colour when a tool passes through bright light.
 mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float grazing = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
     outgoingLight += diffuseColor.rgb * (vec3(.48,.39,.34) + grazing*vec3(.36,.36,.43));
     float peak = max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
     outgoingLight /= 1.0 + .37 * max(0.0,peak-.58);
     #include <opaque_fragment>
   `)
 }
 const mesh=new T.Mesh(geometry(0),mat)
 mesh.name='Gnome portrait'
 mesh.castShadow=mesh.receiveShadow=true
 head.add(mesh)
 return (t,id,moving,kind)=>{
   mesh.geometry=geometry(kind)
   const phase=(t+id*.731)%4.27
   mesh.morphTargetInfluences[0]=.38*Math.sin(t*2.56+id)+(moving?.58*Math.sin(t*7):0)
   mesh.morphTargetInfluences[1]=Math.max(0,1-Math.abs(phase-1.18)*12,1-Math.abs(phase-3.97)*15)
 }
}
