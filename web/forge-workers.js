import {sculptGnome} from './gnome-head.js'

// A worn, mottled finish for the leather and cloth. Reuse one repeat tile
// across all articulated parts. Its coordinates live in the bind pose.
let wearMap
function weathering(T) {
  if (wearMap) return wearMap
  const width = 128, data = new Uint8Array(width * width * 4)
  let seed = 711
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const values = Float32Array.from({length: width * width}, () => rand() - .5)
  function noise(x, y, scale) {
    const i = Math.floor(x/scale), j = Math.floor(y/scale)
    const n = width / scale, fx = x/scale-i, fy = y/scale-j
    const row = y => values[y%n*width+i]*(1-fx) + values[y%n*width+(i+1)%n]*fx
    return row(j)*(1-fy)+row(j+1)*fy
  }
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const luma = Math.min(255, 226 + noise(x,y,16)*44 + noise(x,y,8)*32 + noise(x,y,2)*58 + noise(x,y,1)*71)
    data.set([luma,luma,luma,255], (y*width+x)*4)
  }
  wearMap = new T.DataTexture(data, width, width)
  wearMap.wrapS = wearMap.wrapT = T.RepeatWrapping
  wearMap.magFilter = T.LinearFilter
  wearMap.minFilter = T.LinearMipmapLinearFilter
  wearMap.generateMipmaps = true
  wearMap.needsUpdate = true
  return wearMap
}

