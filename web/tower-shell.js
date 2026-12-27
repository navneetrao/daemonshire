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
  const masonry=[tint(mat.stone,0xced4e2),tint(mat.stone,0xa4b6d1),tint(mat.stone,0xabb0b9)]
  const limestone=tint(mat.trim,0xf7f2e1)
  const verdigris=tint(mat.copper,0x67b6ae), deep=tint(mat.iron,0x162338)
  const brass=mat.brass.clone(),gold=mat.gold.clone(),silver=mat.steel.clone()
  brass.color.multiplyScalar(1.41)
  gold.color.multiplyScalar(1.32)
  silver.color.set(0xc6d8fa).multiplyScalar(1.94)
  silver.metalness=.46;silver.roughness=.47
  silver.emissive.set(0x263247);silver.emissiveIntensity=.48
  const dial=new T.MeshStandardMaterial({color:0x0b203a,roughness:.42,metalness:.49})
  const light=(c,power)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:power})
  const amber=light(0xff8527,2.07), lanternGlass=light(0xffa02f,4.35), crystal=light(0x75d6ff,2.05)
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
  // Each window has a deep reveal, a separate pointed glass surface and
  // a forked metal mullion, so the silhouette holds on the turning facade.
  function lancet(p,x,y,z,width,height,lit=true){
    const s=group(p,x,y,z)
    function leaf(m,w,h,t){
      const a=w*.5,b=h*.71
      const path=new T.Shape()
      path.moveTo(-a,0);path.lineTo(a,0);path.lineTo(a,b)
      path.quadraticCurveTo(a,h*.873,0,h)
      path.quadraticCurveTo(-a,h*.873,-a,b)
      path.closePath()
      mesh(s,new T.ShapeGeometry(path,5),m,0,(height-h)*.35,t)
    }
    leaf(limestone,width,height,0)
    leaf(deep,width*.846,height*.936,.012)
    leaf(lit?amber:dial,width*.596,height*.819,.024)
    if(lit)glows.push([s,height*.466,.191,width*2.73,height*1.558])
    const k=width*.042,u=height*.628
    box(s,iron,0,u/2,.037,k,u,.034)
    box(s,iron,0,height*.369,.037,width*.613,k,.034)
    for(const sign of [-1,1])line(s,iron,[0,u,.036],[sign*width*.257,height*.734,.036],k*.47,5)
    box(s,limestone,0,.015,.038,width*1.093,height*.062,.142)
    box(s,brass,0,height*.061,.083,width*.951,.022,.062)
  }
  function lamp(p,x,y,z,scale=1,wall=true){
    const g=group(p,x,y,z)
    g.scale.setScalar(scale)
    for(const [h,r,b,d,m] of [[-.36,.113,.027,.122,brass],[-.277,.192,.113,.079,iron],
      [-.218,.184,.184,.045,gold],[0,.149,.149,.414,lanternGlass],[.219,.183,.183,.049,brass],
      [.331,.042,.222,.171,iron],[.442,.051,.054,.069,gold]]){
      cylinder(g,m,0,h,0,r,b,d,6)
    }
    for(let j=0;j<6;j++) {
      const a=j*PI/3
      cylinder(g,iron,.158*sin(a),0,.158*cos(a),.015,.015,.43,5)
    }
    ring(g,brass,0,.526,0,.063,.016,12)
    if(wall){
      line(g,iron,[0,.586,0],[0,.671,-.455],.029)
      box(g,iron,0,.66,-.456,.133,.145,.117)
    }else cylinder(g,iron,0,-.371,0,.105,.166,.131,8)
    glows.push([g,0,.237,1.227,1.679])
  }

  // Carry the outer octagonal shafts through the roof. The high light on
  // the west is the approach beacon for the airship. The eastern light
  // sits lower to leave the Observatory's line of sight open.
  function beacon(cap,west){
    const shaft=group(cap,0,.414,0)
    const h=west?3.36:1.58
    function course(m,y,r,b,d){
      cylinder(shaft,m,0,y,0,r,b,d,8).rotation.y=PI/8
    }
    course(deep,h/2,.668,.919,h)
    const count=west?8:4
    for(let i=0;i<count;i++){
      const radius=.934-.245*i/count
      course(masonry[i%3],h*(i+.5)/count,radius-.245/count,radius,h/count-.014)
    }
    for(const [y,r] of [[.094,.979],[h*.52,.865],[h-.097,.788]]){
      course(iron,y,r,r,.138)
      course(brass,y+.061,r+.014,r+.014,.031)
    }
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4
      line(shaft,silver,[.944*sin(a),0,.944*cos(a)],[.712*sin(a),h,.712*cos(a)],.047)
    }
    if(west){
      const bay=group(shaft,0,.496,.838)
      bay.rotation.x=-.067
      box(bay,deep,0,1.054,-.037,.611,2.289,.109)
      lancet(bay,0,0,.042,.483,1.949)
      box(bay,brass,0,2.076,.062,.181,.181,.127).rotation.z=PI/4
    }
    // Corbelled gallery, glazed lantern, then a ribbed copper spire.
    for(const [y,r,b,d,m] of [[.028,.896,.709,.212,limestone],[.177,.99,.889,.099,iron],
        [.258,1.011,1.012,.071,brass],[.361,.839,.985,.134,verdigris],
        [.476,.78,.847,.086,gold],[1.044,.572,.591,1.068,lanternGlass],
        [1.633,.78,.721,.104,brass],[1.735,.94,.789,.117,deep],
        [1.824,.956,.951,.066,gold],[2.053,.599,.958,.402,verdigris],
        [2.282,.612,.625,.065,brass],[2.896,.114,.577,1.188,deep],
        [3.522,.165,.137,.096,gold],[3.845,.009,.071,.556,brass]]){
      course(m,h+y,r,b,d)
    }
    for(let i=0;i<8;i++){
      const g=group(shaft,0,h,0)
      g.rotation.y=(i+.5)*PI/4
      line(g,iron,[0,.495,.659],[0,1.61,.642],.073)
      line(g,brass,[0,.516,.714],[0,1.562,.697],.024)
      line(g,silver,[0,1.84,.964],[0,2.283,.621],.032)
      line(g,brass,[0,2.28,.606],[0,3.527,.119],.024)
      const p=group(g,0,0,0)
      p.rotation.y=PI/8
      for(const s of [-1,1]){
        const arch=new T.QuadraticBezierCurve3(vec(.225*s,1.08,.598),
          vec(.221*s,1.354,.598),vec(0,1.546,.598))
        mesh(p,new T.TubeGeometry(arch,6,.035,5),iron)
      }
      box(p,iron,0,.873,.597,.494,.042,.042)
    }
    bead(shaft,gold,0,h+3.621,0,.109)
    glows.push([shaft,h+1.046,.762,2.965,3.615])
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
    course(-5.143,.914,.944,10.69,deep)
    for(let j=0;j<14;j++){
      const r=.942+random()*.026
      course(-9.958+j*.74,r,r,.729,masonryAt())
    }
    for(const sign of [-1,1]){
      const x=sign*.632
      cylinder(tower,darkstone,x,-5.04,.581,.121,.164,10,8)
      cylinder(tower,silver,x-sign*.023,-5.04,.717,.029,.03,10,6)
      for(const y of [-8.53,-4.42,-.53]){
        cylinder(tower,limestone,x,y,.581,.168,.184,.171,8)
        cylinder(tower,brass,x,y+.097,.581,.163,.163,.036,8)
      }
    }
    for(const y of [-7.978,-3.959]){
      box(tower,deep,0,y+1.025,.898,.767,2.229,.092)
      lancet(tower,0,y,.959,.642,2.029)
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
    cylinder(pier,deep,0,lift/2,0,.522,.592,lift,8).rotation.y=PI/8
    for(let j=0;j<courses;j++){
      const r=.633-.072*j/courses
      cylinder(pier,masonry[j%3],0,lift*(j+.5)/courses,0,r-.01,r,lift/courses-.01,8).rotation.y=PI/8
    }
    for(const y of [.143,lift-.107]){
      cylinder(pier,limestone,0,y,0,.664,.69,.163,8).rotation.y=PI/8
      cylinder(pier,brass,0,y+.082,0,.678,.678,.04,8).rotation.y=PI/8
    }
    for(const sign of [-1,1])
      line(pier,silver,[sign*.398,.182,.44],[sign*.362,lift-.094,.403],.04)
    lancet(pier,0,.436,.582,.329,lift-.901)
    const turret=group(shell,s*2.138,lift,.056)
    turret.scale.set(1.19,1,1.19)
    for(const [y,r,b,h,m] of [[.727,.361,.474,.714,masonry[1]],[1.117,.462,.379,.091,limestone],
      [1.199,.467,.469,.076,brass],[1.677,.328,.339,.887,lanternGlass],
      [2.134,.464,.468,.102,brass],[2.221,.48,.485,.066,silver],
      [2.438,.294,.491,.368,verdigris],[3.081,.037,.303,.922,deep]]){
      cylinder(turret,m,0,y,0,r,b,h,8).rotation.y=PI/8
    }
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4
      const rib=(y,r)=>[r*sin(a),y,r*cos(a)]
      line(turret,iron,rib(1.223,.379),rib(2.125,.362),.046,6)
      line(turret,silver,rib(2.255,.498),rib(2.625,.307),.026,6)
      line(turret,brass,rib(2.625,.307),rib(3.55,.043),.022,6)
      const frame=group(turret)
      frame.rotation.y=a+PI/8
      for(const k of [-1,1]){
        const arch=new T.QuadraticBezierCurve3(vec(.132*k,1.744,.352),vec(.132*k,1.945,.352),vec(0,2.094,.352))
        mesh(frame,new T.TubeGeometry(arch,5,.021,5),brass)
      }
    }
    bead(turret,gold,0,3.579,0,.094)
    glows.push([turret,1.711,.402,1.582,2.359])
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
    lamp(shell,x,1.208,.419,.702,false)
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
    lamp(shell,x,2.308,rimZ(x),.702,false)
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
  for(const x of [.372,1.952])
    line(stairs,iron,[x,-.479,.363],[x,.029,.863],.056)

  // A pair of open iron ribs ties the two stair turrets together above
  // the bridge. The lantern hangs on the clock's axis with enough room
  // beneath its chain for a porter to pass in either direction.
  const span=group(shell,0,0,-.31)
  function archPoint(a,r,z){
    return vec((1.83+r)*cos(a),2.447+(1.368+r)*sin(a)+.172*cos(a),z)
  }
  for(const z of [-.43,.344]){
    for(const [r,w,m] of [[0,.061,iron],[.244,.056,iron],[.298,.024,brass],[-.048,.021,gold]]){
      const path=Array.from({length:25},(_,j)=>archPoint(PI*j/24,r,z))
      mesh(span,new T.TubeGeometry(new T.CatmullRomCurve3(path),36,w,7),m)
    }
    for(let j=0;j<18;j++){
      const a=j*PI/18,b=(j+1)*PI/18
      rod(span,silver,archPoint(a,j%2?.244:0,z),archPoint(b,j%2?0:.244,z),.03,6)
      if(j%2)continue
      rod(span,iron,archPoint(a,.122,-.43),archPoint(a,.122,.344),.054,7)
      bead(span,gold,...archPoint(a,.122,z+.042).toArray(),.066)
    }
  }
  for(const s of [-1,1]){
    const foot=group(span,s*1.7,2.456+s*.172,0)
    box(foot,limestone,0,0,0,.38,.177,1.014,.023)
    box(foot,brass,0,.101,0,.416,.047,1.061)
    line(foot,iron,[s*.116,-.496,.383],[-s*.153,-.067,.383],.056)
  }
  face(span,deep,0,3.934,-.043,.228,.913,12)
  ring(span,brass,0,3.934,.411,.188,.039,16)
  bead(span,crystal,0,3.934,.434,.095)
  line(span,iron,[0,3.861,0],[0,3.442,0],.042)
  lamp(span,0,2.888,0,1.105,false)

  // The bridge springs from the inner pilasters, leaving a pointed opening
  // through to the distant mountains. Each voussoir spans the walkway depth.
  box(shell,darkstone,0,-.057,-.787,3.473,.697,2.068)
  box(shell,wood,0,-.056,.251,3.466,.519,.151)
  for(const y of [-.31,.207])box(shell,brass,0,y,.337,3.448,.05,.056)
  for(let i=0;i<6;i++)
    stone(shell,limestone,(i-2.5)*.564,.313,-.739,.561,.164,2.074)
  balustrade(-1.767,1.767,10,-1.684)
  for(const s of [-1,1]){
    const curve=(u,outer)=>[s*(outer?1.923:1.661)*(1-u*u),-3.711+u*(outer?2.976:2.537)]
    for(let j=0;j<9;j++){
      const u=(j+.004)/9,v=(j+.996)/9
      plate(shell,j===8?limestone:masonry[j%3],[curve(u,false),curve(v,false),curve(v,true),curve(u,true)],2.193,-1.838)
      const a=curve(u,true),b=curve(v,true)
      plate(shell,darkstone,[a,b,[b[0],-.343],[a[0],-.343]],2.05,-1.798)
    }
    for(const [r,m,outer] of [[.046,brass,false],[.024,silver,true]]){
      const pts=Array.from({length:10},(_,j)=>vec(...curve(j/9,outer),.371))
      mesh(shell,new T.TubeGeometry(new T.CatmullRomCurve3(pts),28,r,7),m)
    }
    face(shell,deep,s*1.319,-.926,.279,.283,.066,18)
    ring(shell,brass,s*1.319,-.926,.32,.245,.028,20)
    for(let j=0;j<4;j++){
      const a=j*PI/2
      ring(shell,silver,s*1.319+.111*cos(a),-.926+.111*sin(a),.329,.093,.018,13)
    }
    bead(shell,gold,s*1.319,-.926,.345,.065)
  }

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
      if(x&&z>0)lamp(walk,x,h+.309,z,.725,false)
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

  // Nested setting circles, a pinion on either side and an offset
  // epicycle. Only parts of the movement turn, all others are baked.
  const clock=group(shell,0,0,.444)
  face(clock,iron,0,0,.021,.972,.216,64)
  face(clock,brass,0,0,.139,.901,.074,64)
  face(clock,dial,0,0,.191,.811,.052,64)
  for(const [r,w,m] of [[.94,.041,brass],[.831,.039,gold],[.633,.017,copper],
    [.552,.019,brass],[.29,.016,brass]])ring(clock,m,0,0,.235,r,w,56)
  for(let j=0;j<48;j++){
    const a=j*tau/48,k=j%4===0
    box(clock,k?gold:brass,.728*sin(a),.728*cos(a),.247,k ? .052 : .025,k ? .139 : .076,.026).rotation.z=-a
    if(k){
      bead(clock,steel,.905*sin(a),.905*cos(a),.233,.036)
      line(clock,copper,[.142*sin(a),.142*cos(a),.228],[.547*sin(a),.547*cos(a),.228],.009,5)
    }
  }
  for(const s of [-1,1]){
    plate(clock,brass,[[s*.134,.962],[0,1.363],[-s*.134,.962],[0,.871]].map(([x,y])=>[x,s*y]),.071,.072)
    bead(clock,crystal,0,s*1.078,.151,.057)
  }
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
    mesh(g,new T.ExtrudeGeometry(path,{depth:.061,curveSegments:10,bevelEnabled:false}),m)
    for(let j=0;j<3;j++)box(g,m,0,0,.029,r*1.312,r*.111,.052).rotation.z=j*PI/3
    face(g,m,0,0,.037,r*.252,.103,10)
    if(mount){
      mount.add(g)
      g.position.set(x,y,.059)
      return g
    }
    return moving(g,x,y,.251)
  }
  const gears=[pinion(-1.044,0,.264,14,copper),pinion(1.044,0,.264,14,brass),
    pinion(.264,.205,.165,10,gold),pinion(-.169,-.272,.122,8,brass)]
  function hand(m,length,w,z){
    const g=new T.Group()
    plate(g,m,[[0,length],[-w,length*.709],[-w*.394,length*.699],[-w*.394,-.14],
      [0,-.201],[w*.394,-.14],[w*.394,length*.699],[w,length*.709]],.029)
    return moving(g,0,0,z)
  }
  const minute=hand(gold,.737,.077,.361),hour=hand(silver,.494,.093,.406)
  face(clock,brass,0,0,.453,.116,.086,14)
  bead(clock,crystal,0,0,.514,.067)

  // Render the warm spill together, outside the hall lighting passes.
  // The pane transforms follow the surface normal even on the side walls.
  const size=48,pixels=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2
    pixels.set([255,255,255,Math.round(160*Math.max(0,1-r)**2.27)],4*(y*size+x))
  }
  const map=new T.DataTexture(pixels,size,size)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
  const glow=new T.MeshBasicMaterial({map,color:0xff8026,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending})
  const spill=new T.InstancedMesh(new T.PlaneGeometry(),glow,glows.length)
  shell.updateMatrixWorld(true)
  const transform=new T.Matrix4()
  glows.forEach(([g,y,z,w,h],i)=>{
    transform.makeScale(w,h,1).setPosition(0,y,z).premultiply(g.matrixWorld)
    spill.setMatrixAt(i,transform)
  })
  scene.add(spill)

  // Broad blue skylight, a warm front bounce and a small lamp over the clock.
  scene.add(new T.HemisphereLight(0xb0c8ff,0x73594e,.561))
  const moon=new T.DirectionalLight(0xb0ccff,3.18)
  moon.position.set(-8,10.074,6.745)
  const bounce=new T.DirectionalLight(0xffd497,.905)
  bounce.position.set(8,1.75,4.584)
  const glint=new T.PointLight(0xffad50,4.571,4.162)
  glint.position.set(-.704,.926,2.104)
  scene.add(moon,bounce,glint)
  shell.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false})
  return function update(t){
    minute.rotation.z=-.83-.202*t
    hour.rotation.z=1.039-.202*t/12
    for(let i=0;i<gears.length;i++)gears[i].rotation.z=(i%2?-1:1)*t*(i<2 ? .353 : .691)
    lanternGlass.emissiveIntensity=4.278+.418*sin(7.269*t)+.33*sin(14.39*t)
    crystal.emissiveIntensity=2.14+.383*sin(1.816*t)
    glow.opacity=.846+.031*sin(4.852*t)+.022*cos(6.372*t)
  }
}
