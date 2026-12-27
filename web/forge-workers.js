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
    const luma = Math.min(255, 209 + noise(x,y,16)*86 + noise(x,y,8)*64 + noise(x,y,2)*76 + noise(x,y,1)*89)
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
  const outfits = [
    [0x913e29, 0xc2754c, 0x873813, 0xc36a2b, 0xd48a5d],
    [0x275457, 0x619187, 0x786054, 0xc5a68a, 0xc88055],
    [0x265662, 0x6b9695, 0x847064, 0xe1c6a3, 0xb36f4a],
    [0x59446e, 0xa08ba5, 0x45291d, 0xa16d47, 0x9f593e],
    [0x65653c, 0xb0ac65, 0xb66b35, 0xf1b965, 0xe5a579],
  ]
  for (const colors of outfits)
    colors.push(new T.Color(colors[2]).lerp(new T.Color(colors[3]),.36).getHex())
  const [hood, piping, beard, strand, skin, midtone] = outfits[slot]
  // Preserve identity when the same worker climbs the stairs, crosses
  // the bridge and takes up a different station's tools. Only re-tint
  // the affected vertex ranges when a rig changes hands.
  let look = slot
  const wardrobe = []
  function dress(identity) {
    const next = identity % outfits.length
    if (look === next) return
    for (const {attribute,start,dye,wear} of wardrobe) {
      tint.setHex(outfits[next][dye])
      for (let j = 0; j < wear.length; j++)
        attribute.setXYZ(start+j, tint.r*wear[j], tint.g*wear[j], tint.b*wear[j])
      attribute.needsUpdate = true
    }
    look = next
  }
  const leather = 0x623a28, dark = 0x301f1a, edging = 0x99603b, linen = 0xd3b697
  const brass = 0xdba658, iron = 0x4d4844, steel = 0xa39f91, hot = 0xff962c
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, map: weathering(T),
    bumpMap: wearMap, bumpScale: .007 })
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .58, roughness: .36 })
  const heat = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xff5c09, emissiveIntensity: 2.6 })
  const batches = new Map()
  const ball = new T.SphereGeometry(1, 10, 7), block = new T.BoxGeometry()
  const rod = new T.CylinderGeometry(1, 1, 1, 8)
  const scratch = v(), normal = v(), tint = new T.Color()
  let seed = 7621 + slot
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  function add(bone, color, shape, at, size, rotation) {
    const finish = color === hot ? heat : [brass, iron, steel].includes(color) ? metal : matte
    if (!batches.has(bone)) batches.set(bone, new Map())
    const batch = batches.get(bone)
    if (!batch.has(finish)) batch.set(finish, { p: [], n: [], c: [], i: [], uv: [], dyes: [] })
    const { p, n, c, i, uv } = batch.get(finish)
    const start = p.length / 3
    tint.setHex(color)
    const { position, normal: normals, shade } = shape.attributes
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
      if (finish === matte) uv.push(1.6*scratch.x + scratch.z, 1.6*scratch.y - scratch.z)
      n.push(normal.x, normal.y, normal.z)
      const wear = (.84 + rand() * .29) * (shade ? shade.getX(k) : 1)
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
  const limbs = [-1, 1].map(side => {
    const leg = joint(), upper = joint(), lower = joint(), hand = joint()
    const stagger = slot === 2 || slot === 1 || slot === 4 ? .175 : .075
    leg.rotation.y = side * .19
    loft(leg, 0x211818, [[.01,.112,.186,.045],[.048,.125,.204,.048],[.064,.118,.201,.048]])
    loft(leg, 0x513526, [[.05,.12,.201,.048],[.104,.125,.195,.045],[.146,.116,.167,.028],
      [.185,.101,.11,-.015],[.23,.108,.115,-.014],[.245,.096,.106,-.014,0,.5],
      [.31,.118,.124,-.012],[.355,.107,.108,-.009]], 16, .028)
    loft(leg, dark, [[.265,.12,.128,-.01],[.316,.128,.135,-.01],[.335,.115,.123,-.01]])
    box(leg, brass, [side * .091,.291,.078], [.047,.041,.025], side * .7)
    for (let n = 0; n < 3; n++)
      bar(leg, edging, [-.06,.145 + .023*n,.135 - .024*n], [.06,.149 + .023*n,.134 - .024*n], .009)
    loft(leg, 0x443832, [[.303,.105,.113],[.356,.129,.142,.018],[.39,.118,.136,.024,0,.6],
      [.45,.14,.153,.039],[.52,.135,.154,.029-side*stagger*.25],[.57,.156,.168,.011-side*stagger*.38,-side*.02],
      [.77,.183,.177,-side*stagger*.75,-side*.075],[.84,.137,.15,-side*stagger,-side*.079]], 16, .04)

    // Both arm segments run from zero to .35 along local +Y. The solver below
    // chooses the elbow plane from the working hand, also during the backswing.
    loft(upper, linen, [[-.074,.056],[0,.122],[.044,.131],[.07,.119,.119,0,0,.75],
      [.139,.125],[.183,.099,.101,0,0,.55],[.201,.116],[.245,.105],[.26,.099,.099,0,0,.5],
      [.301,.111],[.337,.09],[.36,.064]], 16, .055)
    loft(upper, 0xe8ceb0, [[.243,.106],[.256,.118],[.271,.114],[.28,.109,.109,0,0,.67],[.31,.118],[.325,.105]], 16, .032)
    loft(lower, skin, [[-.052,.058],[0,.086],[.076,.094],[.151,.084],[.233,.062],[.328,.056]], 12, .022)
    loft(lower, leather, [[.204,.076],[.216,.083],[.243,.078],[.267,.067],[.297,.077],[.333,.065]])
    ring(lower, edging, [0,.225,0], .08, .009)
    ring(lower, dark, [0,.306,0], .072, .009)

    // Palm and curled finger pads wrap a shaft pointing down the local Z axis.
    oval(hand, leather, [.029*side,0,0], [.074,.081,.094])
    for (let n = -1; n <= 1; n++) {
      oval(hand, 0x835032, [-.011*side,-.03,n*.044], [.064,.044,.027])
      oval(hand, edging, [-.05*side,-.009,n*.044], [.027,.038,.024])
    }
    oval(hand, 0xa0663c, [-.014*side,.049,.022], [.073,.038,.037], -.43*side)
    return { side, stagger, leg, upper, lower, hand, shoulder: v(), elbow: v(), bend: v(), axis: v() }
  })

  // The dark apron overlaps the legs. The shorter jerkin moves with the chest.
  const apron = joint()
  loft(apron, 0x513627, [[.37,.402,.266,.021],[.403,.405,.27,.023],
    [.58,.356,.263,.03],[.733,.33,.242],[.865,.303,.216]], 26, .039)
  loft(apron, 0x83523a, [[.383,.408,.272,.021],[.398,.409,.275,.022]], 26, .039)
  loft(torso, 0x3a2a23, [[-.048,.291,.225],[.096,.318,.249],[.22,.326,.234],
    [.355,.373,.243],[.447,.38,.204],[.51,.30,.162],[.545,.172,.141]], 20, .027)
  loft(torso, leather, [[.011,.245,.134,.126],[.187,.234,.12,.131],
    [.309,.207,.12,.13],[.35,.195,.086,.169]], 18, .026)
  loft(torso, dark, [[-.017,.321,.254],[.001,.34,.264],[.082,.336,.261],[.096,.316,.253]])
  box(torso, brass, [0,.04,.265], [.126,.081,.02])
  box(torso, leather, [0,.04,.28], [.09,.052,.016])
  box(torso, brass, [.02,.04,.292], [.066,.014,.009])
  ring(torso, brass, [0,.248,-.254], .053, .012, true)
  for (const s of [-1, 1]) {
    bar(torso, dark, [s*.172,.297,.215], [s*.255,.489,.104], .039)
    ring(torso, brass, [s*.183,.312,.222], .035, .009, true)
    // The reverse of the apron is visible at the rear bench and water trough.
    bar(torso, leather, [s*.222,.466,-.17], [s*.119,.36,-.233], .031)
    bar(torso, leather, [s*.119,.36,-.233], [s*.036,.286,-.25], .031)
    bar(torso, leather, [s*.037,.215,-.247], [s*.217,.063,-.204], .026)
    for (let i = 0; i < 3; i++)
      oval(torso, brass, [s*(.155+.026*i),.112-.022*i,-.24+.005*i], [.011,.011,.01])
    bar(torso, edging, [s*.107,-.026,-.251], [s*.107,.106,-.24], .017)
    for (let i = 0; i < 3; i++)
      oval(torso, brass, [s*(.105+.058*i),.043,.253-.023*i], [.012,.012,.01])
    // Belt pockets with folded flaps, studs and a pair of punches.
    const x = s*.335
    loft(torso, leather, [[-.172,.059,.073,.033,x],[-.139,.09,.107,.03,x],
      [.002,.076,.095,.03,x],[.036,.082,.096,.03,x]], 10, .03)
    oval(torso, edging, [x,-.003,.063], [.088,.056,.086])
    oval(torso, brass, [x,-.024,.144], [.016,.016,.012])
    if (s > 0) for (let i = 0; i < 2; i++) {
      bar(torso, iron, [.298+i*.047,-.126,.166], [.286+i*.056,.126,.157], .016)
      bar(torso, brass, [.286+i*.056,.09,.157], [.286+i*.056,.117,.157], .022)
    }
  }
  loft(torso, hood, [[.424,.24,.18,-.056],[.455,.349,.199,-.057],[.491,.323,.206,-.046],
    [.52,.291,.186,-.041],[.572,.262,.181,-.037],[.615,.211,.177,-.009]], 20, .047)

  // Sculpted hood leans back behind the ears. The loose folds taper into a tail.
  loft(head, hood, [[-.237,.035,.031,-.284,.078],[-.204,.121,.09,-.235,.058],
    [-.118,.228,.153,-.166,.037],[-.047,.264,.198,-.102,.018],
    [.089,.275,.241,-.055],[.149,.269,.249,-.015],[.217,.245,.242,-.023],
    [.264,.191,.201,-.052],[.298,.135,.148,-.102,.013],[.313,.032,.032,-.16,.048]], 24, .034)
  oval(head, skin, [0,.011,.064], [.216,.229,.196])
  const raised = slot === 1 || slot === 2
  const lensY = raised ? .14 : .061
  loft(head, hood, [[.121,.246,.248,-.016],[.138,.266,.262,-.013],
    [.165,.266,.257,-.011],[.184,.245,.242,-.016]], 28, .017)
  loft(head, dark, [[.121,.272,.266,-.024],[.131,.276,.271,-.024],
    [.157,.276,.269,-.024],[.16,.27,.266,-.024]], 28, .015)
  box(head, brass, [.015,.14,-.3], [.086,.059,.02])
  box(head, leather, [.015,.14,-.314], [.059,.034,.011])
  for (const s of [-1, 1]) {
    oval(head, skin, [s*.216,.006,.041], [.051,.082,.036], -s*.48)
    oval(head, 0x9a4b32, [s*.228,.005,.074], [.024,.041,.013], -s*.48)
    oval(head, skin, [s*.105,-.022,.196], [.084,.064,.045])
    bar(head, dark, [s*.142,lensY,.24], [s*.238,lensY+.025,.024], .028)
    bar(head, brass, [s*.198,lensY+.011,.114], [s*.207,lensY+.014,.094], .032)
    if (raised) {
      oval(head, dark, [s*.079,.044,.251], [.022,.014,.012])
      oval(head, strand, [s*.085,.077,.244], [.064,.017,.022], s*.16)
    }
    const x = s*.085, z = raised ? .218 : .254
    bar(head, iron, [x,lensY,z-.042], [x,lensY,z+.016], .084)
    ring(head, brass, [x,lensY,z+.02], .074, .0125, true)
    oval(head, 0x112630, [x,lensY,z+.018], [.065,.064,.021])
    oval(head, 0xa0bfc0, [x-.024,lensY+.027,z+.036], [.021,.008,.006], .49)
  }
  bar(head, brass, [-.031,lensY+.008,.267], [.031,lensY+.008,.267], .013)
  oval(head, 0xce8057, [0,-.009,.266], [.073,.061,.065])
  for (const s of [-1, 1]) oval(head, 0x803d27, [s*.031,-.04,.311], [.012,.008,.009])

  // Layered locks have independent bends, tapered ends, a lighter ridge and
  // two brass bindings. At a distance they make one irregular beard silhouette.
  const length = [1,.8,1.14,.69,.92][slot]
  for (let j = -3; j <= 3; j++) {
    const x = j*.049, end = -(.36 - Math.abs(j)*.042 + rand()*.044)*length
    const curl = x*.81+.018*sin(j*4+slot), z = .265-.009*j*j
    loft(head, j % 2 === 0 ? beard : midtone, [[end,.005,.007,z+.039,curl],
      [end+.055,.033,.03,z+.026,curl-.012],[end*.52,.045,.047,z+.002,x+.008],
      [-.081,.055,.066,z-.043,x],[-.025,.034,.054,z-.052,x]], 10, .063)
    loft(head, strand, [[end+.026,.003,.004,z+.057,curl],
      [end*.58,.011,.014,z+.045,x+.015],[-.086,.015,.016,z+.018,x+.008]], 7, .05)
    if (Math.abs(j) === 2)
      bar(head, brass, [curl-.012,end+.042,z+.028], [curl-.012,end+.077,z+.021], .038)
  }
  for (const s of [-1, 1]) {
    oval(head, strand, [s*.081,-.077,.273], [.098,.046,.047], -s*.45)
    oval(head, beard, [s*.159,-.121,.221], [.059,.038,.047], -s*.83)
  }
  // A rolled seam follows the hood down into the scarf at the nape.
  for (const s of [-1, 1]) {
    bar(head, piping, [s*.212,.157,.096], [s*.257,.073,.017], .012)
    bar(head, piping, [s*.257,.073,.017], [s*.243,-.076,-.022], .012)
    bar(torso, piping, [s*.314,.471,-.119], [s*.11,.445,-.24], .015)
  }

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
  function update(t, {waiting = false, moving = false, stridePhase = t*7, identity = slot} = {}) {
    dress(identity)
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
