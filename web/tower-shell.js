import {towerKeeps,lowerFloor} from './tower-camera.js'

// The Forge is a wider hall. Both keeps share a floor and bridge level,
// with a raised copper drum under the Observatory.
export function buildTowerShell(kit) {
  const { T, scene, mat, group, mesh, box, stone, cylinder, rod, random, batch } = kit
  const { PI, sin, cos } = Math, tau=2*PI
  const { darkstone, wood, iron, copper, steel } = mat
  const shell=group(scene)
  const keeps=towerKeeps
  const vec=(...p)=>new T.Vector3(...p)
  function tint(source,hex){
    const m=source.clone()
    m.color.set(hex)
    return m
  }
  const masonry=[tint(mat.stone,0xe5dbcd),tint(mat.stone,0xb8bbc6),tint(mat.stone,0xc1bdba)]
  const limestone=tint(mat.trim,0xf6dec1)
  const verdigris=tint(mat.copper,0x539a8d), deep=tint(mat.iron,0x27313e)
  const mortar=tint(mat.darkstone,0x474043)
  const brass=mat.brass.clone(),gold=mat.gold.clone(),silver=mat.steel.clone()
  brass.color.multiplyScalar(1.41)
  gold.color.multiplyScalar(1.32)
  silver.color.set(0xc4c0b1).multiplyScalar(1.69)
  silver.metalness=.61;silver.roughness=.51
  // Worn seams expose the bronze beneath the green oxide. Keep the
  // grain and roughness of the same wrought metal used in the workshops.
  verdigris.metalness=.47
  verdigris.roughness=.72
  verdigris.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 st=vMapUv;
      float wear=texture2D(map,st*2.76+vec2(.73,.28)).g;
      float stain=smoothstep(.09,.29,wear+.045*sin(72.*st.x+4.*sin(18.*st.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.92,1.51,1.42),vec3(.31,.121,.037),stain*.57);
    `)
  }
  const dial=new T.MeshStandardMaterial({color:0x0b203a,roughness:.42,metalness:.49})
  const light=(c,power)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:power})
  const amber=light(0xff8527,1.56),crystal=light(0x75d6ff,1.74)
  // Hand-blown panes have a dim, smoky edge and a bright interior light.
  // The hot core falls away around the sides of each lantern, while the
  // leading remains attached to the actual glass when the view rotates.
  function glazing(beacon){
    const m=new T.MeshStandardMaterial({name:beacon?'Beacon glass':'Leadlight',
      color:0x57311b,roughness:.19,metalness:.12,emissive:0xffffff})
    m.customProgramCacheKey=()=>beacon?'turret-lens':'turret-glass'
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 paneUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n paneUV=uv;')
      shader.fragmentShader='varying vec2 paneUV;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        vec2 p=paneUV;
        float tilt=dot(normal,vec3(0.,0.,1.));
        float seed=fract(sin(dot(floor(p*vec2(38.,61.)),vec2(17.53,23.47)))*951.41);
        float wavy=sin(22.*p.y+1.8*sin(p.x*38.))*.016+seed*.035;
        float heat,shade,leading;
        ${beacon?`
          float flank=pow(max(tilt,0.),4.);
          float stripe=abs(fract(p.x*8.)-.5);
          float height=p.y-.462+wavy;
          heat=(.26+.74*flank)*exp(-height*height*14.);
          shade=(.12+.88*smoothstep(.0,.26,min(p.y,1.-p.y)))*(.32+.68*flank);
          leading=.7+.3*smoothstep(.0,.19,.5-stripe);
        `:`
          vec2 b=p-vec2(.48,.356);
          heat=exp(-dot(b*b,vec2(6.5,9.2)))*(1.+wavy);
          shade=.1+.9*smoothstep(.006,.19,min(min(p.x,1.-p.x),min(p.y,(1.-p.y)*.91)));
          vec2 d=vec2(p.x+p.y*3.88,p.x-p.y*3.88);
          vec2 lattice=abs(fract(d)-.5);
          vec2 aa=max(fwidth(d),vec2(.01));
          vec2 wire=1.-smoothstep(vec2(.003),aa*.65+.032,lattice);
          leading=1.-.72*max(wire.x,wire.y)*(1.-smoothstep(.15,.64,aa.x));
          heat*=.77+.19*fract(sin(dot(floor(d+.5),vec2(7.,43.)))*174.36);
        `}
        vec3 amberLight=vec3(.32,.048,.009)+heat*vec3(3.7,1.06,.13)
          +pow(max(0.,heat),3.)*vec3(4.2,2.1,.76);
        totalEmissiveRadiance*=amberLight*shade*leading*(.93+2.7*wavy);
      `)
    }
    return m
  }
  const lanternGlass=glazing(true),windowGlass=glazing(false)
  const glows=[]
  const masonryAt=()=>masonry[Math.floor(random()*3)]
  const round=new T.SphereGeometry(1,8,5)
  function bead(p,m,x,y,z,r){
    const o=mesh(p,round,m,x,y,z)
    o.scale.setScalar(r)
    return o
  }
  function line(p,m,a,b,r,n=7){
    return rod(p,m,vec(...a),vec(...b),r,n)
  }
  function ring(p,m,x,y,z,r,w,steps=32){
    return mesh(p,new T.TorusGeometry(r,w,6,steps),m,x,y,z)
  }
  function face(p,m,x,y,z,r,d,n=32){
    const a=cylinder(p,m,x,y,z,r,r,d,n)
    a.rotation.x=PI/2
    return a
  }
  function plate(p,m,points,depth,z=0){
    const f=new T.Shape(points.map(a=>new T.Vector2(...a)))
    return mesh(p,new T.ExtrudeGeometry(f,{depth,bevelEnabled:false}),m,0,0,z)
  }
  // Form the arch out of a solid reveal, a chamfered inner lining and a
  // setback glazed opening. Small basement windows share the same profile.
  function lancet(p,x,y,z,width,height,lit=true){
    const s=group(p,x,y,z)
    const depth=Math.min(.119,width*.264)
    function profile(path,scale){
      const a=width*scale*.5,base=(1-scale)*width*.27
      const crown=height-(1-scale)*width*.81,b=height*.687
      path.moveTo(-a,base);path.lineTo(a,base);path.lineTo(a,b)
      path.quadraticCurveTo(a,b+(crown-b)*.55,0,crown)
      path.quadraticCurveTo(-a,b+(crown-b)*.55,-a,b)
      path.closePath()
      return path
    }
    function frame(m,outer,inner,t,d){
      const border=profile(new T.Shape(),outer)
      border.holes.push(profile(new T.Path(),inner))
      const relief=new T.ExtrudeGeometry(border,{depth:d,curveSegments:6,bevelEnabled:true,
        bevelSize:width*.014,bevelThickness:width*.022,bevelSegments:1})
      mesh(s,relief,m,0,0,t)
    }
    frame(limestone,1.045,.777,0,depth)
    frame(iron,.805,.659,.001,depth*.64)
    frame(brass,.708,.635,.014,depth*.43)
    const pane=new T.ShapeGeometry(profile(new T.Shape(),.68),7)
    const {position,uv}=pane.attributes
    for(let i=0;i<position.count;i++){
      uv.setXY(i,position.getX(i)/(.68*width)+.5,(position.getY(i)-.0864*width)/(height-.3456*width))
    }
    mesh(s,pane,lit?windowGlass:dial,0,0,.012)
    if(lit)glows.push([s,height*.418,depth+.057,width*2.39,height*1.291])
    const k=width*.039,u=height*.609
    box(s,iron,0,u/2,.036,k,u,.03)
    for(const sign of [-1,1]){
      line(s,iron,[0,u,.036],[sign*width*.286,height*.73,.036],k*.51,5)
      box(s,brass,sign*.421*width,height*.355,depth+.006,k*.55,height*.61,.019)
    }
    box(s,iron,0,height*.328,.036,width*.648,k,.03)
    if(height>1){
      box(s,brass,0,u,.055,width*.121,width*.121,.038).rotation.z=PI/4
      bead(s,gold,0,u,.081,width*.048)
      box(s,iron,0,height*.143,.036,width*.648,k*.78,.028)
    }
    box(s,limestone,0,.015,.052,width*1.126,width*.167,depth*1.84,.013)
    box(s,brass,0,width*.099,depth+.018,width*.961,.019,.059)
  }
  function lamp(p,x,y,z,scale=1,mount='wall'){
    const g=group(p,x,y,z)
    g.scale.setScalar(scale)
    for(const [h,r,b,d,m] of [[-.303,.172,.078,.113,verdigris],[-.234,.196,.179,.042,iron],
      [-.207,.191,.186,.023,gold],[0,.16,.145,.414,lanternGlass],[.216,.188,.188,.038,brass],
      [.254,.216,.228,.037,iron],[.311,.092,.218,.089,verdigris],[.375,.046,.095,.065,brass],
      [.428,.053,.053,.057,gold]]){
      cylinder(g,m,0,h,0,r,b,d,8).rotation.y=PI/8
    }
    for(let j=0;j<8;j++){
      const a=(j+.5)*PI/4
      line(g,iron,[.149*sin(a),-.211,.149*cos(a)],[.166*sin(a),.211,.166*cos(a)],.013,5)
      line(g,brass,[.22*sin(a),.266,.22*cos(a)],[.087*sin(a),.363,.087*cos(a)],.009,4)
    }
    if(mount==='post')cylinder(g,iron,0,-.384,0,.078,.139,.137,8)
    else{
      bead(g,brass,0,-.37,0,.059)
      cylinder(g,gold,0,-.437,0,.042,.003,.091,7)
    }
    ring(g,brass,0,.526,0,.063,.016,12)
    if(mount==='wall'){
      line(g,iron,[0,.586,0],[0,.671,-.455],.029)
      box(g,iron,0,.66,-.456,.133,.145,.117)
    }
    glows.push([g,0,.237,1.227,1.679])
  }

  // Cladding is cut in metres, with the texture following the actual width
  // of each block or sheet. Keep the corners sharp at a folded metal seam.
  const patina=[tint(mat.copper,0x38707a),tint(mat.copper,0x335469)]
  for(const finish of patina){
    finish.metalness=.58
    finish.roughness=.66
    finish.onBeforeCompile=verdigris.onBeforeCompile
  }
  const apothem=cos(PI/8), halfBay=sin(PI/8)
  function cladding(p) {
    const tiles=new Map()
    function quad(m,a,b,c,d,u,v){
      if(!tiles.has(m))tiles.set(m,{pos:[],uv:[],index:[]})
      const {pos,uv,index}=tiles.get(m),k=pos.length/3
      const width=a.distanceTo(b)*.84,height=a.distanceTo(d)*.84
      for(const point of [a,b,c,d])pos.push(point.x,point.y,point.z)
      uv.push(u,v,u+width,v,u+width,v+height,u,v+height)
      index.push(k,k+1,k+2,k,k+2,k+3)
    }
    function finish(){
      for(const [m,{pos,uv,index}] of tiles){
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        g.setIndex(index);g.computeVertexNormals()
        mesh(p,g,m)
      }
    }
    return {quad,finish}
  }
  function beaconBand(p,m,y,b,r,h){
    const band=cylinder(p,m,0,y,0,r,b,h,8)
    band.rotation.y=PI/8
    band.geometry.userData.mapped=true
    const {uv,position,normal}=band.geometry.attributes
    for(let j=0;j<uv.count;j++){
      if(Math.abs(normal.getY(j))>.95)uv.setXY(j,position.getX(j)*.74,position.getZ(j)*.74)
      else uv.setXY(j,uv.getX(j)*8*(r+b)*halfBay*.74,y*.74+position.getY(j)*.74)
    }
  }
  // Each ashlar has a slightly irregular chamfer, with recessed mortar
  // exposed at both the bed joints and the eight corners of the shaft.
  function hewnDrum(p,lo,hi,foot,top,rows){
    const {quad,finish}=cladding(p)
    const dr=(top-foot)/(hi-lo),step=(hi-lo)/rows
    beaconBand(p,mortar,(lo+hi)/2,foot-.026,top-.026,hi-lo)
    for(let j=0;j<rows;j++)for(let i=0;i<8;i++){
      const a=i*PI/4, y0=lo+j*step+.005, y1=y0+step-.01
      const seed=i*7+j*13.6, m=masonry[(i*2+j)%3]
      const u=.33*sin(seed),v=.79*cos(seed+.7)
      function corner(k,inset){
        const s=k===0||k===3?-1:1
        const lip=inset ? .022+.009*sin(5*k+seed):0
        const y=k<2?y0+lip:y1-lip
        const r=foot+(y-lo)*dr
        const x=s*(r*halfBay-.004-lip),z=r*apothem+(inset ? .005*sin(seed+k*3):-.026)
        return vec(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a))
      }
      const rim=[0,1,2,3].map(k=>corner(k,false))
      const face=[0,1,2,3].map(k=>corner(k,true))
      quad(m,...face,u,v)
      for(let k=0;k<4;k++){
        const n=(k+1)%4
        quad(m,rim[k],rim[n],face[n],face[k],u+k*.1,v)
      }
    }
    finish()
  }

  // A bell-shaped roof built in overlapping courses. Break the joints
  // between rows and fold the lip of each sheet over the course below.
  function copperSpire(p,y,rise,radius){
    const {quad,finish}=cladding(p)
    const rows=radius>.7?9:7
    const radiusAt=t=>radius*(.101+.886*(1-t)**1.73)
    const lip=.022*radius,slit=.004*radius
    for(let j=0;j<rows;j++){
      const a=j/rows,b=(j+1)/rows
      const base=y+rise*a,top=y+rise*b
      const r=radiusAt(a),s=radiusAt(b)
      beaconBand(p,deep,(base+top)/2,r-.006,s-.006,top-base)
      const split=j<rows*.34?3:j<rows*.7?2:1
      for(let i=0;i<8;i++){
        const angle=i*PI/4
        const point=(u,h,r,d)=>vec(u*halfBay*r+d,h,r*apothem)
          .applyAxisAngle(upAxis,angle)
        const stagger=j%2&&split>1 ? .5 : 0
        for(let k=0;k<split+stagger;k++){
          const lo=2*Math.max(0,(k-stagger)/split)-1
          const hi=2*Math.min(1,(k+1-stagger)/split)-1
          const seed=i*8.341+j*73.56+k*6.08,u=sin(seed),v=cos(seed)
          const d=lip*(1+.16*u)
          const m=j<2&&v>.38?verdigris:patina[v+.3-j/rows>0?0:1]
          const left=point(lo,base-d*.4,r+d,slit),right=point(hi,base-d*.4,r+d,-slit)
          quad(m,left,right,point(hi,top,s+.008,-slit),point(lo,top,s+.008,slit),u,v)
          quad(iron,point(lo,base-d*.55,r-.008,slit),point(hi,base-d*.55,r-.008,-slit),
            right,left,u,v+.3)
        }
      }
    }
    finish()
    // Raised standing seams turn over the eaves into brass drip points.
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4
      const path=Array.from({length:rows+1},(_,j)=>{
        const t=j/rows,r=radiusAt(t)+.011*radius
        return vec(r*sin(a),y+rise*t,r*cos(a))
      })
      const seam=new T.CatmullRomCurve3(path)
      mesh(p,new T.TubeGeometry(seam,rows+3,.021*radius,5),i%2?brass:copper)
      const bottom=path[0]
      cylinder(p,brass,bottom.x,y-.04*radius,bottom.z,.041*radius,.012*radius,.112*radius,6)
    }
  }
  const upAxis=vec(0,1,0)

  // Both sizes use the same cage and copperwork. The height of the glass
  // and the sweep of the spire vary independently on the bridge towers.
  const lanternPanes=new T.CylinderGeometry(.589,.608,1,8,1,true)
  function crown(p,bottom,r,h,tip){
    const foot=group(p,0,bottom,0)
    foot.scale.setScalar(r)
    for(const [y,b,t,d,m] of [[-.364,.694,.882,.193,limestone],[-.248,.862,.988,.072,iron],
      [-.19,.997,.997,.053,brass],[-.144,.972,.85,.047,patina[0]],
      [-.092,.846,.735,.061,deep],[-.035,.73,.774,.082,brass],
      [.01,.785,.783,.028,gold]])beaconBand(foot,m,y,b,t,d)
    const pane=mesh(p,lanternPanes,lanternGlass,0,bottom+h/2,0)
    pane.scale.set(r,h,r)
    pane.rotation.y=PI/8
    const cage=group(p,0,bottom,0)
    cage.scale.set(r,h,r)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      const bracket=group(foot)
      bracket.rotation.y=a-PI/2
      plate(bracket,limestone,[[.59,-.616],[.657,-.616],[.69,-.5],[.793,-.397],
        [.881,-.349],[.884,-.262],[.566,-.262]],.198,-.099)
      box(bracket,brass,.775,-.297,0,.242,.054,.239)
      box(bracket,iron,.896,-.297,0,.029,.086,.108)
      const post=group(cage)
      post.rotation.y=a+PI/8
      line(post,iron,[0,.002,.67],[0,1,.652],.061,7)
      line(post,brass,[0,.066,.727],[0,.948,.708],.018,5)
      for(const y of [.078,.947]){
        cylinder(post,brass,0,y,.67-.018*y,.082,.079,.074,8)
        cylinder(post,silver,0,y+.032,.67-.018*y,.081,.081,.014,8)
      }
      // Narrow pointed tracery set out in front of the inset glass.
      const bay=group(cage)
      bay.rotation.y=a
      for(const s of [-1,1]){
        const arch=new T.QuadraticBezierCurve3(vec(.229*s,.58,.609),
          vec(.229*s,.803,.609),vec(0,.961,.609))
        mesh(bay,new T.TubeGeometry(arch,6,.026,5),iron)
      }
      box(bay,brass,0,.233,.621,.495,.029,.042)
      box(bay,iron,0,.194,.614,.02,.371,.023)
      box(bay,brass,0,.376,.625,.068,.068,.025).rotation.z=PI/4
      box(bay,gold,0,.94,.651,.089,.089,.045).rotation.z=PI/4
      // A rail around the projecting gallery catches the firelight.
      const rail=group(foot)
      rail.rotation.y=a
      line(rail,brass,[-.358,.092,.858],[.358,.092,.858],.022,5)
      line(rail,iron,[.351,-.177,.849],[.351,.112,.849],.028,6)
      cylinder(rail,gold,.351,.128,.849,.037,.042,.057,6)
    }
    const eaves=group(p,0,bottom+h,0)
    eaves.scale.setScalar(r)
    for(const [y,b,t,d,m] of [[.023,.728,.742,.073,brass],[.077,.75,.882,.061,deep],
      [.133,.871,.891,.061,patina[0]],[.178,.886,.984,.042,brass],
      [.207,.993,.993,.032,iron],[.233,.995,1,.025,silver]])beaconBand(eaves,m,y,b,t,d)
    for(let i=0;i<16;i++){
      const tooth=group(eaves)
      tooth.rotation.y=(i+.5)*PI/8
      box(tooth,copper,0,.116,.825,.142,.102,.129)
      box(tooth,brass,0,.112,.889,.066,.066,.026).rotation.z=PI/4
    }
    const start=bottom+h+.248*r,end=tip-.463*r
    copperSpire(p,start,end-start,r)
    const finial=group(p,0,end,0)
    finial.scale.setScalar(r)
    beaconBand(finial,brass,0,.133,.145,.068)
    beaconBand(finial,iron,.062,.151,.071,.067)
    bead(finial,gold,0,.134,0,.093)
    cylinder(finial,brass,0,.322,0,.005,.067,.282,8)
  }

  // Carry the outer octagonal shafts through the roof. The high light on
  // the west is the approach beacon for the airship. The eastern light
  // sits lower to leave the Observatory's line of sight open.
  function beacon(cap,west){
    const shaft=group(cap,0,.414,0),h=west?3.36:1.58
    hewnDrum(shaft,0,h+.135,.934,.678,west?8:4)
    for(const [y,r] of [[.094,.979],[h*.52,.865],[h-.097,.788]]){
      beaconBand(shaft,iron,y,r,r,.124)
      beaconBand(shaft,brass,y+.059,r+.014,r+.014,.031)
      beaconBand(shaft,limestone,y-.086,r-.012,r+.004,.061)
    }
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4
      line(shaft,iron,[.944*sin(a),0,.944*cos(a)],[.712*sin(a),h,.712*cos(a)],.052)
      line(shaft,silver,[.978*sin(a),0,.978*cos(a)],[.747*sin(a),h,.747*cos(a)],.021)
    }
    if(west){
      const bay=group(shaft,0,.496,.838)
      bay.rotation.x=-.067
      lancet(bay,0,0,.042,.483,1.949)
      box(bay,brass,0,2.076,.062,.181,.181,.127).rotation.z=PI/4
      stone(bay,limestone,0,-.045,.027,.697,.135,.264)
      for(const s of [-1,1]){
        cylinder(bay,limestone,s*.281,.69,.044,.046,.064,1.368,7)
        const arch=new T.QuadraticBezierCurve3(vec(s*.282,1.365,.045),
          vec(s*.294,1.741,.045),vec(0,2.038,.05))
        mesh(bay,new T.TubeGeometry(arch,7,.043,6),limestone)
      }
    }
    crown(shaft,h+.51,.99,1.068,h+4.123)
    glows.push([shaft,h+1.046,.762,2.965,3.615,3.27])
  }

  // Four metres of masonry return around both ends of the section. The
  // dark backing shows through the uneven mortar joints on the outer face.
  for(const {s,edge,height} of keeps){
    const outside=group(shell,s*edge,0,0)
    const wall=group(outside)
    wall.scale.y=(height+.4)/9.4
    const side=group(wall,s*.784,0,-1.935)
    box(side,deep,0,-5,0,1.568,10.45,4.111)
    for(let row=0;row<14;row++){
      const y=-9.86+row*.73
      let a=-2.056,j=0
      while(a<2.045){
        let d=(j===0 && row%2 ? .524 : 1.095)+random()*.218
        if(2.055-a-d<.4)d=2.055-a
        box(side,masonryAt(),s*.767,y,a+d/2,.14,.715,d-.018)
        a+=d;j++
      }
    }
    for(const z of [-3.808,-1.998]){
      const buttress=group(wall,s*1.6,0,z)
      box(buttress,darkstone,0,-5,0,.346,10.54,.433)
      for(const y of [-9.33,-6.95,-2.04,.01])
        box(buttress,limestone,0,y,0,.48,.177,.525)
    }
    for(const y of [-7.52,-3.94]){
      const window=group(wall,s*1.644,y,-2.884)
      window.rotation.y=s*PI/2
      lancet(window,0,0,0,.79,2.213)
    }
    // The flanking watchtowers are repeated octagonal courses with
    // recessed vertical casings and taller hood moulds over the lights.
    const tower=group(wall,s*.895,0,-.262)
    function course(y,r,b,h,m){
      const a=cylinder(tower,m,0,y,0,r,b,h,8)
      a.rotation.y=PI/8
      return a
    }
    hewnDrum(tower,-10.385,.187,.989,.957,21)
    for(const sign of [-1,1]){
      const x=sign*.632
      cylinder(tower,darkstone,x,-5.04,.581,.126,.164,10,8)
      cylinder(tower,iron,x-sign*.023,-5.04,.711,.034,.04,10,6)
      for(const y of [-8.53,-6.516,-4.42,-2.481,-.53]){
        cylinder(tower,limestone,x,y,.581,.184,.193,.127,8)
        cylinder(tower,brass,x,y+.076,.581,.179,.173,.028,8)
        bead(tower,gold,x,y,.777,.039)
      }
    }
    for(const y of [-7.978,-3.959]){
      lancet(tower,0,y,.929,.642,2.029)
      // A hood mould, clustered shafts and projecting corbel courses
      // wrap continuously around each of the turret's window bays.
      const g=group(tower,0,y,1.012)
      for(const sign of [-1,1]){
        cylinder(g,limestone,sign*.399,.749,0,.068,.079,1.535,7)
        cylinder(g,brass,sign*.399,1.493,0,.102,.11,.097,7)
        const path=new T.QuadraticBezierCurve3(vec(sign*.408,1.522,.035),
          vec(sign*.412,1.872,.035),vec(0,2.225,.035))
        mesh(g,new T.TubeGeometry(path,7,.068,6),limestone)
        mesh(g,new T.TubeGeometry(path,7,.021,5),silver,0,.047,.044)
        cylinder(g,brass,sign*.56,1.708,-.099,.027,.066,.437,7)
      }
      box(g,brass,0,2.174,.08,.132,.153,.134).rotation.z=PI/4
      bead(g,gold,0,2.185,.152,.05)
      for(const [dy,r,b,h,m] of [[-.366,.966,.923,.114,darkstone],[-.262,1.045,.977,.097,limestone],
        [-.158,1.07,1.07,.116,iron],[-.075,1.093,1.063,.064,brass],[-.02,1.117,1.117,.057,silver]]){
        course(y+dy,r,b,h,m)
      }
      box(g,limestone,0,-.05,-.078,1.139,.115,.38)
      for(const sign of [-1,1]){
        box(g,darkstone,.333*sign,-.195,-.105,.172,.211,.283)
        bead(g,brass,.333*sign,-.197,.047,.041)
      }
    }
    for(const [y,r,b,h,m] of [[-10.62,1.085,1.116,.784,darkstone],[-10.102,.972,1.092,.256,limestone],
      [-9.64,1.048,.965,.247,masonry[2]],[-9.453,1.065,1.065,.101,brass],[-.45,1.07,.967,.272,limestone],
      [-.252,1.061,1.061,.133,iron],[.207,1.051,1.051,.106,brass]])course(y,r,b,h,m)

    // The outer watchpost rises with the drum on the east. A matching
    // lamp marks the end of each deck even at oblique viewing angles.
    box(outside,wood,s*.891,.308,-1.873,1.888,.157,4.254,.022)
    const rise=s>0?1.1:0
    const cap=group(outside,s*.895,rise,-.262)
    if(rise){
      for(const [h,r,b,d,m] of [[.382,1.066,1.092,.226,limestone],[.526,1.036,1.051,.076,brass],
        [.876,.944,.997,.682,verdigris],[1.219,1.018,.954,.109,brass],[1.308,1.094,1.017,.096,iron]])
        cylinder(cap,m,0,h-rise,0,r,b,d,8).rotation.y=PI/8
      for(let i=0;i<8;i++){
        const a=(i+.5)*PI/4
        line(cap,silver,[sin(a),.556-rise,cos(a)],[.964*sin(a),1.207-rise,.964*cos(a)],.049)
      }
    }
    cylinder(cap,limestone,0,.333,0,1.07,1.087,.119,8).rotation.y=PI/8
    cylinder(cap,brass,0,.398,0,1.08,1.08,.032,8).rotation.y=PI/8
    beacon(cap,s<0)
    if(s>0){
      box(cap,darkstone,0,-.259,-2.309,1.686,1.111,2.9)
      box(cap,limestone,0,.313,-2.309,1.878,.166,2.96)
    }
    balustradeReturn(cap,s)
    for(const z of [-3.624,-1.684,.071]){
      line(tower,s<0?iron:wood,[s*.627,-1.436,z],[s*.992,.175,z],.11)
      box(tower,iron,s*.903,.206,z,.314,.152,.297)
    }
  }
  function balustradeReturn(cap,s){
    // The side wall turns back behind the light to meet the roof coping.
    for(let j=0;j<6;j++){
      const z=-.968-j*.521
      stone(cap,masonry[j%3],s*.427,.622,z,.617,.431,.52)
      box(cap,limestone,s*.427,.853,z,.699,.096,.518)
      if(j%2===1)cylinder(cap,iron,s*.426,1.039,z,.044,.061,.299,7)
    }
    line(cap,brass,[s*.426,1.181,-3.579],[s*.426,1.181,-.476],.042)
  }

  // Two independent sets of footings, string courses and inner piers.
  // Their free-standing lantern turrets mark the ends of the bridge.
  for(const {s,edge,height} of keeps){
    const inner=group(shell,s*2.138,0,0)
    inner.scale.y=(height+.4)/9.4
    // Leave a real passage behind the front pilaster. Both walking lanes
    // pass through the stonework between the landing and the lower span.
    box(inner,deep,0,-5.111,-2.969,.923,10.61,1.996)
    box(inner,deep,0,-5.111,.098,.923,10.61,.192)
    box(inner,deep,0,-3.622,-.982,.923,7.632,1.978)
    box(inner,deep,0,-9.908,-.982,.923,1.016,1.978)
    for(let j=0;j<14;j++){
      stone(inner,masonryAt(),0,-9.991+j*.724,.131,.905,.719,.376)
      for(let i=j>=1&&j<=3?2:0;i<4;i++)
        box(inner,masonryAt(),-s*.429,-9.991+j*.724,-.447-i*1.002,.114,.716,.988)
    }
    for(const sign of [-1,1]){
      cylinder(inner,darkstone,sign*.331,-5,.252,.105,.124,9.942,8)
      cylinder(inner,silver,sign*.342,-5,.352,.023,.023,9.94,6)
      cylinder(inner,brass,sign*.218,-5,.33,.024,.024,9.94,6)
    }
    for(const y of [-9.557,-8.57,-6.542,-4.728,-3.661,-.682]){
      box(inner,limestone,0,y,.169,1.021,.122,.423)
      box(inner,brass,0,y-.077,.171,.976,.041,.41)
      if(y!==-8.57)box(inner,limestone,-s*.456,y,-1.895,.171,.124,4.262)
    }
    for(const y of [-8.256,-6.229])lancet(inner,0,y,.358,.372,1.251)
    const plaque=group(inner,0,-3.331,.321)
    plate(plaque,iron,[[0,.715],[-.206,.337],[-.212,-.356],[0,-.755],[.219,-.354],[.2,.332]],.086)
    lamp(plaque,0,-.041,.388,.758)

    const x=s*(edge+2.6)/2,width=edge-2.6+1.82,blocks=Math.round(width/1.27)
    const straps=Math.round(width/1.86)
    for(const y of [-height-.8,0]){
      box(shell,darkstone,x,y,-1.988,width,.791,4.006)
      const beam=box(shell,wood,x,y,.158,width,.737,.358)
      const grain=beam.geometry.attributes.uv
      for(let i=0;i<grain.count;i++)
        grain.setXY(i,grain.getX(i)*width*.21,.27+.022*y+grain.getY(i)*.217)
      box(shell,iron,x,y-.254,.341,width,.065,.048)
      box(shell,brass,x,y+.195,.359,width,.039,.054)
      for(let i=0;i<blocks;i++){
        const u=s*(1.69+(i+.5)*width/blocks)
        stone(shell,i%4?masonry[0]:limestone,u,y+.306,.202,width/blocks-.007,.173,.536)
      }
      for(let j=0;j<straps;j++){
        const u=s*(1.69+(j+.5)*width/straps)
        if(y===0&&j===0)continue
        box(shell,iron,u,y-.039,.358,.191,.526,.084)
        for(const offset of [-.173,.129])face(shell,brass,u,y+offset,.418,.048,.067,8)
      }
    }

    // The two bridge piers rise through the upper terraces. Their lanterns
    // follow the step up to the Observatory and frame the stair landing.
    const lift=s===1?3.76:2.66
    const pier=group(shell,s*2.138,.384,.056)
    const courses=s===1?9:6
    hewnDrum(pier,0,lift,.639,.573,courses)
    for(const y of [.143,lift-.107]){
      cylinder(pier,limestone,0,y,0,.664,.69,.163,8).rotation.y=PI/8
      cylinder(pier,brass,0,y+.082,0,.678,.678,.04,8).rotation.y=PI/8
    }
    for(const sign of [-1,1]){
      line(pier,iron,[sign*.398,.182,.44],[sign*.362,lift-.094,.403],.053)
      for(const y of [.287,lift*.56,lift-.272]){
        const offset=.402-.04*y/lift
        cylinder(pier,brass,sign*offset,y,offset+.043,.069,.073,.079,8)
      }
    }
    const bay=group(pier,0,.41,.586)
    bay.rotation.x=-.057/lift
    lancet(bay,0,0,0,.396,lift-.886)
    const turret=group(shell,s*2.138,lift,.056)
    turret.scale.set(1.19,1,1.19)
    hewnDrum(turret,.372,1.118,.477,.355,3)
    beaconBand(turret,limestone,.424,.487,.467,.084)
    beaconBand(turret,brass,.485,.468,.465,.042)
    crown(turret,1.233,.497,.887,3.673)
    glows.push([turret,1.711,.402,1.582,2.359,1.48])
  }
  // Splayed haunches turn the roof beams down into the piers. In each
  // corner a smaller bronze arch follows the stone ribs of the bridge.
  function brace(x,y,sign,scale){
    const g=group(shell,x,y,0)
    g.scale.set(scale,scale,1)
    const curve=(a,d)=>[sign*(3.45-(3.32-d)*cos(a)),-2.81+(2.69-d)*sin(a)]
    for(let j=0;j<9;j++){
      const a=(j+.008)*PI/18,b=(j+.992)*PI/18
      const u=curve(a,0),v=curve(b,0)
      plate(g,darkstone,[u,v,[v[0],.038],[u[0],.038]],.38,-.146)
      plate(g,j===0||j===8?limestone:masonry[j%3],[u,v,curve(b,.21),curve(a,.21)],.554,-.24)
    }
    box(g,masonry[1],sign*.059,-1.359,-.026,.155,2.766,.446)
    box(g,limestone,sign*.158,-2.8,.038,.52,.13,.638)
    box(g,brass,sign*.158,-2.723,.048,.512,.046,.612)
    for(const [d,m,r] of [[0,silver,.028],[.204,brass,.041]]){
      const pts=Array.from({length:10},(_,i)=>vec(...curve(i*PI/18,d),.335))
      mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,r,6),m)
    }
    const ox=.612*sign,oy=-.492
    face(g,deep,ox,oy,.245,.378,.066,24)
    ring(g,brass,ox,oy,.29,.344,.034,24)
    for(let j=0;j<4;j++){
      const a=j*PI/2
      ring(g,silver,ox+.154*cos(a),oy+.154*sin(a),.305,.133,.022,13)
    }
    bead(g,gold,ox,oy,.323,.087)
  }
  for(const {s,edge} of keeps){
    brace(s*edge,-.4,-s,s<0?1:.933)
    brace(s*2.6,-.4,s,.812)
  }

  // Keep the gangway open at the berth. The same low bronze rail follows
  // the curve of the observatory deck on the other side of the bridge.
  function balustrade(lo,hi,count,depth,rise=0){
    const rail=group(shell,0,rise,0)
    const zAt=typeof depth==='function'?depth:()=>depth
    for(let i=0;i<=count;i++){
      const x=lo+(hi-lo)*i/count,major=i%5===0||i===count
      const z=zAt(x)
      if(i){
        const prev=x-(hi-lo)/count
        line(rail,iron,[prev,.798,zAt(prev)],[x,.798,z],.041)
        line(rail,brass,[prev,.833,zAt(prev)],[x,.833,z],.025)
      }
      cylinder(rail,iron,x,.607,z,major ? .061 : .026,major ? .077 : .044,.382,7)
      if(major){
        cylinder(rail,brass,x,.466,z,.098,.11,.078,8)
        cylinder(rail,silver,x,.754,z,.081,.085,.059,8)
        bead(rail,gold,x,.858,z,.064)
      }else box(rail,silver,x,.62,z+.012,.077,.077,.043).rotation.z=PI/4
    }
  }
  for(const {s,edge} of keeps)
    box(shell,silver,s*(edge+2.6)/2,.378,.471,edge-.78,.046,.068)
  balustrade(-2.515,-8.82,12,.423)
  balustrade(-14.18,-21.48,14,.423)
  for(const x of [-8.82,-14.18]){
    cylinder(shell,brass,x,.861,.419,.138,.11,.103,8)
    lamp(shell,x,1.208,.419,.702,'post')
  }

  // A shallow elliptical section gives the roof a projecting, curved lip
  // within the depth of the cutaway. Each rib follows the surface normal.
  const drum=group(shell,9.9,0,-1.72),aspect=.326
  const rimZ=x=>drum.position.z+aspect*Math.sqrt(8.16**2-(x-9.9)**2)
  for(const [y,r,b,h,m] of [[.457,7.612,7.49,.117,limestone],[.552,7.85,7.612,.088,iron],
    [.62,7.956,7.867,.063,brass],[.938,7.948,7.948,.589,verdigris],
    [.957,7.969,7.969,.397,deep],[1.231,8.046,7.991,.072,brass],
    [1.303,8.156,8.027,.099,copper],[1.374,8.205,8.16,.054,silver],
    [1.432,8.25,8.217,.082,brass],[1.483,8.227,8.227,.034,limestone]]){
    cylinder(drum,m,0,y,0,r,b,h,80).scale.z=aspect
  }
  for(let j=-8;j<=10;j++){
    const a=j*PI/22
    const rib=group(drum,7.96*sin(a),.95,aspect*7.96*cos(a))
    rib.rotation.y=Math.atan2(aspect*sin(a),cos(a))
    // Flared brackets carry the lip, with a pinned silver strap across
    // the patinated band and a small copper cheek at either end.
    box(rib,copper,0,-.018,.009,.212,.637,.171)
    box(rib,silver,0,.004,.108,.092,.566,.058)
    for(const k of [-1,1]){
      box(rib,brass,0,k*.296,.085,.281,.088,.204)
      face(rib,gold,0,k*.194,.147,.042,.041,8)
    }
    line(rib,brass,[0,-.321,.105],[0,.356,.242],.039)
    if(j%2)continue
    for(const k of [-1,1]){
      const x=.146*k
      line(rib,iron,[x,-.359,-.046],[x,.278,.187],.053)
      box(rib,iron,x,.269,.103,.096,.073,.26)
    }
  }
  // Bronze wheels in the shadow of the cornice, backed by tiny lit
  // ports. The master dial on the bridge is the moving clock.
  for(let j=-4;j<6;j++){
    const a=(j+.5)*PI/22
    const dialFace=group(drum,7.966*sin(a),.956,7.966*aspect*cos(a))
    dialFace.rotation.y=Math.atan2(aspect*sin(a),cos(a))
    if(j%2===0){
      face(dialFace,dial,0,0,.02,.283,.045,20)
      ring(dialFace,brass,0,0,.058,.279,.028,20)
      pinion(0,0,.228,12,gold,dialFace)
      face(dialFace,crystal,0,0,.163,.044,.026,8)
    }else{
      for(const k of [-1,0,1]){
        const x=k*.194
        box(dialFace,brass,x,0,.032,.128,.236,.064)
        box(dialFace,amber,x,0,.072,.068,.169,.022)
      }
    }
  }
  balustrade(4.8,7.54,6,rimZ,1.1)
  balustrade(12.26,17.81,11,rimZ,1.1)
  for(const x of [7.54,12.26]){
    cylinder(shell,brass,x,1.961,rimZ(x),.138,.11,.103,8)
    lamp(shell,x,2.308,rimZ(x),.702,'post')
  }
  // The bridge lands behind its lantern tower. Steps wrap onto the
  // projecting front landing, clear of the medals on the oak beam.
  const stairs=group(shell,2.556,.4,0)
  const tread=.374,riser=1.1/6
  for(let i=0;i<6;i++){
    const h=(i+1)*riser,x=(i+.5)*tread
    box(stairs,darkstone,x,(h-.064)/2,.078,tread,h-.064,1.55)
    stone(stairs,limestone,x,h-.047,.098,tread+.03,.093,1.614)
    box(stairs,brass,x,h-.07,.913,tread+.026,.052,.052)
    if(i===0||i===5||i===2){
      cylinder(stairs,iron,x,h+.208,.852,.043,.062,.44,7)
      bead(stairs,gold,x,h+.438,.852,.071)
    }
  }
  line(stairs,brass,[tread*.5,riser+.438,.852],[tread*5.5,1.538,.852],.047)
  for(const x of [.15,1.952])
    line(stairs,iron,[x,-.479,.363],[x,.029,.863],.056)

  // Cast and cut profiles use metres on the face and along the return.
  // Offset adjacent blocks in the stone texture without stretching a
  // whole tile across every small brass fitting.
  function relief(p,m,outline,z,depth,bevel=0,offset=0){
    const shape=new T.Shape(outline.map(a=>new T.Vector2(...a)))
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,
      bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,offset+.59*uv.getX(i),offset*.47+.59*uv.getY(i))
    return mesh(p,g,m,0,0,z)
  }
  function moulding(p,m,path,r,segments){
    const g=new T.TubeGeometry(path,segments,r,6)
    const u=path.getLength()*.87,v=tau*r*.87,uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,u*uv.getX(i),v*uv.getY(i))
    return mesh(p,g,m)
  }
  // Spin a stepped brass or bronze bezel about the dial's axle. Measure
  // the grain along the circumference and across the rolled edge.
  function bezel(p,m,profile,steps=48){
    const g=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),steps)
    const uv=g.attributes.uv,run=[0]
    for(let j=1;j<profile.length;j++){
      const [r,z]=profile[j],[b,h]=profile[j-1]
      run.push(run[j-1]+Math.hypot(r-b,z-h))
    }
    const width=Math.round(tau*profile[0][0])||1
    for(let i=0;i<uv.count;i++)uv.setXY(i,width*uv.getX(i),run[i%run.length])
    mesh(p,g,m).rotation.x=PI/2
  }

  // A pair of open iron ribs ties the stair turrets together. Forged
  // lancets between the flanges take the place of a straight lattice.
  const span=group(shell,0,0,-.31)
  function archPoint(a,r,z){
    return vec((1.83+r)*cos(a),2.447+(1.368+r)*sin(a)+.172*cos(a),z)
  }
  const arch=(a,b,r)=>Array.from({length:25},(_,j)=>archPoint(a+(b-a)*j/24,r,0))
  for(const z of [-.43,.344]){
    for(const r of [0,.292]){
      const band=[...arch(0,PI,r-.054),...arch(PI,0,r+.054)]
      relief(span,iron,band.map(v=>[v.x,v.y]),z-.083,.155,.009)
      const lip=arch(0,PI,r+(r?.019:-.019))
      moulding(span,r?brass:copper,new T.CatmullRomCurve3(lip),.032,30).position.z=z+.082
    }
    for(let j=0;j<10;j++){
      const a=j*PI/10,b=(j+1)*PI/10
      for(const u of [a,b]){
        const rib=new T.QuadraticBezierCurve3(archPoint(u,.033,z),
          archPoint(u,.178,z),archPoint((a+b)/2,.258,z))
        moulding(span,z>0?silver:iron,rib,.027,4)
      }
      if(z<0)continue
      const point=archPoint(a,.14,z+.045)
      rod(span,iron,archPoint(a,.135,-.43),point,.056,7)
      face(span,brass,point.x,point.y,point.z+.025,.067,.067,8)
    }
  }
  for(const s of [-1,1]){
    const foot=group(span,s*1.703,2.456+s*.172,0)
    box(foot,limestone,0,0,0,.411,.173,1.053,.024)
    box(foot,brass,0,.097,0,.447,.048,1.082)
    relief(foot,iron,[[s*.179,-.498],[-s*.148,-.167],[-s*.158,-.078],[s*.177,-.078]],-.48,.973,.014)
    line(foot,copper,[s*.135,-.435,.51],[-s*.147,-.112,.51],.037)
    face(foot,brass,s*.041,-.19,.514,.049,.049,8)
  }
  face(span,iron,0,3.934,-.043,.249,.952,12)
  ring(span,brass,0,3.934,.451,.202,.039,16)
  face(span,verdigris,0,3.934,.467,.156,.061,8)
  box(span,gold,0,3.934,.511,.155,.155,.056).rotation.z=PI/4
  bead(span,crystal,0,3.934,.541,.071)
  for(let j=0;j<4;j++){
    const link=ring(span,brass,0,3.464+.079*j,0,.049,.015,10)
    link.scale.y=1.32
    link.rotation.y=j%2?1.03:-.392
  }
  lamp(span,0,2.888,0,1.105,'pendant')

  // The stone deck sits on an oak fascia tied to the clock's iron bed.
  box(shell,darkstone,0,-.057,-.787,3.473,.697,2.068)
  box(shell,wood,0,-.056,.251,3.466,.519,.151)
  for(const y of [-.31,.207]){
    box(shell,iron,0,y,.349,3.448,.085,.093)
    box(shell,brass,0,y+.023,.397,3.448,.029,.034)
  }
  for(let i=0;i<6;i++)
    stone(shell,limestone,(i-2.5)*.564,.313,-.739,.561,.164,2.074)
  balustrade(-1.767,1.767,10,-1.684)

  // The four honors attach to the same bolted fittings as the beam
  // straps. Recess the curled petals below the lip of the setting.
  const socket=new T.Group()
  relief(socket,iron,[[-.431,-.219],[-.257,-.36],[.257,-.36],[.431,-.219],
    [.431,.225],[.266,.343],[-.266,.343],[-.431,.225]],-.191,.129,.012)
  face(socket,deep,0,0,-.052,.369,.072,24)
  bezel(socket,copper,[[.382,-.095],[.389,-.031],[.365,.008],[.313,.008],[.297,-.022]],24)
  bezel(socket,brass,[[.356,.005],[.34,.024],[.319,.021],[.302,.003]],24)
  face(socket,verdigris,0,0,-.021,.296,.017,24)
  for(const side of [-1,1])for(const level of [-1,1])
    face(socket,brass,side*.333,level*.19,-.031,.034,.05,6)
  // Each pressed leaf has a raised midrib and two sloping facets.
  const leaves=[],leafUV=[]
  for(let i=0;i<8;i++){
    const a=i*PI/4
    const point=(x,y,z)=>[x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),z]
    const base=point(0,.061,.002),tip=point(0,.276,.006),fold=point(0,.189,.056)
    for(const side of [-1,1]){
      const wing=point(side*.064,.185,-.006)
      const edge=side<0?[tip,wing,base]:[base,wing,tip]
      for(const v of [edge[0],edge[1],fold,edge[1],edge[2],fold]){
        leaves.push(...v);leafUV.push(v[0]+.32,v[1]+.36)
      }
    }
  }
  const petals=new T.BufferGeometry()
  petals.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
  petals.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2))
  petals.computeVertexNormals()
  mesh(socket,petals,brass)
  face(socket,iron,0,0,.014,.092,.069,8)
  face(socket,copper,0,0,.057,.068,.031,8).rotation.y=PI/8
  for(const x of [-3.2,-1.9,1.9,3.2]){
    // Match the front-plane centers used by towerProjection.badgeAt.
    const mount=socket.clone()
    mount.position.set(x,0,.51)
    shell.add(mount)
  }

  // The arch stones bear radially against one another. Project the
  // carved face in front of the recessed spandrels, while keeping the
  // full-depth soffit visible from the sides and below.
  for(const s of [-1,1]){
    function curve(u,r){
      const x=1.574*(1-u*u),y=-3.676+2.474*u
      const k=r/Math.hypot(2.474,3.148*u)
      return [s*(x+2.474*k),y+3.148*u*k]
    }
    const arc=r=>Array.from({length:13},(_,i)=>curve(i/12,r))
    const contour=arc(.025)
    relief(shell,deep,[...contour,[0,-.342],[s*1.805,-.342],[s*1.805,-3.676]],-1.804,2.026)
    // Short courses fitted to the extrados replace the featureless
    // triangular panel. Each row stops at the curve behind the arch rib.
    const haunch=y=>s*Math.max(.055,Math.min(1.701,1.803-.238*(y+3.676)**2))
    for(let j=0;j<7;j++){
      const y=-.372-j*.454,h=y-.439
      relief(shell,j%3?darkstone:masonry[1],[[haunch(y),y],[haunch(h),h],
        [s*1.738,h],[s*1.738,y]],.13,.148,.005,j*.273)
    }
    for(let j=0;j<9;j++){
      const u=(j+.048)/9,v=(j+.952)/9
      const m=j===8||j===0?limestone:masonry[(j+(s>0?1:0))%3]
      relief(shell,m,[curve(u,0),curve(v,0),curve(v,.341),curve(u,.341)],
        -1.821,2.221+.017*cos(5*j+s),.01,.41*j)
    }
    for(const [r,w,m,z] of [[.024,.048,limestone,.423],[.085,.021,brass,.439],
      [.335,.039,iron,.405],[.35,.019,copper,.449]]){
      moulding(shell,m,new T.CatmullRomCurve3(arc(r).map(a=>vec(...a,z))),w,21)
    }
    const spring=group(shell,s*1.754,-3.666,.194)
    box(spring,limestone,0,0,0,.48,.148,.594,.023)
    box(spring,brass,0,-.094,.012,.432,.045,.575)
    relief(spring,darkstone,[[s*.181,-.471],[-s*.138,-.133],[s*.181,-.133]],-.28,.537,.012)
    // A pierced trefoil in each shoulder catches the same glint as
    // the moulding over the recessed stonework.
    const rose=group(shell,s*1.29,-.917,.282)
    face(rose,deep,0,0,0,.275,.074,24)
    ring(rose,copper,0,0,.036,.26,.029,24)
    for(let i=0;i<3;i++){
      const a=tau*i/3
      ring(rose,brass,.109*sin(a),.109*cos(a),.058,.105,.019,12)
    }
    face(rose,brass,0,0,.065,.048,.07,8)
  }
  relief(shell,limestone,[[-.314,-.865],[.314,-.865],[.166,-1.236],[0,-1.414],[-.166,-1.236]],
    -1.789,2.313,.016)
  relief(shell,iron,[[-.186,-.952],[.186,-.952],[.119,-1.19],[0,-1.344],[-.119,-1.19]],
    .526,.043,.008)

  // A light service walk joins the workshops at floor level. Two oak
  // stringers and short knee braces leave the gorge visible underneath.
  const walk=group(shell,0,lowerFloor,0)
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.294
    box(walk,wood,x,-.075,-.859,.289,.15,2.291,.014)
    for(const z of [-1.783,.067])cylinder(walk,iron,x,.005,z,.023,.024,.013,6)
  }
  for(const z of [-1.846,.162]){
    box(walk,wood,0,-.276,z,3.61,.267,.243,.016)
    box(walk,iron,0,-.368,z,3.628,.062,.286)
    box(walk,brass,0,-.183,z,3.637,.027,.263)
    for(const sign of [-1,1]){
      line(walk,wood,[sign*1.779,-1.31,z],[sign*.613,-.32,z],.126,4)
      for(const u of [.637,1.505]){
        box(walk,iron,sign*u,-.252,z,.138,.355,.305,.016)
        face(walk,brass,sign*u,-.238,z+.162,.046,.04,8)
      }
    }
    const h=z<0?.816:.612
    for(const x of [-1.51,0,1.51]){
      cylinder(walk,iron,x,h*.5,z,.044,.061,h,8)
      for(const y of [.063,h-.029])cylinder(walk,brass,x,y,z,.08,.091,.067,8)
      if(x&&z>0)lamp(walk,x,h+.309,z,.725,'post')
      else bead(walk,gold,x,h+.035,z,.054)
    }
    for(const s of [-1,1]){
      const curve=new T.QuadraticBezierCurve3(vec(0,h,z),vec(.756*s,h-.309,z),vec(1.51*s,h,z))
      mesh(walk,new T.TubeGeometry(curve,12,.027,6),brass)
      for(let j=1;j<9;j++){
        const link=curve.getPoint(j/9)
        const hoop=ring(walk,iron,link.x,link.y-.026,z,.056,.013,8)
        hoop.rotation.x=j%2?.9:.16
      }
    }
  }

  // The two undercrofts end on either side of the service walk.
  for(const {s,edge,height} of keeps){
    const width=edge+1.9-1.63,center=s*(1.63+width/2)
    const plinth=group(shell,0,9-height,0)
    const bays=Math.round((edge-.5)/2.87)*2,pitch=(edge+.29-1.63)/bays
    box(plinth,deep,center,-10.638,-1.973,width-.074,1.02,4.167)
    for(let j=0;j<bays;j++){
      const x=s*(1.63+(j+.5)*pitch)
      stone(plinth,masonryAt(),x,-10.645,.097,pitch-.009,.982,.306)
      if(j%2===0){
        for(const d of [-.187,.187])lancet(plinth,x+d,-10.978,.258,.32,.718,j%3!==0)
      }else{
        const g=group(plinth,x,-10.217,.241)
        plate(g,darkstone,[[-.508,0],[.508,0],[.346,-.252],[.154,-.4],[.112,-.763],
          [-.116,-.763],[-.157,-.407],[-.338,-.248]],.292)
        box(g,limestone,0,-.088,.168,1.033,.159,.441)
        box(g,brass,0,-.209,.173,.745,.058,.409)
        face(g,gold,0,-.38,.316,.079,.056,8)
      }
    }
    box(plinth,darkstone,center,-11.108,-1.844,width,.185,4.417)
    box(plinth,brass,center,-11.036,.388,width-.039,.041,.079)
  }

  // A cast iron drum with a stepped bronze bezel. The side pinions sit
  // on dark bearing plates which keep their teeth visible over the oak.
  const clock=group(shell,0,0,.444)
  for(const s of [-1,1]){
    relief(clock,iron,[[s*.784,.371],[s*1.169,.293],[s*1.386,.107],
      [s*1.386,-.115],[s*1.157,-.307],[s*.784,-.39]],-.141,.236,.016)
    face(clock,deep,s*1.096,0,.112,.288,.11,28)
    ring(clock,copper,s*1.096,0,.164,.284,.022,28)
  }
  face(clock,iron,0,0,-.021,.979,.283,64)
  bezel(clock,verdigris,[[.982,-.073],[1.002,-.039],[1.002,.039],[.984,.106],[.941,.164],[.902,.164]],64)
  bezel(clock,brass,[[.987,.065],[.985,.14],[.963,.198],[.934,.217],[.91,.195],[.89,.163]],64)
  face(clock,deep,0,0,.152,.925,.055,64)
  bezel(clock,gold,[[.861,.149],[.852,.216],[.823,.236],[.805,.215],[.791,.17]],64)
  face(clock,dial,0,0,.162,.807,.055,64)
  for(const [r,w,m] of [[.793,.011,copper],[.609,.014,copper],[.556,.013,brass],[.236,.014,brass]])
    ring(clock,m,0,0,.204,r,w,48)
  for(let j=0;j<60;j++){
    const a=j*tau/60
    if(j%5){
      box(clock,brass,.743*sin(a),.743*cos(a),.21,.018,.068,.029).rotation.z=-a
      continue
    }
    const major=j%15===0,w=major?.046:.033
    const mark=group(clock)
    mark.rotation.z=-a
    relief(mark,major?gold:brass,[[0,.782],[-w,.75],[-w*.71,.68],[0,major?.595:.627],
      [w*.71,.68],[w,.75]],.198,.036,.003)
    face(mark,copper,0,.886,.198,.036,.04,8)
    face(mark,brass,0,.886,.226,.023,.023,6)
    if(!major)continue
    relief(mark,verdigris,[[-.083,.23],[0,.524],[.083,.23],[0,.121]],.19,.012)
    line(mark,brass,[0,.158,.206],[0,.518,.206],.012,5)
  }
  for(const s of [-1,1]){
    if(s>0)relief(clock,iron,[[0,1.35],[-.117,1.137],[-.202,.95],[0,.876],[.202,.95],[.117,1.137]],-.085,.236,.012)
    relief(clock,brass,[[0,1.316],[-.126,1.064],[0,.916],[.126,1.064]].map(([x,y])=>[x,s*y]),.142,.049,.008)
    face(clock,deep,0,s*1.083,.196,.082,.05,8)
    bead(clock,crystal,0,s*1.083,.242,.054)
  }

  // Batch each moving piece in its own pivot space, including the collars
  // and the pierced counterweights. Axles remain fixed to the backplate.
  function moving(g,x,y,z){
    batch(g)
    g.userData.dynamic=true
    clock.add(g);g.position.set(x,y,z)
    return g
  }
  function pinion(x,y,r,teeth,m,mount){
    const g=new T.Group(),path=new T.Shape()
    for(let i=0;i<teeth;i++)for(const [a,h] of [[0,.803],[.242,.803],[.305,1],[.71,1],[.785,.803]]){
      const q=tau*(i+a)/teeth
      path[i+a?'lineTo':'moveTo'](r*h*sin(q),r*h*cos(q))
    }
    path.closePath()
    const bore=new T.Path()
    bore.absarc(0,0,r*.597,0,tau,false)
    path.holes.push(bore)
    const edge=r*.017
    mesh(g,new T.ExtrudeGeometry(path,{depth:.055,curveSegments:10,bevelEnabled:!mount,
      bevelSize:edge,bevelThickness:edge,bevelSegments:1}),m)
    for(let j=0;j<3;j++)box(g,m,0,0,.027,r*1.312,r*.112,.046).rotation.z=j*PI/3
    face(g,m,0,0,.034,r*.258,.106,12)
    if(mount){
      mount.add(g)
      g.position.set(x,y,.059)
      return g
    }
    face(clock,iron,x,y,.254,r*.157,.171,10)
    face(clock,gold,x,y,.346,r*.119,.032,8)
    return moving(g,x,y,.253)
  }
  const gears=[pinion(-1.096,0,.264,14,brass),pinion(1.096,0,.264,14,brass),
    pinion(.263,.205,.169,10,gold),pinion(-.169,-.272,.124,8,brass)]
  function hand(m,length,w,z){
    const g=new T.Group()
    relief(g,m,[[0,length],[-w,length*.709],[-w*.324,length*.67],[-w*.267,-.14],
      [w*.267,-.14],[w*.324,length*.67],[w,length*.709]],0,.026,.005)
    ring(g,m,0,-.168,.012,.054,.017,16)
    return moving(g,0,0,z)
  }
  const minute=hand(gold,.737,.077,.376),hour=hand(silver,.494,.093,.433)
  face(clock,iron,0,0,.4,.109,.168,16)
  face(clock,brass,0,0,.489,.094,.066,12)
  bead(clock,crystal,0,0,.539,.053)

  // Render the warm spill together, outside the hall lighting passes.
  // The pane transforms follow the surface normal even on the side walls.
  const size=64,pixels=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2
    const bloom=.58*Math.exp(-r*r*6.4)+.42*Math.exp(-r*r*24.)
    pixels.set([255,255,255,Math.round(174*bloom)],4*(y*size+x))
  }
  const map=new T.DataTexture(pixels,size,size)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
  const glow=new T.MeshBasicMaterial({map,color:0xff7424,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending})
  const spill=new T.InstancedMesh(new T.PlaneGeometry(),glow,glows.length)
  spill.renderOrder=4
  shell.updateMatrixWorld(true)
  const transform=new T.Matrix4()
  glows.forEach(([g,y,z,w,h,power],i)=>{
    transform.makeScale(w,h,1).setPosition(0,y,z).premultiply(g.matrixWorld)
    spill.setMatrixAt(i,transform)
    if(power){
      const lantern=new T.PointLight(0xff8a35,power,w+.98)
      lantern.position.set(0,y-.08,z+.46).applyMatrix4(g.matrixWorld)
      scene.add(lantern)
    }
  })
  scene.add(spill)

  // Broad blue skylight, a warm front bounce and a small lamp over the clock.
  scene.add(new T.HemisphereLight(0xb0c8ff,0x685147,.52))
  const moon=new T.DirectionalLight(0xb9d1ff,3.02)
  moon.position.set(-18,24,22)
  // Cache the architecture's moon shadows. The moving clock, walking
  // crew and rendered interiors must not leave prints in that map.
  moon.castShadow=true
  moon.shadow.mapSize.set(2048,2048)
  Object.assign(moon.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:1,far:76})
  moon.shadow.camera.updateProjectionMatrix()
  Object.assign(moon.shadow,{bias:-.00012,normalBias:.012,autoUpdate:false,needsUpdate:true})
  const bounce=new T.DirectionalLight(0xffcb8c,.662)
  bounce.position.set(8,2.75,4.584)
  const glint=new T.PointLight(0xffad50,4.571,4.162)
  glint.position.set(-.704,.926,2.104)
  scene.add(moon,bounce,glint)
  function finishStonework(o,dynamic=false){
    dynamic=dynamic||!!o.userData.dynamic
    if(o.isMesh){
      const g=o.geometry,m=o.material
      o.receiveShadow=m!==lanternGlass&&m!==windowGlass&&!m.transparent
      o.castShadow=!dynamic&&o.receiveShadow
      // Standard cylinders unwrap one texture around every shaft, even a
      // ten-metre column. Match the density of the nearby cut stone.
      if(m.map&&g.type==='CylinderGeometry'&&!g.userData.mapped){
        const {radiusTop,radiusBottom,height}=g.parameters
        const {uv,position,normal}=g.attributes
        const length=PI*(radiusBottom+radiusTop)
        const offset=.73*o.position.y+.31*o.position.x
        for(let i=0;i<uv.count;i++){
          if(Math.abs(normal.getY(i))>.96)uv.setXY(i,position.getX(i)*.73,position.getZ(i)*.73)
          else uv.setXY(i,uv.getX(i)*length*.73,offset+uv.getY(i)*height*.73)
        }
        g.userData.mapped=true
      }
    }
    for(const child of o.children)finishStonework(child,dynamic)
  }
  finishStonework(shell)
  return function update(t){
    minute.rotation.z=-.83-.202*t
    hour.rotation.z=1.039-.202*t/12
    for(let i=0;i<gears.length;i++)gears[i].rotation.z=(i%2?-1:1)*t*(i<2 ? .353 : .691)
    lanternGlass.emissiveIntensity=1.03+.058*sin(7.269*t)+.036*sin(14.39*t)
    crystal.emissiveIntensity=2.14+.383*sin(1.816*t)
    glow.opacity=.453+.023*sin(4.852*t)+.017*cos(6.372*t)
  }
}
