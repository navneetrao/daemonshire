import {buildObservatoryDome} from './observatory-dome.js'

// The meridian circle, telescope and its observer share an optical axis.
// In the telescope frame +Z is horizontal sight direction, +Y is up.
export function buildObservatory(kit) {
  const { T, scene, mat, group, mesh, box, stone, cylinder, rod, random, batch } = kit
  const { PI, sin, cos } = Math, tau = 2*PI
  const { wood, iron, gold, brass, copper, black, steel, trim, darkstone } = mat
  const vec = (...a) => new T.Vector3(...a)
  const material = (color, roughness = .72, metalness = 0) =>
    new T.MeshStandardMaterial({color,roughness,metalness})
  const navy = mat.stone.clone(), slate = mat.floor.clone(), enamel = brass.clone()
  navy.color.set(0x777f99)
  slate.color.set(0x7b82a4)
  enamel.color.set(0x24527d).multiplyScalar(1.7)
  enamel.metalness = .4
  enamel.roughness = .39
  const paper = material(0xe9c892), wax = material(0xf8dca6)
  const leather = [0x612d2c,0x254459,0x704527,0x3e2b37,0x214442].map(c => material(c))
  const luminous = (c,power) => new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:power})
  const flame = luminous(0xffac48,4), starlight = luminous(0x87ddff,1.36)
  const ball = new T.SphereGeometry(1,20,12), stud = new T.SphereGeometry(1,10,7)
  function sphere(p,m,x,y,z,r) {
    const a = mesh(p,r<.11?stud:ball,m,x,y,z)
    a.scale.setScalar(r)
    return a
  }
  function ring(p,m,x,y,z,r,w,vertical=false,arc=tau) {
    const steps=Math.ceil((r>1.5?80:r>.63?48:r>.23?32:20)*arc/tau)
    const a = mesh(p,new T.TorusGeometry(r,w,w>.035?7:5,steps,arc),m,x,y,z)
    if (!vertical) a.rotation.x=-PI/2
    return a
  }
  function disc(p,m,y,r,h,n=48) {
    return cylinder(p,m,0,y,0,r,r,h,n)
  }
  function line(p,m,a,b,w,n=8) {
    return rod(p,m,vec(...a),vec(...b),w,n)
  }
  function star(p,m,x,y,z,r,points=8) {
    const path=new T.Shape()
    for(let i=0;i<points*2;i++){
      const a=i*PI/points, d=r*(i%2?.26:i%4?.66:1)
      path[i?'lineTo':'moveTo'](sin(a)*d,cos(a)*d)
    }
    path.closePath()
    return mesh(p,new T.ExtrudeGeometry(path,{depth:.014,bevelEnabled:false}),m,x,y,z)
  }
  function dynamic(parent,g,x=0,y=0,z=0){
    // Bake in local coordinates before hanging a moving part on its pivot.
    batch(g)
    g.userData.dynamic=true
    parent.add(g)
    g.position.set(x,y,z)
    return g
  }
  function light(p,x,y,z,color,intensity,range) {
    const l=new T.PointLight(color,intensity,range)
    l.position.set(x,y,z); p.add(l)
    return l
  }
  function engraving(width,height,paint) {
    const c=document.createElement('canvas')
    c.width=width;c.height=height
    paint(c.getContext('2d'),width,height)
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    return tex
  }

  // A hand-drawn celestial planisphere, repeated on the chart and instrument.
  const chart=engraving(1024,640,(ctx,w,h)=>{
    ctx.fillStyle='#102743';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#daa660'
    for(const d of [13,19,36])ctx.strokeRect(d,d,w-d*2,h-d*2)
    ctx.translate(w/2,h/2)
    function circle(x,y,r) {
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.stroke()
    }
    for(const side of [-1,1]){
      ctx.save();ctx.translate(side*222,0)
      for(const r of [35,72,109,146,183,205,213,222])circle(0,0,r)
      for(let i=0;i<36;i++){
        ctx.rotate(tau/36);ctx.beginPath();ctx.moveTo(0,15);ctx.lineTo(0,205);ctx.stroke()
        ctx.fillStyle='#f2cd8f';ctx.fillRect(-1.3,206,2.6,14)
      }
      ctx.beginPath();ctx.ellipse(0,0,211,74,.42,0,tau);ctx.stroke()
      ctx.strokeStyle='#b2e6ff'
      for(let j=0;j<15;j++){
        let x=random()*265-140,y=random()*267-140
        ctx.beginPath();ctx.moveTo(x,y)
        for(let k=0;k<4;k++){
          x+=random()*68-25;y+=random()*62-21
          if(x*x+y*y>195*195) break
          ctx.lineTo(x,y)
          ctx.fillStyle='#d8f4ff';ctx.fillRect(x-2.3,y-2.3,4.6,4.6)
        }
        ctx.stroke()
      }
      ctx.restore()
    }
    for(let i=0;i<1000;i++){
      const d=.65+random()**5*2
      ctx.fillStyle=i%3?'#fff4cd':'#8bb8ea';ctx.fillRect(random()*934-467,random()*537-268,d,d)
    }
    ctx.font='19px Georgia,serif';ctx.fillStyle='#ffe3a6';ctx.textAlign='center'
    ctx.fillText('S E P T E N T R I O N E S',-222,-244)
    ctx.fillText('M E R I D I E S',222,-244)
    for(let j=0;j<56;j++)ctx.fillRect(-418+15*j,248,1.5,j%4?8:17)
  })
  const atlas=new T.MeshStandardMaterial({map:chart,roughness:.69,emissiveMap:chart,emissive:0x87bfff,emissiveIntensity:.75})
  const archway=group(scene)
  const radius=8.28, bay=tau/10, span=2*radius*sin(bay/2), apothem=radius*cos(bay/2)
  const floor=new T.CircleGeometry(8.38,80)
  const uv=floor.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3.5,uv.getY(i)*3.5)
  mesh(scene,floor,slate).rotation.x=-PI/2
  function polar(parent,r,a,y=0){
    const g=group(parent,r*sin(a),y,-r*cos(a))
    g.rotation.y=-a
    return g
  }
  // The Observatory is the eastern tower's roof. A low open parapet
  // follows the circular stone deck, with a break at the library stair.
  const gunmetal=steel.clone(),silver=steel.clone()
  gunmetal.color.set(0x526e8c).multiplyScalar(1.65)
  gunmetal.roughness=.57
  silver.color.set(0xbcd4e6).multiplyScalar(1.81)
  silver.metalness=.54
  disc(archway,navy,-.34,8.38,.658,80)
  for(const y of [-.11,-.46])ring(archway,brass,0,y,0,8.364,.054)
  for(let i=-3;i<=3;i++){
    if(i===-2)continue
    const g=polar(archway,apothem,i*bay)
    for(let j=0;j<6;j++)stone(g,navy,(j-2.5)*span/6,.118,0,span/6-.009,.257,.43)
    box(g,darkstone,0,.281,0,span,.093,.477,.013)
    for(const y of [.404,.927])box(g,brass,0,y,0,span,.061,.079,.009)
    for(let k=-7;k<=7;k++){
      const x=k*.323
      cylinder(g,gunmetal,x,.63,0,.024,.033,.589,7)
      if(k%2===0)cylinder(g,brass,x,.712,0,.052,.044,.087,8)
    }
  }
  for(let i=-4;i<=3;i++){
    const g=polar(archway,radius,(i+.5)*bay)
    cylinder(g,navy,0,.465,0,.217,.284,.941,8)
    for(const y of [.178,.879,.986])cylinder(g,brass,0,y,0,.254,.254,.069,8)
    if(i> -2&&i!==1)lantern(g,0,1.015,0,.84)
  }
  const observe=buildObservatoryDome(kit)
  // The front meridian truss carries the scale, winches and lanterns.
  const frame=group(scene,0,0,.287)
  function track(a,edge=0,back=0){
    return [(8.235+edge)*cos(a),1.11+(7.17+edge)*sin(a),back-.186*sin(a)]
  }
  function rail(m,edge,back,width){
    const curve=new T.CatmullRomCurve3(Array.from({length:53},(_,j)=>vec(...track(j*PI/52,edge,back))))
    mesh(frame,new T.TubeGeometry(curve,96,width,8),m)
  }
  for(const z of [-.41,.125]){
    rail(gunmetal,.192,z,.091)
    rail(silver,.208,z+.054,.033)
    rail(gunmetal,-.192,z,.094)
    rail(brass,-.211,z+.048,.036)
    for(let k=0;k<50;k++){
      const a=k*PI/50,b=(k+1)*PI/50,s=k%2?1:-1
      line(frame,silver,track(a,.171*s,z),track(b,-.171*s,z),.032,6)
      if(z>0)sphere(frame,gold,...track(a,.16*s,z+.082),.047)
    }
  }
  for(let i=0;i<=20;i++){
    const a=i*PI/20
    for(const h of [-.19,.19])line(frame,steel,track(a,h,-.43),track(a,h,.144),.048)
    line(frame,brass,track(a,-.23,.199),track(a,.23,.199),.04)
    if(i%2===0){
      const [x,y,z]=track(a,0,.232)
      ring(frame,brass,x,y,z,.161,.03,true)
      star(frame,gold,x,y,z+.021,.152)
      sphere(frame,starlight,x,y,z+.05,.046)
    }
  }
  rail(brass,-.359,.139,.033)
  for(let j=0;j<=104;j++){
    const a=PI*j/104
    line(frame,j%4?steel:gold,track(a,-.342,.155),track(a,j%4?-.402:-.496,.155),j%4?.012:.022,5)
  }
  // Split bronze shoes, raking braces and pinned bearings at the two
  // feet. The telescope's whole sight line stays clear of the mechanism.
  for(const side of [-1,1]){
    const shoe=group(frame,side*8.235,0,-.143)
    for(const [y,r,b,h,m] of [[.157,.497,.61,.314,navy],[.362,.46,.51,.096,brass],
       [.685,.317,.423,.56,gunmetal],[.963,.479,.446,.119,brass],[1.078,.458,.473,.133,steel]])
      cylinder(shoe,m,0,y,0,r,b,h,10)
    for(const s of [-1,1]){
      line(shoe,gunmetal,[-side*.55,.115,2.076+s*.312],[-side*.429,2.64,-.105+s*.204],.078)
      line(shoe,brass,[-side*.55,.115,2.076+s*.312],[side*.037,1.067,s*.251],.042)
    }
    ring(shoe,brass,0,1.148,.374,.251,.048,true)
    star(shoe,gold,0,1.148,.413,.227)
    const [x,y,z]=track(side>0?.666:PI-.666,-.336,.148)
    line(frame,iron,[x,y,z],[x,y-.522,z],.021)
    lantern(frame,x,y-1.316,z,.94)
    light(frame,x,y-.96,z+.066,0xffb56c,4.41,3.84)
  }
  const [mx,my,mz]=track(PI/2,0,.226)
  const crest=group(frame,mx,my,mz)
  for(const [r,m] of [[.386,brass],[.31,silver]])ring(crest,m,0,0,.046,r,.037,true)
  star(crest,gold,0,0,.073,.39)
  sphere(crest,starlight,0,0,.125,.112)
  // A tiered compass rose cut into a blue stone turntable.
  const cx=-.5,cz=-1.05, deck=.54
  const platform=group(scene,cx,0,cz)
  for(const [r,y] of [[3.53,.18],[3.235,.36],[2.942,.54]]){
    disc(platform,navy,y-.1,r,.191,88)
    disc(platform,darkstone,y-.147,r+.02,.041,88)
    ring(platform,brass,0,y-.029,0,r-.009,.027)
    ring(platform,gold,0,y-.003,0,r-.112,.012)
    for(let j=0;j<36;j++){
      const a=j*tau/36
      line(platform,black,[(r-.29)*sin(a),y-.003,-(r-.29)*cos(a)],
        [r*sin(a),y-.003,-r*cos(a)],.006,5)
    }
  }
  disc(platform,enamel,deck-.009,2.738,.021,92)
  for(const r of [1.02,1.29,2.21,2.32,2.62,2.697])ring(platform,brass,0,deck+.002,0,r,.012)
  for(let i=0;i<120;i++){
    const a=i*tau/120,major=i%5===0
    const g=polar(platform,2.48,a,deck+.005)
    box(g,major?gold:brass,0,0,0,major?.033:.018,.012,major?.218:.095)
    if(i%10===0)star(g,gold,0,.009,.526,.142).rotation.x=-PI/2
  }
  for(let i=0;i<16;i++){
    const g=polar(platform,0,i*tau/16,deck+.003)
    const len=i%2?1.53:2.153
    for(const s of [-1,1]){
      const f=new T.Shape([new T.Vector2(0,len),new T.Vector2(s*.267,.89),new T.Vector2(0,.92)])
      mesh(g,new T.ShapeGeometry(f),s>0?gold:copper).rotation.x=-PI/2
    }
  }
  for(const r of [3.737,3.876,6.756])ring(platform,brass,0,.003,0,r,.018)
  for(let i=0;i<36;i++){
    const g=polar(platform,3.803,i*tau/36,.008)
    sphere(g,gold,0,0,0,.032)
    if(i%3===0)star(g,brass,0,0,-.419,.217).rotation.x=-PI/2
  }

  // Equatorial mounting, setting circles and the large nested refractor.
  const bearing=1.14, inclination=.426, pivot=3.135
  const mount=group(platform);mount.rotation.y=bearing
  for(const [y,r,b,h,m] of [[.62,1.05,1.1,.16,iron],[.736,.993,1.02,.083,brass],
    [.874,.813,.959,.19,enamel],[.991,.864,.864,.057,gold],[1.148,.542,.789,.304,iron],
    [1.536,.45,.545,.513,enamel],[1.842,.591,.54,.138,brass],[1.986,.692,.583,.211,iron],
    [2.12,.739,.739,.079,brass]]){
    cylinder(mount,m,0,y,0,r,b,h,48)
  }
  for(let i=0;i<32;i++){
    const a=tau*i/32
    const g=polar(mount,.981,a,.811)
    box(g,brass,0,0,0,.097,.128,.11,.009)
    if(i%4===0){
      line(g,brass,[0,.154,.242],[0,.968,.519],.035)
      sphere(g,gold,0,-.105,-.052,.052)
    }
  }
  function spindle(parent,m,x,y,z,r,h){
    const o=cylinder(parent,m,x,y,z,r,r,h,40)
    o.rotation.z=PI/2
    return o
  }
  for(const s of [-1,1]){
    const x=s*.565
    box(mount,brass,x,2.56,0,.164,1.03,.38,.046)
    box(mount,enamel,x+s*.083,2.575,0,.04,.873,.242,.019)
    for(const d of [-1,1]){
      line(mount,brass,[s*.425,2.081,.469*d],[x,2.944,.16*d],.067)
      line(mount,gold,[s*.618,2.125,.142*d],[s*.618,2.889,.142*d],.024)
    }
    spindle(mount,iron,x,pivot,0,.323,.254)
    spindle(mount,gold,s*.713,pivot,0,.257,.049)
    spindle(mount,enamel,s*.748,pivot,0,.212,.036)
    spindle(mount,brass,s*.81,pivot,0,.094,.114)
    star(mount,gold,s*.777,pivot,0,.185).rotation.y=s*PI/2
    if(s<0){
      const gauge=group(mount,-.775,pivot,0)
      gauge.rotation.y=-PI/2
      ring(gauge,brass,0,0,0,.766,.06,true,PI).rotation.z=PI
      for(let j=0;j<=32;j++){
        const a=PI+j*PI/32
        box(gauge,gold,.765*cos(a),.765*sin(a),.063,.015,j%4?.036:.108,.014).rotation.z=a-PI/2
      }
      line(gauge,gold,[0,0,.092],[.33,-.684,.088],.027)
    }
  }
  const tube=new T.Group()
  tube.name='Observatory telescope'
  function tubeSection(p,m,z0,z1,r0,r1=r0){
    const o=cylinder(p,m,0,0,(z0+z1)/2,r1,r0,z1-z0,56)
    o.rotation.x=PI/2
    return o
  }
  // The narrow drawtube slides out of a flared collar only after the
  // telescope clears the observer's hat. Leave room beside it for the nose.
  const ocularLength=2.275
  const eyecup=tubeSection(tube,black,-ocularLength,-ocularLength+.085,.043,.046)
  const retracted=eyecup.position.z
  eyecup.userData.dynamic=true
  for(const [a,b,r,d,m] of [
    [-ocularLength+.007,-2.148,.054,.112,black],[-2.15,-1.92,.09,.118,brass],[-1.937,-1.69,.167,.175,enamel],
    [-1.73,-.97,.231,.264,brass],[-1.06,.364,.32,.365,enamel],[.338,1.62,.393,.439,brass],
    [1.603,2.571,.477,.502,enamel],[2.552,2.929,.512,.633,brass],[2.908,3.176,.635,.635,iron],
  ])tubeSection(tube,m,a,b,r,d)
  for(const [z,r,h] of [[-2.198,.117,.036],[-1.952,.155,.063],[-1.707,.255,.086],
    [-1.091,.309,.069],[-.979,.359,.09],[-.821,.35,.03],[-.254,.386,.085],[.233,.411,.086],
    [.394,.435,.102],[.542,.434,.032],[1.423,.471,.05],[1.585,.51,.119],[1.748,.501,.038],
    [2.41,.533,.051],[2.561,.551,.105],[2.906,.663,.069],[3.131,.687,.126]]){
    tubeSection(tube,brass,z-h/2,z+h/2,r)
    ring(tube,gold,0,0,z+h/2,r,.016,true)
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24
    const strip=group(tube);strip.rotation.z=a
    sphere(strip,gold,0,.64,3.188,.031)
    if(i%2===0){
      line(strip,brass,[0,.397,.483],[0,.441,1.503],.022)
      line(strip,gold,[0,.482,1.758],[0,.5,2.413],.012)
      const medal=star(strip,gold,0,.503,2.064,.141)
      medal.rotation.x=-PI/2
      sphere(strip,starlight,0,.526,2.064,.026)
    }
  }
  // Polished objective, with a cool reflection inside the metal hood.
  const lens=engraving(384,384,ctx=>{
    const g=ctx.createRadialGradient(244,117,12,192,192,206)
    for(const [k,c] of [[0,'#bcfaff'],[.14,'#4097bb'],[.52,'#163875'],[.85,'#031631'],[1,'#6196a7']])g.addColorStop(k,c)
    ctx.fillStyle=g;ctx.fillRect(0,0,384,384)
    ctx.strokeStyle='#bfe9ff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(192,192,162,3.7,5.19);ctx.stroke()
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(192,192,150,3.75,5.4);ctx.stroke()
  })
  const glass=new T.MeshStandardMaterial({map:lens,emissiveMap:lens,emissive:0x8fb9ff,emissiveIntensity:1.35,metalness:.32,roughness:.19})
  mesh(tube,new T.CircleGeometry(.58,56),glass,0,0,3.201)
  ring(tube,gold,0,0,3.203,.592,.023,true)
  // The finder is strapped to the top of the main barrel.
  const finder=group(tube,-.167,.513,-.19)
  tubeSection(finder,enamel,-.87,.523,.074,.097)
  for(const z of [-.84,-.544,.215,.56])tubeSection(finder,brass,z-.056,z+.056,z>0?.122:.097)
  for(const z of [-.54,.206])line(finder,brass,[0,-.233,z],[0,0,z],.038)
  dynamic(mount,tube,0,pivot,0)
  tube.rotation.x=-inclination
  // Work in the observer's frame, with the origin between the boots.
  const sight=vec(0,sin(inclination),cos(inclination))
  const ocular=vec(-.078,pivot-deck-ocularLength*sight.y,.414)
  const opticalDistance=ocularLength*sight.z+ocular.z
  const eyeOffset=vec(),inverseTorso=new T.Quaternion()
  const seats=[
    [cx-opticalDistance*sin(bearing)-ocular.x*cos(bearing),deck,cz-opticalDistance*cos(bearing)+ocular.x*sin(bearing),bearing],
    [-4.93,0,1.01,.274],
    [3.624,0,.178,1.244],
    [1.07,0,-5.353,1.203],
    [1.12,0,2.911,-.359],
  ]
  function station(i){
    const [x,y,z,a]=seats[i],g=group(scene,x,y,z)
    g.rotation.y=a
    return g
  }
  function wheel(p,x,y,z,r){
    const g=new T.Group()
    ring(g,brass,0,0,0,r,.022,true)
    for(let j=0;j<3;j++){
      const a=j*PI/3
      line(g,brass,[-r*cos(a),-r*sin(a),0],[r*cos(a),r*sin(a),0],.014)
    }
    line(g,gold,[0,0,-.052],[0,0,.052],.054)
    line(g,wood,[r,0,-.164],[r,0,.025],.027)
    sphere(g,brass,r,0,-.155,.031)
    return dynamic(p,g,x,y,z)
  }
  const observer=station(0)
  const focus=wheel(observer,-.211,1.284,.63,.117)
  line(observer,brass,[-.211,1.284,.63],[-.211,1.284,.773],.047)
  line(observer,brass,[-.211,1.284,.773],[-.077,1.748,.772],.039)
  line(observer,brass,[.213,1.214,.521],[.213,1.543,.521],.029)
  line(observer,brass,[.213,1.543,.521],[-.063,1.684,.621],.034)

  // A clockwork model of the system. Each orbit is a separately balanced
  // arm with its own period and counterweight, turning even in an empty room.
  const machinist=station(2)
  const solar=group(machinist,0,0,1.652)
  for(const [y,r,b,h,m] of [[.091,.842,.898,.182,darkstone],[.199,.742,.818,.051,gold],
    [.314,.502,.74,.224,enamel],[.532,.365,.495,.232,brass],[.694,.71,.367,.186,iron],
    [.828,.902,.79,.136,wood],[.924,.917,.923,.076,brass],[.998,.854,.857,.091,enamel]]){
    cylinder(solar,m,0,y,0,r,b,h,40)
  }
  for(let j=0;j<24;j++){
    const g=polar(solar,.863,j*tau/24,.967)
    box(g,gold,0,0,0,.039,.104,.033)
    if(j%4===0)sphere(g,brass,0,.091,0,.059)
  }
  const drive=wheel(machinist,0,1.034,.616,.201)
  line(machinist,brass,[0,1.034,.6],[0,1.034,1.671],.049)
  cylinder(solar,brass,0,1.543,0,.036,.089,1.084)
  const orbits=[]
  for(const [j,r] of [.471,.796,1.11,1.349].entries()){
    const h=1.699-j*.133
    const arm=new T.Group()
    disc(arm,j%2?enamel:gold,0,.114,.112,18)
    line(arm,brass,[-.29,0,0],[r,0,0],.022)
    sphere(arm,copper,-.292,0,0,.082)
    const rise=[.227,.669,.409,.899][j]
    line(arm,gold,[r,0,0],[r,rise,0],.014)
    sphere(arm,[copper,enamel,steel,brass][j],r,rise,0,[.081,.158,.126,.216][j])
    if(j===3)ring(arm,gold,r,rise,0,.32,.031).rotation.z=.37
    orbits.push(dynamic(solar,arm,0,h,0))
    ring(solar,brass,0,h,0,r,.01)
  }
  const sun=sphere(solar,flame,0,2.103,0,.238);sun.castShadow=false
  for(let j=0;j<3;j++){
    const orbit=ring(solar,gold,0,2.103,0,.307+j*.041,.01,true)
    orbit.rotation.set(.395*j,1.024*j,.22)
  }
  const armillary=group(solar,0,2.087,0)
  armillary.rotation.z=.39
  ring(armillary,brass,0,0,0,1.329,.032,true)
  ring(armillary,gold,0,0,0,1.404,.017,true)
  for(let i=0;i<48;i++){
    const a=i*tau/48
    line(armillary,brass,[1.331*cos(a),1.331*sin(a),0],[1.395*cos(a),1.395*sin(a),0],i%4?.009:.024)
  }
  light(solar,0,2.146,0,0xffa23a,8.2,4.6)

  // Reference library and rolling ladder in the west arcades.
  const covers=[0x963d35,0x215875,0x93572a,0x612c44,0x226150].map(c=>material(c))
  const seal=material(0xb73425,.47)
  const ink=material(0x112335,.18,.29)
  function folio(p,x,y,z,w,d,h,j){
    const g=group(p,x,y,z)
    g.rotation.y=(random()-.5)*.337
    box(g,paper,0,h*.5,0,w-.055,h-.024,d-.034)
    for(const yy of [.012,h-.012])box(g,covers[j%5],0,yy,0,w,.024,d)
    box(g,covers[j%5],0,h*.5,d/2,w,h,.039,.012)
    for(const s of [-1,1]){
      box(g,brass,s*w*.35,h*.5,d/2+.022,.024,h,.012)
      for(const f of [-1,1]){
        const u=s*(w/2-.019),v=f*(d/2-.019)
        box(g,gold,u-.027*s,h+.004,v,.096,.014,.034)
        box(g,gold,u,h+.004,v-.027*f,.034,.014,.096)
        sphere(g,brass,u,h+.008,v,.014)
      }
    }
    box(g,gold,0,h*.5,d/2+.024,w*.246,h*.45,.009)
    star(g,brass,0,h+.005,0,d*.321).rotation.x=-PI/2
    ring(g,gold,0,h+.006,0,d*.274,.005)
    return g
  }
  function scroll(p,x,y,z,length,r,yaw,color){
    const g=group(p,x,y,z)
    g.rotation.y=yaw
    const h=length/2
    line(g,paper,[-h,0,0],[h,0,0],r,16)
    for(const side of [-1,1]){
      const end=h*side
      line(g,wood,[end,0,0],[end*1.012,0,0],r*.66,14)
      line(g,leather[2],[end*1.012,0,0],[end*1.014,0,0],r*.44,14)
    }
    line(g,color,[-.047,0,0],[.047,0,0],r+.005,12)
    sphere(g,seal,0,r*.875,r*.49,.035)
    for(const s of [-1,1])
      line(g,color,[0,r*.81,r*.57],[s*.078,-.044,r*1.457],.013,5)
    return g
  }
  function inkwell(p,x,y,z,quill){
    const g=group(p,x,y,z)
    disc(g,brass,.019,.103,.038,12)
    cylinder(g,ink,0,.086,0,.091,.103,.112,8)
    cylinder(g,ink,0,.157,0,.056,.091,.05,8)
    disc(g,gold,.191,.064,.029,14)
    disc(g,black,.207,.045,.005,14)
    if(quill){
      line(g,brass,[0,.181,0],[-.176,.589,.066],.009)
      const plume=sphere(g,paper,-.152,.526,.056,.052)
      plume.scale.set(.047,.162,.013)
      plume.quaternion.setFromUnitVectors(vec(0,1,0),vec(-.176,.408,.066).normalize())
    }
  }
  function books(p,count,bays,passage=false){
    if(passage){
      for(const s of [-1,1])box(p,wood,s*1.55,count*.285,0,1.373,count*.57,.151)
      box(p,wood,0,2.956,0,1.76,.195,.151)
    }else box(p,wood,0,count*.285,0,4.37,count*.57,.151)
    for(let j=0;j<=count;j++){
      const y=.164+j*.566
      const split=passage&&j<5
      for(const x of split?[-1.554,1.554]:[0]){
        box(p,wood,x,y,.211,split?1.398:4.517,.098,.591,.016)
        box(p,brass,x,y+.034,.515,split?1.366:4.427,.018,.016)
      }
      if(j===count)continue
      for(let n=0;n<bays;n++){
        if(split&&n===1)continue
        const left=-2.15+n*4.3/bays+.088+(split&&n===2 ? .194 : 0)
        const end=left+4.3/bays-.168-(split ? .194 : 0)
        let x=left
        while(x<end-.092){
          const w=Math.min(.088+random()*.153,end-x),h=.286+random()*.18
          const z=.282+random()*.075
          box(p,leather[Math.floor(random()*5)],x+w/2,y+.056+h/2,z,w-.004,h,.284)
          for(const v of [.204,.782])box(p,brass,x+w/2,y+.056+h*v,z+.143,w*.882,.014,.011)
          if(random()>.58)box(p,paper,x+w/2,y+.056+h*.515,z+.143,w*.587,.051,.013)
          x+=w
        }
      }
    }
    for(let j=0;j<=bays;j++){
      const x=passage&&(j===1||j===2)?(j===1?-.904:.904):-2.15+j*4.3/bays,h=count*.566+.232
      box(p,wood,x,h/2,.281,.125,h,.531,.012)
      box(p,brass,x,h/2,.556,.026,h,.014)
      sphere(p,gold,x,h+.052,.273,.081)
    }
  }
  const library=polar(scene,apothem-.116,-bay)
  books(library,5,3)
  // An actual opening through the stacks. The servants' stair turns a
  // quarter circle behind the left jamb, hiding the start of the walk.
  const west=polar(scene,apothem-.349,-bay*2)
  books(west,5,3,true)
  // A shallow pent roof shelters the scrolls and the stair landing.
  box(west,black,0,1.59,-2.458,4.84,3.27,.23)
  box(west,darkstone,.997,1.63,-1.173,.321,3.29,2.426)
  box(west,darkstone,-2.369,1.63,-1.293,.214,3.29,2.541)
  box(west,gunmetal,-.591,3.281,-.848,3.744,.159,3.482,.035)
  for(const side of [-1,1]){
    const pitch=side*.286
    const slope=group(west,-.591+side*.928,3.668,-.848)
    slope.rotation.z=-pitch
    for(let j=0;j<6;j++)box(slope,j%2?enamel:gunmetal,0,0,(j-2.5)*.594,1.971,.104,.592,.011)
    for(let j=-3;j<=3;j++)box(slope,brass,0,.062,j*.594,1.969,.035,.047)
    box(west,brass,-.591+side*1.869,3.366,-.848,.052,.082,3.612)
  }
  line(west,copper,[-.591,3.979,-2.682],[-.591,3.979,.992],.061)
  for(const z of [-2.599,.913]){
    cylinder(west,brass,-.591,4.102,z,.032,.082,.294)
    sphere(west,gold,-.591,4.26,z,.071)
  }
  for(const [g,width] of [[west,4.722],[library,4.666]]){
    box(g,gunmetal,0,3.198,.231,width,.167,1.172,.025)
    box(g,brass,0,3.196,.818,width,.044,.042)
    for(let i=-3;i<=3;i++)box(g,brass,.678*i,3.285,.246,.039,.042,1.167)
  }
  // Carry the outboard stair on corbels. The side return is exposed
  // when looking across the clock bridge, so give it a lit lancet.
  const landing=group(west,-2.491,0,-1.208)
  landing.rotation.y=-PI/2
  for(const [y,w,d,h,m] of [[-.167,5.05,3.682,.342,darkstone],[-.373,4.958,3.572,.121,brass],[-.503,4.772,3.381,.175,navy]])
    box(west,m,0,y,-.896,w,h,d,.021)
  for(const x of [-2.18,0,2.18]){
    line(west,gunmetal,[x,-.438,-2.431],[x,-2.452,.653],.189)
    line(west,brass,[x,-.621,-2.431],[x,-2.592,.653],.051)
    box(west,navy,x,-1.613,.348,.413,2.412,.724,.024)
  }
  for(const side of [-1,1]){
    const x=side*1.107
    cylinder(landing,gunmetal,x,1.57,.065,.101,.155,3.197,8)
    for(const y of [.128,.615,2.638,3.134])cylinder(landing,brass,x,y,.065,.178,.178,.083,8)
    line(landing,brass,[.491*side,1.922,.06],[0,2.721,.06],.052)
  }
  for(const y of [.23,.616,3.143])box(landing,copper,0,y,.032,2.54,.092,.104)
  box(landing,iron,0,1.58,.047,.978,1.681,.103,.028)
  for(const s of [-1,1]){
    box(landing,flame,s*.162,1.703,.113,.251,1.054,.042)
    for(const y of [1.419,1.89])box(landing,brass,s*.162,y,.147,.317,.049,.031)
  }
  box(landing,brass,0,1.102,.161,1.093,.105,.304,.014)
  light(landing,0,1.677,.68,0xffaa60,3.36,2.55)
  for(const s of [-1,1]){
    for(let j=0;j<5;j++)stone(west,navy,s*.867,j*.39+.195,.349,.195,.387,.511)
    box(west,trim,s*.866,1.938,.341,.27,.102,.603)
  }
  for(let i=0;i<11;i++){
    const path=new T.Shape(),a=i*PI/11+.005,b=(i+1)*PI/11-.005
    path.absarc(0,0,.778,a,b,false)
    path.absarc(0,0,i===5?.966:.933,b,a,true)
    path.closePath()
    mesh(west,new T.ExtrudeGeometry(path,{depth:.516,bevelEnabled:false,curveSegments:10}),
      i===5?trim:navy,0,1.96,.098)
  }
  ring(west,brass,0,1.961,.608,.802,.021,true,PI)
  const toWorld=(p,x,y,z)=>vec(x,y,z).applyQuaternion(p.quaternion).add(p.position).toArray()
  const stair=[]
  for(let i=0;i<4;i++){
    const z=.365-i*.302,y=.166*(i+1)
    box(west,darkstone,0,y-.1,z,1.61,.2,.302,.008)
    stair.push(toWorld(west,0,y,z))
  }
  const turn=-.692, r=.838
  for(let i=0;i<4;i++){
    const a=i*PI/8,b=a+PI/8,m=(a+b)/2,y=.166*(i+5)
    const s=new T.Shape()
    s.absarc(0,0,1.654,a,b,false);s.absarc(0,0,.022,b,a,true);s.closePath()
    mesh(west,new T.ExtrudeGeometry(s,{depth:.202,bevelEnabled:false,curveSegments:14}),
      darkstone,-r,y-.202,turn).rotation.x=-PI/2
    stair.push(toWorld(west,r*(cos(m)-1),y,turn-r*sin(m)))
  }
  box(west,navy,-1.588,1.228,-1.528,1.5,.2,1.651)
  stair.push(toWorld(west,-1.638,1.328,-1.528))
  stair.reverse()
  stair.push(toWorld(west,0,0,.682),toWorld(west,0,0,1.685))
  lantern(west,-1.124,1.996,.702,.705)
  box(west,brass,-1.124,1.957,.635,.362,.083,.47)
  light(west,-.74,2.283,.775,0xff9241,3.4,3.15)
  const ladder=group(library,-.687,.048,1.142)
  ladder.rotation.x=-.167
  for(const s of [-1,1]){
    box(ladder,wood,s*.326,1.656,0,.095,3.317,.126,.013)
    for(const y of [.094,2.946])box(ladder,brass,s*.326,y,0,.109,.143,.132,.009)
    spindle(ladder,iron,s*.329,.008,0,.082,.101)
  }
  for(let j=0;j<10;j++)box(ladder,wood,0,.183+j*.304,0,.684,.058,.119,.009)
  for(let j=0;j<4;j++)folio(library,1.274,.014+j*.131,.933,.734,.479,.131,j)
  // A copper map case beside the ladder, and a second stack left open
  // for the cartographer to consult on the way down from the dais.
  const caseStand=group(library,-1.496,0,1.036)
  cylinder(caseStand,wood,0,.326,0,.292,.242,.652,14)
  for(const y of [.047,.514,.662])disc(caseStand,copper,y,.263+y*.078,.057,14)
  for(let j=0;j<5;j++){
    const a=tau*j/5,r=.157
    const roll=scroll(caseStand,r*cos(a),.752+.069*sin(j*2.3),r*sin(a),1.105+.128*cos(2*j),.076,a,covers[j])
    roll.rotation.order='YXZ'
    roll.rotation.z=1.365+.064*cos(a)
  }
  for(let j=0;j<3;j++)folio(library,-2.081,.007+j*.157,1.605,.686-j*.053,.448,.157,4-j)
  const references=group(scene,-2.367,0,3.459)
  references.rotation.y=-.263
  folio(references,0,.006,0,.836,.57,.163,2)
  folio(references,.038,.169,-.019,.752,.517,.138,4)
  folio(references,-.032,.307,.006,.682,.457,.134,0)
  scroll(references,.028,.516,-.028,.744,.074,.22,covers[1])
  scroll(references,.788,.091,-.158,.736,.084,-.63,seal)
  scroll(references,.667,.076,.05,.643,.069,-.531,covers[4])
  kit.shadow(.295,0,0,2.381,1.163,references)
  kit.shadow(0,0,0,1.375,1.12,caseStand)

  function lantern(p,x,y,z,scale=1) {
    const g=group(p,x,y,z)
    g.scale.setScalar(scale)
    for(const [a,r,b,h,m] of [[.039,.19,.206,.076,iron],[.093,.164,.192,.039,brass],
      [.298,.126,.136,.403,flame],[.527,.197,.18,.064,brass],[.619,.067,.204,.143,iron],
      [.711,.051,.067,.053,brass]]){
      const o=cylinder(g,m,0,a,0,r,b,h,8)
      if(m===flame)o.castShadow=false
    }
    for(let i=0;i<6;i++){
      const a=i*PI/3
      cylinder(g,iron,.151*sin(a),.31,.151*cos(a),.015,.019,.447,6)
    }
    ring(g,brass,0,.799,0,.075,.015,true)
  }
  function candles(p,x,y,z){
    for(let j=0;j<3;j++){
      const h=.206+random()*.235
      const g=group(p,x+.122*j,y,z+.082*(j%2))
      disc(g,brass,.013,.081,.029,14)
      disc(g,wax,h/2+.017,.051,h,12)
      const tip=sphere(g,flame,0,h+.079,0,.027)
      tip.scale.y=.078;tip.castShadow=false
    }
  }
  function desk(p,w,d,top=.9){
    for(let j=0;j<4;j++)
      box(p,wood,0,top-.063,(j-1.5)*d/4,w,.126,d/4-.005,.012)
    for(const s of [-1,1]){
      const x=s*(w/2-.147)
      box(p,wood,x,top-.164,0,.183,.151,d,.016)
      box(p,wood,0,top-.191,s*(d/2-.168),w-.256,.183,.105,.011)
      box(p,brass,0,top-.075,s*d/2,w,.023,.016)
      for(const f of [-1,1]){
        const z=f*(d/2-.16)
        box(p,wood,x,(top-.19)/2,z,.147,top-.19,.151,.017)
        for(const y of [.071,top-.29])box(p,brass,x,y,z,.16,.085,.157,.009)
        line(p,wood,[x,.294,z],[x-s*.305,top-.178,z],.055)
      }
    }
  }
  function map(p,x,y,z,w,d){
    mesh(p,new T.PlaneGeometry(w,d),atlas,x,y,z).rotation.x=-PI/2
    for(const s of [-1,1]){
      line(p,paper,[x+s*w/2,y+.054,z-d/2],[x+s*w/2,y+.054,z+d/2],.058,20)
      line(p,brass,[x+s*w/2,y+.054,z-d/2-.063],[x+s*w/2,y+.054,z+d/2+.063],.031,12)
    }
  }
  const scribe=station(1), drafting=group(scribe,0,0,.971)
  desk(drafting,2.896,1.207)
  map(drafting,-.07,.911,-.043,1.733,1.044)
  lantern(drafting,-1.224,.907,.258,.9)
  for(let j=0;j<3;j++)folio(drafting,1.103,.906+j*.11,.147,.493,.394,.11,j)
  inkwell(drafting,-1.141,.905,-.219,false)
  light(drafting,-1.122,1.412,.247,0xffa24b,7.7,4.7)
  const recorder=station(4), record=group(recorder,0,0,.933)
  desk(record,2.46,.989)
  const open=group(record,0,.903,0)
  for(const s of [-1,1]){
    const page=group(open,s*.315,.047,0)
    page.rotation.z=s*.066
    box(page,leather[2],0,0,0,.644,.053,.804,.01)
    box(page,paper,0,.056,0,.609,.079,.761,.012)
    for(let j=0;j<19;j++){
      if(s===1 && j<10)continue
      box(page,leather[2],0,.097,-.307+j*.033,.452+random()*.069,.003,.008)
    }
    if(s===1){
      ring(page,copper,0,.1,-.148,.145,.008)
      star(page,leather[0],0,.104,-.148,.127).rotation.x=-PI/2
    }
  }
  candles(record,-1.148,.923,.115)
  inkwell(record,-.823,.91,-.212,true)
  for(let j=0;j<2;j++)folio(record,.926,.911+j*.122,.086,.488,.537,.122,4-j)
  light(record,-.944,1.423,.224,0xff9a40,6.2,4.47)

  // Calibrating an astrolabe on the north parapet.
  const surveyor=station(3)
  const north=group(surveyor,0,0,.879)
  desk(north,1.983,.953)
  for (const [p,w,d] of [[solar,2.86,2.86],[drafting,3.97,2.51],[record,3.45,2.36],[north,2.67,2.1]])
    kit.shadow(0,0,0,w,d,p)
  kit.shadow(0,deck,0,3.675,3.675,platform)
  const dial=group(north,0,1.366,-.173)
  line(north,brass,[0,.91,-.173],[0,1.37,-.173],.042)
  for(const r of [.371,.432])ring(dial,gold,0,0,0,r,.024,true)
  for(let j=0;j<24;j++){
    const a=tau*j/24
    line(dial,brass,[.354*sin(a),.354*cos(a),0],[.433*sin(a),.433*cos(a),0],.009)
  }
  ring(dial,brass,.053,.097,0,.241,.017,true)
  star(dial,gold,0,0,-.016,.231)
  const alidade=new T.Group()
  line(alidade,brass,[-.371,0,0],[.371,0,0],.025)
  for(const s of [-1,1])line(alidade,iron,[s*.298,0,0],[s*.298,0,-.148],.027)
  dynamic(dial,alidade,0,0,-.034)
  lantern(north,.678,.91,.131,.846)
  light(north,.692,1.433,.099,0xffad50,6.1,4.37)

  lantern(library,1.649,3.302,.309,.914)
  lantern(library,.82,0,.849)
  light(library,.722,.881,1.505,0xff9844,9.8,5.8)
  light(library,1.681,3.553,.716,0xffaa4c,7.15,4.878)
  const fire=group(platform,.375,deck,2.427)
  lantern(fire,0,0,0,.941)
  light(fire,0,.531,0,0xffa34a,7.35,4.555)
  light(mount,-.744,2.64,-1.825,0xffc277,4.59,3.923)
  // Directional moonlight makes long thin arch shadows across the dais.
  scene.add(new T.HemisphereLight(0xaabfff,0x776079,.43))
  const moon=new T.DirectionalLight(0xa4c7ff,2.72)
  moon.position.set(6.4,6.2,-10.83)
  moon.castShadow=true
  moon.shadow.mapSize.set(2048,2048)
  Object.assign(moon.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:.2,far:32})
  moon.shadow.normalBias=.011;moon.shadow.bias=-.00019
  scene.add(moon,moon.target)
  const fill=new T.DirectionalLight(0x94b7ff,.71)
  fill.position.set(-6,6,5);scene.add(fill)
  scene.environmentIntensity=.37
  if(scene.fog)scene.fog.color.set(0x1b2859)

  const motes=new T.BufferGeometry(), positions=[]
  for(let j=0;j<256;j++)positions.push(random()*14-7,random()*5,random()*10-6.4)
  motes.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xc3deff,size:.016,blending:T.AdditiveBlending,
    transparent:true,opacity:.54,depthWrite:false}))
  scene.add(stars)
  // Dust catches a narrow shaft at the open steel span, attenuated
  // at the edges of the arch and where the light meets the platform.
  const beam=new T.PlaneGeometry(1,1)
  const {position,uv:texel}=beam.attributes
  for(let j=0;j<position.count;j++){
    const q=texel.getY(j)
    position.setXYZ(j,1.328+3.824*q+(texel.getX(j)-.5)*(3.7-1.234*q),.03+4.06*q,.061-5.769*q)
  }
  const haze=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;
      void main(){
        float feather=smoothstep(.0,.29,min(v.x,1.-v.x))*smoothstep(.0,.25,min(v.y,1.-v.y));
        float bands=.74+.17*sin(v.x*23.)+.09*sin(v.x*41.);
        gl_FragColor=vec4(.39,.61,1.,feather*bands*.082);
      }`
  })
  const shaft=mesh(scene,beam,haze)
  shaft.castShadow=shaft.receiveShadow=false
  const drift=[]
  for(let j=0;j<92;j++){
    const q=random()
    drift.push(1.328+3.824*q+(random()-.5)*2.421,.03+4.06*q,.061-5.769*q+(random()-.5)*.805)
  }
  const pollen=new T.BufferGeometry()
  pollen.setAttribute('position',new T.Float32BufferAttribute(drift,3))
  const glints=new T.Points(pollen,new T.PointsMaterial({color:0xb3d9ff,size:.023,
    transparent:true,opacity:.59,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(glints)

  // Sample each tread along a radial line. The front arc leaves an aisle
  // between the telescope's pedestal and the lantern on the brass dial.
  function climb(x,z){
    const d=Math.hypot(x,z)
    return [[3.719,0],[3.384,.18],[3.091,.36],[2.79,deck]]
      .map(([r,y])=>[cx+r*x/d,y,cz+r*z/d])
  }
  const across=[[-4.82,0,-1.027],[-4.378,0,-.051],...climb(-.909,.417),
    [-2.195,deck,.411],[-1.172,deck,.629],[.466,deck,.639]]
  const routes=[
    [[-4.803,0,-2.365],...climb(seats[0][0]-cx,seats[0][2]-cz)],
    [[-5.153,0,-.764],[-5.044,0,.369]],
    [...across,[1.42,deck,.395],...climb(.913,.408).reverse()],
    [[-4.413,0,-2.656],[-3.505,0,-3.789],[-2.341,0,-4.837],[-1.166,0,-5.325]],
    [...across,...climb(.531,.848).reverse(),[1.428,0,2.544]],
  ].map((path,i)=>[...stair,...path,seats[i].slice(0,3)])
  function roost(x,y,z,yaw){
    const p=group(scene,x,y,z)
    p.rotation.y=yaw
    disc(p,brass,.046,.173,.092,12)
    cylinder(p,wood,0,.604,0,.041,.073,1.082,10)
    disc(p,brass,1.066,.079,.086,10)
    line(p,wood,[-.267,1.152,0],[.267,1.152,0],.052,12)
    for(const s of [-1,1])sphere(p,gold,s*.266,1.152,0,.071)
    return [x,y+1.204,z,yaw]
  }
  function tablePerch(p,x,y,z,yaw){
    p.updateWorldMatrix(true,false)
    return [...vec(x,y,z).applyMatrix4(p.matrixWorld).toArray(),yaw]
  }
  const perches=[
    roost(-1.986,deck,-.708,-.566),
    tablePerch(drafting,1.103,1.255,.147,-.651),
    roost(4.41,0,2.485,-.524),
    tablePerch(north,-.739,.9,.197,-.349),
    tablePerch(record,.926,1.174,.086,-.616),
  ]

  function equip(i,{tool}) {
    if(i!==1&&i!==4)return
    // The sharp nib is the local origin. Tilt the feather back over the hand.
    line(tool,iron,[0,0,0],[-.041,.087,-.036],.012)
    line(tool,brass,[-.041,.087,-.036],[-.293,.618,-.257],.013)
    const feather=sphere(tool,i===1?paper:enamel,-.246,.519,-.215,.06)
    feather.scale.set(.057,.223,.026)
    feather.quaternion.setFromUnitVectors(vec(0,1,0),vec(-.29,.62,-.257).normalize())
  }
  const focusAngle=t=>.96*sin(t*1.43)-.19
  const crankAngle=t=>t*2.12
  const dialAngle=t=>.545*sin(t*1.3)
  function rest(i,t,{root,head,torso}){
    if(i!==0)return
    // Lean back as the eyecup withdraws, blending into the ordinary
    // walking pose over the first half metre away from the instrument.
    const [x,,z]=seats[0]
    const near=Math.max(0,1-2*Math.hypot(root.position.x-x,root.position.z-z))
    torso.rotation.x-=.19*near
    head.rotation.x-=.21*near
  }
  function pose(i,t,{right,left,head,rightEye,torso,tool,grip,flat}){
    torso.rotation.set(.231,0,0)
    head.rotation.set(.122,.058*sin(t*1.35),0)
    if(i===0){
      // Align one eye with the ocular while adjusting the fine focus.
      torso.rotation.x=.135
      head.rotation.set(-inclination-.135,0,.026*sin(t))
      // Keep the eye steady as the chest breathes and the head rolls.
      // The brim projects .15 m beyond the eye in the unscaled sculpt.
      eyeOffset.copy(rightEye).multiply(head.scale).applyQuaternion(head.quaternion)
      head.position.copy(ocular).addScaledVector(sight,-(.15*head.scale.z+.014))
        .sub(torso.position).applyQuaternion(inverseTorso.copy(torso.quaternion).invert()).sub(eyeOffset)
      const a=focusAngle(t)
      right.position.set(-.211+.117*cos(a),1.284+.117*sin(a),.519)
      grip(right,0,0,1,.027)
      left.position.set(.213,1.341,.521)
      grip(left,0,1,0,.029)
    }else if(i===1||i===4){
      torso.rotation.x=.309+.034*sin(t*2.1)
      head.rotation.x=.149+.047*sin(t*3)
      const x=-.154+.116*sin(t*1.4)+.016*sin(17*t)
      const z=.82+.081*sin(t*1.73)+.014*cos(12*t)
      const y=i===1?.917:1.043-.066*x
      tool.position.set(x,y,z)
      right.position.set(x-.09,y+.19,z-.079)
      grip(right,-.293,.618,-.257,.013)
      // Keep the other palm on the chart or on the sloping right page.
      left.position.set(.294,i===1?.953:1.086,.677)
      flat(left)
      left.rotation.set(-PI/2,0,PI/2+(i===1?0:.066),'ZXY')
    }else if(i===2){
      const a=crankAngle(t)
      torso.rotation.y=.192*sin(a)
      head.rotation.x=-.319+.081*cos(.853*t)
      right.position.set(.201*cos(a),1.034+.201*sin(a),.514)
      grip(right,0,0,1,.027)
      left.position.set(.265,1.086,.877)
      flat(left)
      left.rotation.set(-PI/2,0,PI/2,'ZXY')
    }else{
      const a=dialAngle(t)
      head.rotation.set(-.062,.083*cos(t),a*.218)
      right.position.set(-.298*cos(a),1.366-.298*sin(a),.575)
      left.position.set(.298*cos(a),1.366+.298*sin(a),.575)
      grip(right,0,0,1,.027)
      grip(left,0,0,1,.027)
    }
  }
  function update(t,active,snap=false){
    const elevation=observe(t,!!active[0],snap)
    tube.rotation.x=-.162-elevation*(inclination-.162)
    const travel=Math.max(0,(elevation-.92)/.08)
    eyecup.position.z=retracted-.05*travel*travel*(3-2*travel)
    focus.rotation.z=active[0]?focusAngle(t):0
    drive.rotation.z=active[2]?crankAngle(t):.469
    alidade.rotation.z=active[3]?dialAngle(t):-.328
    orbits.forEach((arm,j)=>{arm.rotation.y=j*1.94+t*(.637/(j+1))})
    stars.position.set(.16*cos(.453*t),.104*sin(t*.336),.149*sin(.47*t))
    glints.position.set(.185*sin(.463*t),.122*sin(.352*t),.135*cos(.402*t))
    flame.emissiveIntensity=4.53+.38*sin(7*t)+.26*cos(14.3*t)
  }
  return {turnScale:.74,seats,routes,perches,pose,rest,equip,update,target:[-.097,3.54,-.126],minHalfFov:.294,azimuth:-.122,elevation:.322,
    distance:22.46,exposure:1.038}
}