// The local origin is between the boots. +Z points at the workstation.
// Each rigid part owns one indexed mesh per finish, including small details.
export function createRoomWorker(T, slot, room = {}) {
  const { sin, cos, PI } = Math
  const v = (...args) => new T.Vector3(...args)
  const up = v(0, 1, 0)
  const root = new T.Group()
  const joint = (parent = root) => {
    const g = new T.Group()
    parent.add(g)
    return g
  }
  const torso = joint(), head = joint(torso), tool = joint(), hammer = joint()
  // Teal and copper keep the same provider colours as the paintings.
  // Each pair has its own felt, thread, hair, whiskers, skin, blush and glass.
  const outfits = [
    [0x197585,0x86b7a1,0xb6a28b,0xfff5df,0xf5b17f,0xf18a65,0x4598ac],
    [0xc05522,0xefad53,0x923512,0xffae54,0xf4af80,0xef8061,0x60849f],
    [0x20657c,0x7db5bd,0x958071,0xf6dbc0,0xc47b56,0xd06d4c,0x899ebe],
    [0xb8441d,0xe9974a,0x7b2b12,0xf4944d,0xcc7a51,0xd46548,0x62a88f],
    [0x22756c,0x9fc3aa,0xb7ac9e,0xfff5e6,0xe49e6b,0xec815e,0x5a98bb],
    [0xdd7324,0xffcc75,0xaa4118,0xffc381,0xeda979,0xed7f5b,0x9285af]
  ]
  for (const colors of outfits)
    colors.push(new T.Color(colors[2]).lerp(new T.Color(colors[3]),.36).getHex())
  const [hood, piping, beard, strand, skin, blush, lens, midtone] = outfits[slot]
  // Preserve identity when the same worker climbs the stairs, crosses
  // the bridge and takes up a different station's tools. Only re-tint
  // the affected vertex ranges when a rig changes hands.
  let look = slot, glassHue
  const wardrobe = []
  function dress(identity,provider,lensHue) {
    const index = Math.abs(identity)%outfits.length
    const next = provider==='Codex'?index-index%2:provider==='Claude Code'?index-index%2+1:index
    if (look === next && glassHue === lensHue) return
    for (const {attribute,start,dye,wear} of wardrobe) {
      tint.setHex(outfits[next][dye])
      // Tint the smoked glass with the same session colour as the journal.
      if (dye === 6 && lensHue) tint.multiplyScalar(.26).add(glass.set(lensHue).multiplyScalar(.32))
      for (let j = 0; j < wear.length; j++)
        attribute.setXYZ(start+j, tint.r*wear[j], tint.g*wear[j], tint.b*wear[j])
      attribute.needsUpdate = true
    }
    look = next
    glassHue = lensHue
  }
  const leather = 0x623a28, dark = 0x301f1a, edging = 0x99603b, linen = 0xd3b697
  const brass = 0xf2b754, iron = 0x514c4a, steel = 0xc9bfaa, hot = 0xff962c
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, map: weathering(T),
    bumpMap: wearMap, bumpScale: .004 })
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .48, roughness: .34 })
  const portrait = new T.MeshStandardMaterial({vertexColors:true,roughness:.63})
  // A warm reflected fill in the shadows keeps cheeks and eyelids visible
  // under the brim. Cool grazing light separates tufts of hair from leather.
  for(const m of [matte,metal,portrait]){
    m.onBeforeCompile=shader=>{
      const face=m===portrait
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
        outgoingLight += diffuseColor.rgb * (vec3(${face?'0.27,0.19,0.16':'0.137,0.133,0.14'}) +
          edge*vec3(${face?'0.5,0.21,0.16':'0.26,0.35,0.48'}));
        // Retain detail when the work light is just below the beard.
        float peak = max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
        outgoingLight /= 1.0 + 0.17*max(0.0,peak-0.66);
        #include <opaque_fragment>
      `)
    }
    m.customProgramCacheKey=()=>m===portrait?'gnome-skin':'gnome-gear'
  }
  const heat = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xff5c09, emissiveIntensity: 2.6 })
  const batches = new Map()
  const ball = new T.SphereGeometry(1, 10, 7), block = new T.BoxGeometry()
  const rod = new T.CylinderGeometry(1, 1, 1, 8)
  const scratch = v(), normal = v(), tint = new T.Color(), glass = new T.Color()
  let seed = 7621 + slot
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  function add(bone, color, shape, at, size, rotation) {
    const finish = color === hot ? heat : [brass, iron, steel,lens].includes(color) ? metal :
      color===skin||color===blush ? portrait : matte
    if (!batches.has(bone)) batches.set(bone, new Map())
    const batch = batches.get(bone)
    if (!batch.has(finish)) batch.set(finish, { p: [], n: [], c: [], i: [], uv: [], dyes: [] })
    const { p, n, c, i, uv } = batch.get(finish)
    const start = p.length / 3
    tint.setHex(color)
    const { position, normal: normals, shade, flow } = shape.attributes
    const dye = outfits[slot].indexOf(color)
    const shades = dye < 0 ? null : new Float32Array(position.count)
    if (shades) batch.get(finish).dyes.push({start,dye,wear:shades})
    for (let k = 0; k < position.count; k++) {
      scratch.fromBufferAttribute(position, k)
      normal.fromBufferAttribute(normals, k)
      if (size) {
        scratch.multiply(size)
        normal.divide(size).normalize()
      }
      if (rotation) {
        scratch.applyQuaternion(rotation)
        normal.applyQuaternion(rotation)
      }
      if (at) scratch.add(at)
      p.push(scratch.x, scratch.y, scratch.z)
      if (flow) uv.push(flow.getX(k),flow.getY(k))
      else if (finish === matte) uv.push(1.6*scratch.x + scratch.z, 1.6*scratch.y - scratch.z)
      n.push(normal.x, normal.y, normal.z)
      const wear = (finish===portrait ? .98+rand()*.04 : .91+rand()*.17) * (shade ? shade.getX(k) : 1)
      if (shades) shades[k] = wear
      c.push(tint.r * wear, tint.g * wear, tint.b * wear)
    }
    for (const j of shape.index.array) i.push(start + j)
  }
  function oval(b, color, at, radii, roll = 0) {
    add(b, color, ball, v(...at), v(...radii), roll && new T.Quaternion().setFromAxisAngle(v(0, 0, 1), roll))
  }
  function box(b, color, at, size, yaw = 0) {
    add(b, color, block, v(...at), v(...size), yaw && new T.Quaternion().setFromAxisAngle(up, yaw))
  }
  function bar(b, color, a, z, r) {
    const delta = v(...z).sub(v(...a))
    add(b, color, rod, v(...a).lerp(v(...z), .5), v(r, delta.length(), r),
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()))
  }
  function ring(b, color, at, radius, wire, vertical = false) {
    add(b, color, new T.TorusGeometry(radius, wire, 6, 18), v(...at), null,
      vertical ? null : new T.Quaternion().setFromAxisAngle(v(1, 0, 0), PI / 2))
  }
  // Tailor an elliptical surface through variable cross sections. Each row
  // gives height, radii, forward and lateral offsets, and recessed shading.
  function loft(b, color, rows, sides = 14, folds = 0) {
    const positions = [], shades = [], indices = []
    rows.forEach(([y, rx, rz = rx, z = 0, x = 0, shade = 1], j) => {
      for (let k = 0; k < sides; k++) {
        const a = k * 2 * PI / sides
        const crease = sin(a * 5 + y * 4) + .55 * sin(a * 9 - y * 6)
        const s = 1 + folds * crease
        positions.push(x + sin(a) * rx * s, y, z + cos(a) * rz * s)
        shades.push(shade * (1 + folds * crease * 4))
        if (!j) continue
        const cur = j * sides + k, next = j * sides + (k + 1) % sides
        indices.push(cur - sides, next - sides, cur, next - sides, next, cur)
      }
    })
    const top = (rows.length - 1) * sides
    for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, top, top + i, top + i + 1)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('shade', new T.Float32BufferAttribute(shades, 1))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(b, color, g)
  }
  function finishBatches() {
    for (const [bone, batch] of batches) for (const [mat, {p, n, c, i, uv, dyes}] of batch) {
      const g = new T.BufferGeometry()
      for (const [name, data] of [['position', p], ['normal', n], ['color', c]])
        g.setAttribute(name, new T.Float32BufferAttribute(data, 3))
      for (const entry of dyes) wardrobe.push({...entry,attribute:g.attributes.color})
      if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(i)
      const mesh = new T.Mesh(g, mat)
      mesh.castShadow = mesh.receiveShadow = true
      bone.add(mesh)
    }
    batches.clear()
  }

  // Boot welts, turned-down cuffs, wool breeches and split stance.
  // Small fittings share the existing cloth and metal batches. Open ends
  // on the stitches are buried in the leather at both ends of each seam.
  const chestnut = 0x905132, saddle = 0xb97441, welt = 0xce925e
  const tack = new T.SphereGeometry(1, 5, 3)
  const thread = new T.CylinderGeometry(1, 1, 1, 5, 1, true)
  function stud(b, color, at, r) {
    add(b, color, tack, v(...at), v(r,r,r))
  }
  function stitch(b, color, a, z, r) {
    const d = v(...z).sub(v(...a))
    add(b, color, thread, v(...a).lerp(v(...z),.5), v(r,d.length(),r),
      new T.Quaternion().setFromUnitVectors(up,d.normalize()))
  }
  function eyelet(b, at, radius, wire, rotation) {
    add(b, brass, new T.TorusGeometry(radius,wire,4,12), v(...at), null, rotation)
  }
  const limbs = [-1, 1].map(side => {
    const leg = joint(), upper = joint(), lower = joint(), hand = joint()
    const stagger = slot === 2 || slot === 1 || slot === 4 ? .175 : .075
    leg.rotation.y = side * .19
    // A separate heel and a raised toe break the shadow under the instep.
    loft(leg, dark, [[.003,.114,.088,-.079],[.065,.123,.093,-.072]], 10)
    loft(leg, 0x32221c, [[.007,.133,.145,.142],[.028,.149,.161,.142],
      [.039,.151,.234,.067],[.059,.149,.234,.064]], 16)
    loft(leg, edging, [[.043,.151,.237,.067],[.055,.155,.238,.068],
      [.07,.148,.23,.066]], 16)
    loft(leg, 0x77402a, [[.056,.148,.229,.065],[.104,.146,.223,.061],
      [.147,.135,.204,.055],[.176,.117,.164,.024,0,.86],[.196,.115,.135,.008],
      [.221,.127,.129,-.009],[.242,.115,.124,-.013,0,.54],
      [.277,.126,.138,-.01],[.34,.121,.131,-.009]], 16, .019)
    loft(leg, 0x925536, [[.066,.14,.129,.165],[.092,.146,.135,.164],
      [.135,.134,.125,.163],[.171,.097,.091,.163],[.184,.049,.055,.162]], 14)
    for (const k of [-1,1]) {
      stitch(leg, edging, [k*.126,.08,.094], [k*.095,.155,.121], .008)
      stitch(leg, edging, [k*.095,.155,.121], [0,.186,.134], .008)
    }
    loft(leg, dark, [[.218,.128,.141,-.009],[.238,.139,.148,-.009],
      [.304,.135,.145,-.009],[.318,.128,.136,-.009]], 14)
    loft(leg, leather, [[.236,.142,.15,-.009],[.295,.142,.151,-.009]], 14)
    // The buckle sits on the outside of the boot, visible in profile.
    const angle = side*.57
    const gilt = 0xf4b453
    box(leg, gilt, [side*.077,.266,.12], [.126,.075,.022], angle)
    box(leg, dark, [side*.085,.266,.132], [.088,.044,.015], angle)
    box(leg, gilt, [side*.102,.266,.133], [.058,.013,.014], angle)
    stud(leg, gilt, [-side*.049,.265,.134], .012)
    loft(leg, 0x45503b, [[.302,.119,.117],[.344,.148,.157,.012],[.368,.134,.151,.02,0,.53],
      [.402,.166,.173,.022],[.442,.176,.177,.021],[.498,.153,.164,.03-side*stagger*.25,0,.83],
      [.56,.173,.182,.015-side*stagger*.38,-side*.02],[.77,.183,.177,-side*stagger*.75,-side*.075],
      [.84,.137,.15,-side*stagger,-side*.079]], 16, .056)
    loft(leg, hood, [[.311,.13,.133],[.321,.14,.143],[.352,.149,.154,.015],
      [.36,.138,.151,.019]], 14, .034)
    loft(leg, piping, [[.315,.137,.14],[.324,.144,.146]], 14)

    // Both arm segments run from zero to .35 along local +Y. The solver below
    // chooses the elbow plane from the working hand, also during the backswing.
    loft(upper, linen, [[-.096,.053],[0,.137],[.047,.151],[.084,.129,.126,.005,0,.61],
      [.111,.143,.137,-.004],[.155,.137],[.181,.114,.122,0,0,.52],
      [.202,.134,.133,.004],[.246,.121],[.272,.112,.119,0,0,.61],
      [.318,.117],[.369,.09],[.387,.057]], 16, .059)
    loft(upper, 0xf9dfb9, [[.217,.122],[.237,.141,.142,.004],[.257,.144,.139,.006],
      [.275,.126,.128,.002,0,.53],[.292,.142,.142,-.003],[.322,.139,.141,-.008],
      [.338,.124,.132,-.004],[.351,.104,.109,0,0,.68]], 16, .037)
    loft(lower, skin, [[-.061,.061],[.008,.103],[.066,.109],[.143,.093],
      [.198,.079],[.333,.06]], 14, .018)
    // The glove narrows above the wrist, with its welt turned back on itself.
    loft(lower, 0x6d3825, [[.177,.087],[.185,.105],[.212,.101],[.241,.082,.082,0,0,.75],
      [.268,.086],[.285,.082,.082,0,0,.63],[.311,.092],[.353,.075]], 14, .024)
    loft(lower, edging, [[.18,.1],[.191,.109],[.202,.104]], 14)
    loft(lower, dark, [[.27,.089],[.277,.093],[.29,.093],[.297,.088]], 14)

    // Palm and curled finger pads wrap a shaft pointing down the local Z axis.
    oval(hand, leather, [.03*side,0,0], [.084,.094,.102])
    const knuckle = new T.SphereGeometry(1,7,5)
    for (let n = 0; n < 4; n++) {
      const z = (n-1.5)*.046, h = n === 0 ? .86 : 1
      add(hand, n%2 ? 0x84482c : 0x8d5132, knuckle, v(-.012*side,-.04*h,z), v(.076,.051*h,.027))
      add(hand, chestnut, knuckle, v(-.065*side,-.015,z), v(.029,.043*h,.026))
    }
    oval(hand, 0x9d5f39, [-.021*side,.055,.023], [.084,.048,.043], -.43*side)
    return { side, stagger, leg, upper, lower, hand, shoulder: v(), elbow: v(), bend: v(), axis: v() }
  })

  // The apron is cut in three layers. The dark wrap shows through the
  // splits in the chestnut front and back skirts when the worker strides.
  const apron = joint()
  loft(apron, 0x65402b, [[.432,.428,.271,.017],[.457,.431,.277,.017],
    [.612,.383,.269,.025],[.738,.343,.249],[.867,.315,.227]], 24, .041)
  loft(apron, edging, [[.436,.434,.278,.017],[.458,.435,.28,.017]], 24, .041)
  for (const front of [-1,1]) {
    // Let the hem drop forward in a shallow point. A thin, lighter
    // binding follows the cut edge rather than circling the legs.
    function flap(u,t) {
      const a = u*(.863-.077*t) + (front>0 ? .065 : -.046)
      const drop = (.077*(1-Math.abs(u)**1.55)+.014*sin(4*a))*(1-t)
      const fold = (.011*cos(8*a+t)+.009*sin(5*a))*(1-.81*t)
      return [front*sin(a)*(.449-.105*t+fold), .419+.424*t-drop,
        .02*(1-t)+front*cos(a)*(.307-.044*t+fold)]
    }
    function piece(color,lo,hi,bottom,top,cols,rows,offset=0,rounding=0) {
      const p=[], inds=[], shade=[]
      for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
        const u=lo+(hi-lo)*k/cols
        const t=bottom+(top-bottom)*j/rows+rounding*(2*k/cols-1)**4*(1-j/rows)
        const [x,y,z]=flap(u,t)
        p.push(x,y,z+front*offset)
        shade.push((.95+.14*cos(7*u+t))*(t>.91 ? .76 : 1))
        if (!j||!k) continue
        const i=j*(cols+1)+k
        inds.push(i-cols-2,i-cols-1,i-1,i-cols-1,i,i-1)
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
      g.setIndex(inds)
      g.computeVertexNormals()
      add(apron,color,g)
    }
    piece(front>0?chestnut:0x82462b,-1,1,0,1,14,5)
    piece(saddle,-1,1,.014,.058,14,1,.004)
    if(front>0){
      // A folded patch pocket with a darker gusset, bound lip and snaps.
      piece(leather,-.81,-.045,.394,.816,8,4,.012,.077)
      piece(0xa66236,-.787,-.067,.419,.785,8,4,.023,.065)
      piece(saddle,-.807,-.047,.725,.813,8,1,.028)
      for(const u of [-.68,-.17]){
        const snap=flap(u,.742)
        snap[2]+=.031
        stud(apron,brass,snap,.016)
      }
    }
    for(const s of [-1,1]){
      piece(saddle,s<0?-1:.954,s<0?-.954:1,0,1,1,5,.005)
      const corner=flap(.86*s,.101)
      corner[2]+=front*.009
      stud(apron,brass,corner,.018)
      const trim=[[.69,.121],[.806,.121],[.861,.177],[.861,.261]]
      let last
      for(const [u,t] of trim){
        const point=flap(s*u,t)
        point[2]+=front*.008
        if(last)stitch(apron,brass,last,point,.005)
        last=point
      }
      for(let j=0;j<3;j++){
        const a=flap(s*(.18+.222*j),.08),b=flap(s*(.286+.222*j),.08)
        a[2]+=front*.007;b[2]+=front*.007
        stitch(apron,welt,a,b,.004)
      }
    }
  }
  loft(torso, 0x593322, [[-.048,.291,.225],[.096,.318,.249],[.22,.335,.241],
    [.355,.376,.246],[.447,.38,.204],[.51,.30,.162],[.545,.172,.141]], 20, .028)
  loft(torso, 0x80442a, [[.011,.262,.134,.126],[.187,.241,.143,.131],
    [.309,.221,.139,.13],[.35,.212,.097,.165]], 18, .036)
  loft(torso, dark, [[-.029,.321,.252],[-.013,.355,.284],[.084,.351,.279],[.104,.316,.253]], 20)
  loft(torso, leather, [[-.004,.357,.286],[.077,.355,.282]], 20)
  box(torso, brass, [0,.038,.288], [.152,.094,.029])
  box(torso, dark, [0,.038,.302], [.115,.057,.019])
  box(torso, brass, [.028,.038,.316], [.082,.015,.012])
  eyelet(torso, [0,.248,-.26], .056, .012)
  for (const s of [-1, 1]) {
    bar(torso, edging, [s*.172,.297,.226], [s*.255,.489,.104], .041)
    eyelet(torso, [s*.183,.312,.24], .035, .009)
    // The reverse of the apron is visible at the rear bench and water trough.
    bar(torso, chestnut, [s*.222,.466,-.17], [s*.119,.36,-.237], .035)
    bar(torso, chestnut, [s*.119,.36,-.237], [s*.036,.286,-.25], .035)
    bar(torso, chestnut, [s*.037,.215,-.247], [s*.217,.063,-.204], .031)
    for (let i = 0; i < 3; i++)
      stud(torso, brass, [s*(.155+.026*i),.112-.022*i,-.249+.004*i], .013)
    bar(torso, edging, [s*.107,-.026,-.276], [s*.107,.106,-.259], .021)
    for (let i = 0; i < 3; i++)
      stud(torso, brass, [s*(.103+.066*i),.039,.279-.028*i], .015)
    // Flapped, gusseted tool pouches. Brass-tipped punches stand proud
    // of one pocket and a ring of keys hangs at the opposite hip.
    const x = s*.359
    loft(torso, 0x794128, [[-.204,.067,.068,.031,x+s*.035],[-.18,.092,.116,.031,x+s*.025],
      [-.022,.087,.108,.03,x],[.034,.076,.096,.03,x]], 12, .024)
    loft(torso, saddle, [[-.079,.088,.108,.041,x+s*.014],[-.056,.096,.114,.042,x+s*.009],
      [.003,.095,.111,.036,x],[.036,.076,.095,.035,x]], 12, .012)
    stud(torso, brass, [x+s*.007,-.036,.156], .021)
    for(const k of [-1,1])
      stitch(torso, edging,[x+s*.043,-.176,.031+k*.113],[x+s*.022,-.069,.031+k*.112],.007)
    if (s > 0) for (let i = 0; i < 2; i++) {
      bar(torso, iron, [.343+i*.047,-.115,.076], [.337+i*.066,.154,.094], .018)
      bar(torso, brass, [.34+i*.066,.095,.09], [.337+i*.066,.15,.094], .025)
    } else {
      eyelet(torso, [x+.082,-.067,.182],.047,.012)
      for (let i=0;i<2;i++) {
        const a=x+.071+i*.026, b=a-.038+i*.067
        stitch(torso, steel,[a,-.108,.185],[b,-.224,.195],.012)
        box(torso, brass,[b-.013,-.208,.192],[.038,.036,.019])
      }
    }
  }
  // Keep the hanging clock wheel against the apron when the gnome bends
  // over a bench. Its plane follows the curve of the leather underneath.
  const wheel = v(.181,.579,.297)
  const tilt = new T.Quaternion().setFromEuler(new T.Euler(-.104,.412,0,'YXZ'))
  const onWheel = (x,y,z=0) => v(x,y,z).applyQuaternion(tilt).add(wheel)
  box(apron, leather, [.178,.767,.251], [.081,.144,.056], .41)
  stud(apron, brass, [.187,.739,.287], .017)
  stitch(apron, brass,[.187,.739,.287],onWheel(0,.107).toArray(),.011)
  eyelet(apron,onWheel(0,.113).toArray(),.022,.008,tilt)
  eyelet(apron,wheel.toArray(),.086,.015,tilt)
  for(let i=0;i<12;i++){
    const a=PI*i/6
    const rotation=new T.Quaternion().setFromAxisAngle(v(0,0,1),-a).premultiply(tilt)
    add(apron,brass,block,onWheel(.103*sin(a),.103*cos(a)),v(.027,.032,.027),rotation)
    if(i%2===0) stitch(apron,brass,wheel.toArray(),onWheel(.086*sin(a),.086*cos(a)).toArray(),.009)
  }
  bar(apron,brass,onWheel(0,0,-.018).toArray(),onWheel(0,0,.022).toArray(),.029)
  stud(apron,iron,onWheel(0,0,.022).toArray(),.014)
  loft(torso, hood, [[.424,.24,.18,-.056],[.455,.349,.199,-.057],[.491,.323,.206,-.046],
    [.52,.291,.186,-.041],[.572,.262,.181,-.037],[.615,.211,.177,-.009]], 20, .047)

  const animateFace=sculptGnome({T,head,joint,add,oval,bar,box,ring,loft,hood,piping,
    beard,strand,midtone,skin,blush,lens,brass,steel,iron,leather,dark,edging})
  for(const s of [-1,1])bar(torso,piping,[s*.314,.471,-.119],[s*.11,.445,-.24],.015)

  const strikeZ = Math.hypot(.51,.77)
  const hammerYaw = Math.atan2(.34, strikeZ - .53)
  const haft = Math.hypot(.34, strikeZ - .53)
  function gearSegment(x, y, z) {
    // Short curved billet with two partly forged gear teeth.
    for (let i = -3; i <= 3; i++) {
      const a = i*.133
      box(tool, hot, [x+.37*sin(a),y,z+.37*(cos(a)-1)], [.061,.06,.115], a)
      if (Math.abs(i) === 2) box(tool, hot, [x+.452*sin(a),y,z+.452*cos(a)-.37], [.065,.054,.065], a)
    }
  }
  if (!room.pose) equipSmith()
  function equipSmith() {
    if (slot === 0) {
      // The handle axis passes through the centre of the right glove.
      bar(hammer, edging, [0,0,-.145], [0,0,haft+.12], .034)
      bar(hammer, dark, [0,0,-.129], [0,0,.141], .04)
      for (const z of [-.134,.135,haft-.151]) bar(hammer, brass, [0,0,z], [0,0,z+.023], .044)
      loft(hammer, iron, [[-.165,.103,.11,haft],[-.128,.106,.112,haft],[-.086,.082,.092,haft],
        [-.054,.091,.11,haft],[.067,.09,.115,haft],[.119,.077,.087,haft],[.15,.06,.067,haft]], 8)
      loft(hammer, steel, [[-.175,.093,.103,haft],[-.166,.111,.118,haft],[-.141,.107,.113,haft]], 8)
      bar(hammer, brass, [-.093,0,haft], [.093,0,haft], .03)
      gearSegment(0,.88,strikeZ)
      for (const s of [-1, 1]) {
        bar(tool, iron, [.496,1.065+s*.043,.415], [.192,.915,.802], .017)
        bar(tool, steel, [.192,.915,.802], [.122,.88-s*.044,strikeZ], .014)
      }
      bar(tool, brass, [.166,.915,.778], [.214,.915,.826], .03)
    } else if (slot === 2) {
      gearSegment(0,.69,1.2)
      for (const s of [-1, 1]) {
        bar(tool, iron, [s*.196,1.081,.47], [0,.775,1.047], .024)
        bar(tool, steel, [0,.775,1.047], [-s*.089,.693,1.193], .019)
        bar(tool, dark, [s*.196,1.081,.47], [s*.128,.974,.67], .032)
      }
      bar(tool, brass, [0,.739,1.047], [0,.812,1.047], .036)
    } else if (slot === 3) {
      // A two-handled file rides across the gear already on the back bench.
      bar(tool, edging, [-.279,1.105,.607], [.31,1.105,.71], .029)
      box(tool, steel, [.069,1.08,.672], [.292,.043,.08], -.173)
      for (let j = 0; j < 10; j++) box(tool, iron, [-.055+j*.027,1.102,.65+j*.0047], [.007,.005,.077], .17)
    } else if (slot === 4) {
      box(tool, brass, [0,.923,.751], [.216,.132,.576])
      for (const s of [-1, 1]) bar(tool, steel, [s*.107,.88,.52], [s*.107,.88,.967], .009)
    }
  }
  finishBatches()
  root.userData.dynamic = true
  root.rotation.y = [Math.atan2(-.51,.77), PI/2, PI/2, PI, -PI/2][slot]
  const [right, left] = limbs.map(limb => limb.hand)
  const rig = {left, right, torso, head, tool, root}
  room.equip?.(slot, rig)
  function segment(bone, a, b) {
    bone.position.copy(a)
    scratch.subVectors(b, a)
    bone.scale.y = scratch.length() / .35
    bone.quaternion.setFromUnitVectors(up, scratch.normalize())
  }
  function reach({side, shoulder, hand, elbow, axis, bend, upper, lower}) {
    shoulder.set(side*.339,.419,.022).applyQuaternion(torso.quaternion).add(torso.position)
    axis.subVectors(hand.position, shoulder)
    const armSpan = axis.length()
    axis.normalize()
    // Bend outwards, away from the apron, keeping the wrist locked to its grip.
    bend.set(side*.82,-.68,-.91)
    bend.addScaledVector(axis, -bend.dot(axis)).normalize()
    elbow.copy(shoulder).lerp(hand.position,.5).addScaledVector(bend, Math.sqrt(Math.max(.002,.35**2 - armSpan**2/4)))
    segment(upper, shoulder, elbow)
    segment(lower, elbow, hand.position)
  }
  const smooth = u => u * u * (3 - 2 * u)
  function liftAt(t) {
    // A slower wind-up, accelerating stroke and short rebound. At .60 the
    // .175 m striking face lands exactly on top of the .06 m billet.
    const p = (t + .23) % 1
    if (p < .59) return smooth(p/.59)
    if (p < .83) return 1 - ((p-.59)/.24)**2
    return .124*sin((p-.83)*PI/.17)
  }
  function poseForge(t, working, waiting, moving, stride) {
    const lift = slot === 0 && working ? liftAt(t) : 0
    const pump = working ? .18*sin(t*3) : 0
    const dip = working ? .15*sin(t*2) : .15
    let lean = [.307-.19*lift,.412-.51*pump,.427-.35*dip,.351,.352][slot]
    if (!working) lean = moving ? .09 : .17
    torso.rotation.set(lean, slot === 2 && !moving ? -.24 : -.124*lift, .066*lift-.044*stride)
    const glance = slot === 2 ? -.29+.057*sin(t*1.6) : .09*lift
    head.rotation.set(.135-.55*lean+.036*sin(t*2.5), waiting ? .22*sin(t*.78) : glance, .032*sin(t*1.8))
    tool.visible = hammer.visible = !moving
    if (slot === 0) {
      hammer.position.set(-.34-.152*lift, 1.085+.466*lift, .53-.221*lift)
      hammer.rotation.set(-1.16*lift, hammerYaw-.553*lift, 0, 'YXZ')
      right.position.copy(hammer.position)
      right.quaternion.copy(hammer.quaternion)
      left.position.set(.399,1.017,.537)
      left.rotation.set(.29,-.664,0,'YXZ')
    } else if (slot === 1) {
      for (const {side, hand} of limbs) {
        // At rest, release the moving beam and hook thumbs over the belt.
        if (waiting) hand.position.set(side*.252,.922,.209)
        else hand.position.set(side*.216,.90+pump,.67)
        hand.rotation.set(0,side*PI/2,0)
      }
    } else if (slot === 2) {
      // Pivot around the immersed tooth so the grips stay clear of the beard
      // at the top of the stroke and the shafts clear the stone rim below.
      tool.rotation.x = -.96*dip
      scratch.set(0,.69,1.2).applyQuaternion(tool.quaternion)
      tool.position.set(0,.69+dip,1.2).sub(scratch)
      for (const {side, hand} of limbs) {
        hand.position.set(side*.155,1.017,.591).applyQuaternion(tool.quaternion).add(tool.position)
        hand.rotation.set(.457,-side*.324,0,'YXZ')
        hand.quaternion.premultiply(tool.quaternion)
      }
    } else if (slot === 3) {
      tool.position.x = working ? .106*sin(t*5) : 0
      for (const {side, hand} of limbs) {
        hand.position.set(side*.216 + tool.position.x,1.105,.656+side*.038)
        hand.rotation.y = PI/2-.173
      }
    } else {
      const h = working ? (1-cos(t*2.6))*.5 : 0
      tool.position.set(0,.23*h,-.223*h)
      for (const {side, hand} of limbs) {
        hand.position.set(side*.151,.938,.632).add(tool.position)
        hand.rotation.set(.08,0,0)
      }
    }
  }
  function update(t, {waiting = false, moving = false, stridePhase = t*7, identity = slot,provider,lensHue} = {}) {
    dress(identity,provider,lensHue)
    animateFace(t,identity,moving)
    const working = !waiting && !moving
    const stride = moving ? sin(stridePhase) : 0
    const breath = sin(t*2+slot)*.009
    torso.position.set(.032*stride,.823+breath+.036*Math.abs(stride),0)
    head.position.set(0,.707,.076)
    apron.position.y = .023*Math.abs(stride)
    apron.rotation.y = .133*stride
    if (room.pose) {
      // The room owns the grips and gaze. The common skeleton solves elbows
      // after posing so tools stay in the hands throughout the work cycle.
      tool.visible = working
      torso.rotation.set(moving ? .09 : .17, 0, -.044*stride)
      head.rotation.set(.045+.036*sin(t*2.5), waiting ? .22*sin(t*.78) : 0, .032*sin(t*1.8))
      for (const {side, hand} of limbs) {
        if (working) hand.position.set(side*.23,1.03,.62)
        else hand.position.set(side*.252,.922,.209)
        hand.rotation.set(0,0,0)
      }
      if (working) room.pose(slot,t,rig)
    } else poseForge(t, working, waiting, moving, stride)
    // Counter the forward lean at the neck. Upward gazes through the
    // Observatory eyepiece and Skyport spyglass keep their exact angle.
    head.rotation.x-=.49*Math.max(0,torso.rotation.x+head.rotation.x-.056)
    for (const limb of limbs) {
      const {side, stagger, leg, hand} = limb
      const step = side*stride
      leg.position.set(side*(moving ? .196 : .248),moving ? Math.max(0,side*cos(stridePhase))*.131 : 0,
        moving ? step*.285 : side*stagger)
      if (moving) {
        hand.position.set(side*.445,.839+.075*step,.087-step*.205)
        hand.rotation.set(.3*step,0,0)
      }
      reach(limb)
    }
  }
  update(0)
  return { root, update }
}
