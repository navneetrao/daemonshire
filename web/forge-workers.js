import {sculptGnome} from './gnome-head.js'

// Travel between successive heel strikes of the same boot, in model space.
export const walkingCycle=1.32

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
  const hipHeight=.823, neckHeight=.707, capHeight=.69
  // Scale the skull and all its fittings as one unit at the neck. The
  // cheekbones span about two fifths of the dressed shoulder width.
  head.scale.setScalar(.69)
  // Teal and copper keep the same provider colours as the paintings.
  // Felt, thread, complexion and smoked glass.
  const outfits = [
    [0x216475,0x89a795,0xffe0ca,0x4598ac],
    [0xad4920,0xc99452,0xffe6d8,0x60849f],
    [0x27566c,0x708f94,0xf1c4a4,0x899ebe],
    [0xa03818,0xce8040,0xffdcc4,0x62a88f],
    [0x226156,0x9fc3aa,0xfde2cf,0x5a98bb],
    [0xc16523,0xd2a257,0xffd7bc,0x9285af]
  ]
  const [hood, piping, skin, lens] = outfits[slot]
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
      if (dye === 3 && lensHue) tint.multiplyScalar(.26).add(glass.set(lensHue).multiplyScalar(.32))
      for (let j = 0; j < wear.length; j++)
        attribute.setXYZ(start+j, tint.r*wear[j], tint.g*wear[j], tint.b*wear[j])
      attribute.needsUpdate = true
    }
    look = next
    glassHue = lensHue
  }
  const leather = 0x623a28, dark = 0x301f1a, edging = 0x99603b, linen = 0xd3b697
  const brass = 0xf2b754, iron = 0x514c4a, steel = 0xc9bfaa, hot = 0xff962c
  // The four atlas quadrants are full-grain hide, linen, felt and hammered
  // metal. The glass has its own smooth, reflective surface.
  const fabric=room.fabric??null, faces=room.faces??null
  const matte = new T.MeshStandardMaterial({ vertexColors:true, roughness:.78,
    map:fabric, bumpMap:fabric, bumpScale:.0012 })
  const metal = new T.MeshStandardMaterial({ vertexColors:true, metalness:.72, roughness:.41,
    map:fabric, bumpMap:fabric, bumpScale:.00065, roughnessMap:fabric })
  const optics = new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.14,envMapIntensity:1.75})
  const portrait = new T.MeshStandardMaterial({vertexColors:true,roughness:.73,
    map:faces,bumpMap:faces,bumpScale:.0007})
  // Warm reflected fill on the forearms and cool rim light on the gear.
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
    const finish = color===hot ? heat : color===lens ? optics : [brass,iron,steel,0xf4b453].includes(color) ? metal :
      color===skin ? portrait : matte
    if (!batches.has(bone)) batches.set(bone, new Map())
    const batch = batches.get(bone)
    if (!batch.has(finish)) batch.set(finish, { p: [], n: [], c: [], i: [], uv: [], dyes: [] })
    const { p, n, c, i, uv } = batch.get(finish)
    const start = p.length / 3
    tint.setHex(color)
    const { position, normal: normals, shade } = shape.attributes
    const cloth = color===linen||color===0xf9dfb9
    const felt = color===hood||color===piping
    const u = cloth||finish===metal ? .75 : .25
    const v0 = felt||finish===metal ? .25 : .75
    // Project in the rest pose and mirror at the tile limits. Leave a
    // gutter so minification cannot sample the neighbouring material.
    const rate=cloth?4.6:felt?1.65:2.62
    const tile=x=>.144*Math.asin(sin(x*rate))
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
      const {x,y,z}=scratch
      if(finish===portrait)uv.push(.167+.24*x+.18*z,.892+.185*y-.045*z)
      else if(finish===matte||finish===metal)uv.push(u+tile(x+.66*z),v0+tile(y-(cloth?.14:.6)*z))
      n.push(normal.x, normal.y, normal.z)
      const gain=finish===matte?1.57:finish===metal?1.29:1
      const wear = gain*(.94+rand()*.12) * (shade ? shade.getX(k) : 1)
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
  // Cross sections can tip, buckle and double back at a turned hem. Keep
  // adjacent rings welded, including at the tucked edge of the leather.
  function cut(bone, color, rows, sides, point) {
    const position = [], shade = [], indices = []
    for (let i = 0; i < rows.length; i++) {
      for (let j = 0; j < sides; j++) {
        const [x,y,z,w] = point(rows[i], 2*PI*j/sides)
        position.push(x,y,z)
        shade.push(w)
        if (!i) continue
        const a = i*sides+j, b = i*sides+(j+1)%sides
        indices.push(a-sides,b-sides,a,b-sides,b,a)
      }
    }
    const end = (rows.length-1)*sides
    for (let j=1; j<sides-1; j++) indices.push(0,j+1,j,end,end+j,end+j+1)
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(bone,color,g)
  }
  const limbs = [-1, 1].map(side => {
    const boot=joint(),shin=joint(),thigh=joint()
    const upper=joint(),lower=joint(),hand=joint()
    const stagger = slot === 2 || slot === 1 || slot === 4 ? .175 : .075
    const label=side<0?'Right':'Left'
    boot.name=label+' boot'
    shin.name=label+' shin'
    thigh.name=label+' thigh'
    // Keep the boot sole rigid as the ankle flexes inside the gaiter.
    // The sculpt coordinates below are measured from the standing floor.
    // A separate heel and a raised toe break the shadow under the instep.
    loft(boot, dark, [[.003,.114,.088,-.079],[.065,.123,.093,-.072]], 10)
    loft(boot, 0x32221c, [[.007,.133,.145,.142],[.028,.149,.161,.142],
      [.039,.151,.234,.067],[.059,.149,.234,.064]], 16)
    loft(boot, edging, [[.043,.151,.237,.067],[.055,.155,.238,.068],
      [.07,.148,.23,.066]], 16)
    loft(boot, 0x77402a, [[.056,.148,.229,.065],[.104,.146,.223,.061],
      [.147,.135,.204,.055],[.176,.117,.164,.024,0,.86],[.196,.115,.135,.008],
      [.221,.115,.123,-.009],[.24,.08,.075,-.013,0,.54]], 16, .019)
    // The toe wears lighter above a dark welt. Compress the vamp a little
    // at the flex line and push the leather out over the larger toe.
    cut(boot, 0x925536, [[.066,.14,.129,.165,.62],[.084,.146,.135,.164,.86],
      [.114,.143,.131,.163,1.08],[.149,.123,.118,.166,1.13],[.169,.097,.091,.163,.97],
      [.181,.069,.063,.161,.85],[.188,.04,.035,.158,.95]],16,([h,rx,rz,z,w],a)=>{
      const toe = Math.max(0,cos(a)), scuff = .5+.5*sin(side*1.33+7*a+28*h)
      const bend = Math.max(0,(h-.11)/.08)
      return [rx*sin(a)-side*.014*toe*bend,h+.005*sin(2*a)*bend,
        z+rz*cos(a),w*(.87+toe*(.12+.26*scuff))]
    })
    for (const k of [-1,1]) {
      stitch(boot, edging, [k*.126,.08,.094], [k*.095,.155,.121], .008)
      stitch(boot, edging, [k*.095,.155,.121], [0,.186,.134], .008)
    }
    const gaiter=joint(shin),breeches=joint(thigh)
    gaiter.position.y=-.174
    breeches.position.y=-.47
    loft(gaiter,0x77402a,[[.124,.077,.074],[.171,.114,.121],[.199,.119,.128],
      [.219,.126,.13,-.009],[.244,.115,.124,-.013,0,.54],[.34,.121,.131,-.009]],16,.019)
    loft(gaiter, dark, [[.218,.128,.141,-.009],[.238,.139,.148,-.009],
      [.304,.135,.145,-.009],[.318,.128,.136,-.009]], 14)
    loft(gaiter, leather, [[.236,.142,.15,-.009],[.295,.142,.151,-.009]], 14)
    // The buckle sits on the outside of the boot, visible in profile.
    const angle = side*.57
    const gilt = 0xf4b453
    box(gaiter, gilt, [side*.077,.266,.12], [.126,.075,.022], angle)
    box(gaiter, dark, [side*.085,.266,.132], [.088,.044,.015], angle)
    box(gaiter, gilt, [side*.102,.266,.133], [.058,.013,.014], angle)
    stud(gaiter, gilt, [-side*.049,.265,.134], .012)
    loft(gaiter, 0x45503b, [[.302,.119,.117],[.344,.148,.157,.012],[.368,.134,.151,.02,0,.53],
      [.402,.158,.166,.012],[.451,.163,.17,.006],[.495,.147,.144],[.538,.102,.102]],16,.052)
    loft(breeches, 0x45503b, [[.39,.099,.109],[.425,.148,.15],[.475,.157,.162,.006],
      [.502,.148,.153,.002,0,.82],[.56,.159,.152],[.72,.138,.128],[.82,.098,.096]],16,.056)
    loft(gaiter, hood, [[.311,.13,.133],[.321,.14,.143],[.352,.149,.154,.015],
      [.36,.138,.151,.019]], 14, .034)
    loft(gaiter, piping, [[.315,.137,.14],[.324,.144,.146]], 14)

    // A fold pinched at the inside of the elbow opens into slack linen
    // over the shoulder. The short diagonal creases die out on the back.
    const sleeve = [
      [-.088,.058,0,.66], [-.043,.114,0,.82], [.012,.136,.005,1], [.056,.134,.014,1.08],
      [.079,.129,-.017,.68], [.094,.129,.008,1.06], [.12,.125,.011,1.02],
      [.148,.122,-.018,.59], [.162,.123,.012,1.04], [.197,.119,.009,1],
      [.217,.12,-.009,.71], [.244,.119,.006,.91], [.307,.102,0,.65], [.353,.078,0,.61]
    ]
    cut(upper,linen,sleeve,20,([h,r,depth,shade],a)=>{
      const f = side*a, t = Math.min(1,Math.max(0,(h+.04)/.32))
      const gather = .55+.45*cos(f-10*h+.42)
      const drift = (.025*sin(f+6*h)+.013*cos(2*f-7*h))*sin(t*PI)
      const ridge = (.008*sin(4*f+8*h)+.004*cos(7*f-5*h))*(.23+.77*sin(t*PI))
      const radius = r+depth*gather+ridge
      return [radius*sin(a),h+drift,(radius*.965)*cos(a)-.007*t,
        (1+(shade-1)*gather)*(1+ridge*13)]
    })
    // One loose, doubled-back roll, higher on the inside. The welt hooks
    // beneath the fold instead of forming a stack of parallel rings.
    cut(upper,0xf9dfb9,[[.208,.111,.54],[.214,.125,.77],[.224,.135,1.02],
      [.246,.137,1.05],[.278,.13,.93],[.298,.132,1.03],[.31,.121,.88],
      [.315,.111,.64],[.299,.104,.51],[.285,.086,.49]],20,([h,r,shade],a)=>{
      const f=side*a, seam=.021*cos(f+.43)+.008*sin(2*f-.6)
      const crease = Math.max(0,cos(3*f+8*h))**6
      const radius = r-.012*crease+.006*sin(5*f+4*h)+.004*sin(f)
      return [radius*sin(a),h+seam+.006*cos(3*f+h*19),
        radius*cos(a)-.008,shade*(1-.29*crease)]
    })
    loft(lower, skin, [[-.069,.045,.059,-.017],[-.033,.084,.102,-.012],
      [.012,.099,.104,-.009],[.052,.101,.109,-.004],[.123,.092,.098,.002],
      [.175,.079,.083,.003],[.272,.061,.063]], 14, .015)

    // The flared glove cuff is slit and bound on one side. The inner
    // wrist crumples where it meets the narrower heel of the palm.
    function cuff([h,r,shade],a) {
      const f = a*side, turned = Math.max(0,1-(h-.177)/.096)
      const edge = .019*cos(f-.35)-.008*sin(2*f)
      const notch = Math.max(0,cos(f+.72))**10
      const radius = r-.012*notch*turned+.004*cos(3*f+9*h)
      return [radius*sin(a),h+turned*(edge+.024*notch)+.004*sin(3*f+8*h),
        radius*.945*cos(a),shade*(1-.39*notch*turned)]
    }
    cut(lower,0x6d3825,[[.173,.088,.48],[.177,.107,.93],[.197,.104,1],
      [.224,.09,.94],[.251,.079,.72],[.269,.086,1],[.286,.074,.58],
      [.301,.079,.89],[.334,.077,.86],[.361,.06,.62]],14,cuff)
    cut(lower,edging,[[.173,.105,.65],[.181,.11,1.07],[.191,.106,.92]],14,cuff)
    cut(lower,dark,[[.242,.086,.74],[.248,.089,.94],[.263,.089,.96],[.268,.085,.72]],14,cuff)
    const snap = cuff([.254,.091,1],side*1.32)
    stud(lower,0xf4b453,snap,.011)

    const fingers = new T.Mesh(sculptHand(T,side,0),matte)
    fingers.castShadow=fingers.receiveShadow=true
    fingers.name=side<0?'Right hand':'Left hand'
    hand.add(fingers)
    return {side,stagger,boot,shin,thigh,ankle:v(),knee:v(),hip:v(),upper,lower,hand,fingers,direction:v(0,0,1),
      shoulder:v(),elbow:v(),bend:v(),axis:v(),wrist:v()}
  })

  // The apron is cut in three layers. The dark wrap shows through the
  // splits in the chestnut front and back skirts when the worker strides.
  const apron = joint()
  // Keep a break between the hem and the boot cuffs so each leg reads
  // separately even when viewed down from the tower camera.
  loft(apron, 0x65402b, [[.517,.414,.271,.017],[.539,.418,.277,.017],
    [.645,.383,.269,.025],[.738,.343,.249],[.867,.315,.227]], 24, .041)
  loft(apron, edging, [[.521,.42,.278,.017],[.54,.422,.28,.017]], 24, .041)
  for (const front of [-1,1]) {
    // Let the hem drop forward in a shallow point. A thin, lighter
    // binding follows the cut edge rather than circling the legs.
    function flap(u,t) {
      const a = u*(.863-.077*t) + (front>0 ? .065 : -.046)
      const drop = (.058*(1-Math.abs(u)**1.55)+.012*sin(4*a))*(1-t)
      const fold = (.011*cos(8*a+t)+.009*sin(5*a))*(1-.81*t)
      return [front*sin(a)*(.436-.092*t+fold), .504+.339*t-drop,
        .02*(1-t)+front*cos(a)*(.307-.044*t+fold)]
    }
    function piece(color,lo,hi,bottom,top,cols,rows,offset=0,rounding=0) {
      const p=[], inds=[], shade=[]
      for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
        const u=lo+(hi-lo)*k/cols
        const t=bottom+(top-bottom)*j/rows+rounding*(2*k/cols-1)**4*(1-j/rows)
        const [x,y,z]=flap(u,t)
        p.push(x,y,z+front*offset)
        // Edge burnishing, oil near the belt and scuffing on raised folds.
        const wear = .14*cos(7*u+t)+.09*sin(16*u-9*t)+.061*sin(13*u+23*t+front)
        shade.push((.935+wear+.16*u**6+.19*(1-t)**5)*(t>.91 ? .76 : 1))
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
  const wheel = v(.181,.602,.297)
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
  // A standing collar closes the gap behind the jaw as the head turns.
  loft(torso, leather, [[.526,.205,.164,.018],[.607,.174,.152,.027],
    [.632,.166,.14,.033],[.646,.161,.135,.033]],20,.023)
  loft(torso, edging, [[.627,.17,.145,.033],[.634,.172,.143,.033],
    [.642,.165,.14,.033]],20)

  const animateFace=sculptGnome({T,head,joint,add,oval,bar,box,ring,hood,piping,faces:room.faces,
    lens,brass,steel,leather,dark,edging})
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
      hammer.name='Smith hammer'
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
      bar(tool, edging, [-.337,1.105,.597], [.337,1.105,.715], .029)
      box(tool, steel, [.069,1.08,.672], [.292,.043,.08], -.173)
      for (let j = 0; j < 10; j++) box(tool, iron, [-.055+j*.027,1.102,.65+j*.0047], [.007,.005,.077], .17)
    } else if (slot === 4) {
      box(tool, brass, [0,.923,.751], [.216,.132,.576])
      for (const s of [-1, 1]) bar(tool, steel, [s*.107,.88,.52], [s*.107,.88,.967], .009)
    }
  }
  finishBatches()
  const clamp01=n=>Math.min(1,Math.max(0,n))
  const smooth = u => u * u * (3 - 2 * u)
  // Bake a fold over each knee into the leather and its fittings. The
  // waistband stays fixed. Only two blend weights change during a step.
  for(const mesh of apron.children){
    const g=mesh.geometry
    g.morphAttributes.position=[]
    g.morphAttributes.normal=[]
    for(const {side} of limbs){
      const p=g.attributes.position.clone()
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        const front=smooth(clamp01((z+.018)/.19))
        const across=.24+.76*smooth(clamp01(.5+side*x/.30))
        const fold=front*across*clamp01((.838-y)/.29)
        const hem=smooth(clamp01((.55-y)/.11))
        p.setXYZ(i,x+.068*x*fold,y+.066*fold,z+(.202-.032*hem)*fold)
      }
      const folded=new T.BufferGeometry().setAttribute('position',p).setIndex(g.index)
      folded.computeVertexNormals()
      g.morphAttributes.position.push(p)
      g.morphAttributes.normal.push(folded.attributes.normal)
    }
    mesh.updateMorphTargets()
  }
  root.userData.dynamic = true
  root.rotation.y = [Math.atan2(-.51,.77), PI/2, PI/2, PI, -PI/2][slot]
  const [right, left] = limbs.map(limb => limb.hand)
  // Centre of the right cornea in the unscaled sculpt. The instruments
  // refer to this point so their barrels stay full-size when the head changes.
  const rightEye = v(-.121,.048,.220)
  // Leave the handle at the hand origin. The arm reaches a separate
  // wrist landmark behind the palm, so a cuff cannot swallow the fingers.
  const frame=new T.Matrix4(),shaft=v(),back=v(),across=v()
  const halfGlove=[matte,portrait]
  function grip(hand,x=0,y=0,z=0,radius=.04) {
    const limb=hand===right?limbs[0]:limbs[1]
    limb.open=0
    limb.flat=false
    limb.radius=Math.min(.056,Math.max(.012,radius))
    limb.direction.set(x,y,z).normalize()
  }
  function relax(hand,amount=1) {
    for(const limb of limbs)if(!hand||hand===limb.hand){
      limb.open=amount
      limb.flat=false
      limb.radius=.04
    }
  }
  function flat(hand) {
    relax(hand)
    const limb=hand===right?limbs[0]:limbs[1]
    limb.flat=true
  }
  const rig = {left, right, torso, head, rightEye, tool, root, grip, relax, flat}
  room.equip?.(slot, rig)
  function segment(bone, a, b, length=.35) {
    bone.position.copy(a)
    scratch.subVectors(b, a)
    bone.scale.y = scratch.length() / length
    bone.quaternion.setFromUnitVectors(up, scratch.normalize())
  }
  const handMidpoint=new T.Quaternion()
  function blendHand(hand,side,step,travel) {
    const from=hand.quaternion
    const to=travelRotation.setFromEuler(travelAngles.set(.38*step,side*(.13+.08*step),.048*side))
    // A grip can cross 180° relative to the swinging arm. Choose its
    // quaternion sign against a fixed, slightly palm-up release pose
    // (0,0,-side*.25,1), so changing the stride cannot reverse the arc.
    const sign=from.w-side*.25*from.z<0?-1:1
    if(travel===1||sign*from.dot(to)>=0){
      from.slerp(to,travel)
      return
    }
    // Three always takes the short path. Split the intended longer arc
    // at its spherical midpoint to keep the angular speed continuous.
    handMidpoint.set(to.x+sign*from.x,to.y+sign*from.y,
      to.z+sign*from.z,to.w+sign*from.w).normalize()
    if(travel<.5)from.slerp(handMidpoint,2*travel)
    else from.copy(handMidpoint).slerp(to,2*travel-1)
  }
  function reach(limb,kind,travel,stride) {
    const {side, shoulder, hand, elbow, axis, bend, upper, lower, wrist, fingers, open, radius} = limb
    fingers.geometry=sculptHand(T,side,kind)
    fingers.material=kind===1?halfGlove:kind===2?portrait:matte
    const weights=fingers.morphTargetInfluences
    weights[0]=limb.flat?0:open
    weights[1]=Math.max(0,(.04-radius)/.028)
    weights[2]=Math.max(0,(radius-.04)/.016)
    weights[3]=limb.flat?1:0
    shoulder.set(side*.339,.419,.022).applyQuaternion(torso.quaternion).add(torso.position)
    function solve(target) {
      axis.subVectors(target, shoulder)
      const armSpan = axis.length()
      axis.normalize()
      bend.set(side*(.82-.43*travel),-.68,-.91)
      bend.addScaledVector(axis, -bend.dot(axis)).normalize()
      elbow.copy(shoulder).lerp(target,.5).addScaledVector(bend, Math.sqrt(Math.max(.002,(.286-.026*travel)**2 - armSpan**2/4)))
    }
    if(!open&&limb.direction.lengthSq()){
      // Roll the fist about the shaft so the heel of the palm points
      // back along the forearm. The fingers stay centred on the handle.
      solve(hand.position)
      shaft.copy(limb.direction)
      back.subVectors(elbow,hand.position)
      across.crossVectors(back,shaft)
      if(across.lengthSq()<1e-6)across.set(0,1,0).cross(shaft)
      if(across.lengthSq()<1e-6)across.set(1,0,0).cross(shaft)
      across.normalize()
      back.crossVectors(shaft,across)
      hand.quaternion.setFromRotationMatrix(frame.makeBasis(across,back,shaft))
    }
    if(travel>0){
      const step=side*stride
      hand.position.lerp(scratch.set(side*(.50+.009*step),.689+.043*step**2-.016*step,
        .094-.219*step),travel)
      blendHand(hand,side,step,travel)
      weights[0]+=travel*(.985-.015*step-weights[0])
      for(let i=1;i<4;i++)weights[i]*=1-travel
    }
    const closed=(1-open)*(1-travel)
    wrist.set(side*(radius+.019)*closed,.092,-.012-.029*closed)
      .applyQuaternion(hand.quaternion).add(hand.position)
    solve(wrist)
    segment(upper, shoulder, elbow)
    segment(lower, elbow, wrist)
  }
  function liftAt(t) {
    // A slower wind-up, accelerating stroke and short rebound. At .60 the
    // .175 m striking face lands exactly on top of the .06 m billet.
    const p = (t + .23) % 1
    if (p < .59) return smooth(p/.59)
    if (p < .83) return 1 - ((p-.59)/.24)**2
    return .124*sin((p-.83)*PI/.17)
  }
  function poseForge(t, working, waiting, moving) {
    const lift = slot === 0 && working ? liftAt(t) : 0
    const pump = working ? .18*sin(t*3) : 0
    const dip = working ? .15*sin(t*2) : .15
    let lean = [.307-.19*lift,.412-.51*pump,.427-.35*dip,.351,.352][slot]
    if (!working) lean = moving ? .09 : .17
    torso.rotation.set(lean, slot === 2 && !moving ? -.24 : -.124*lift, .066*lift)
    const glance = slot === 2 ? -.29+.057*sin(t*1.6) : .09*lift
    head.rotation.set(.135-.55*lean+.036*sin(t*2.5), waiting ? .22*sin(t*.78) : glance, .032*sin(t*1.8))
    tool.visible = hammer.visible = !moving
    if (slot === 0) {
      hammer.position.set(-.34-.152*lift, 1.085+.466*lift, .53-.221*lift)
      hammer.rotation.set(-1.16*lift, hammerYaw-.553*lift, 0, 'YXZ')
      right.position.copy(hammer.position)
      // Lock the roll too. At impact the forearm and handle briefly
      // align and no longer define a unique plane for the knuckles.
      right.quaternion.copy(hammer.quaternion)
      right.rotateZ(.49)
      grip(right)
      left.position.set(.399,1.017,.537)
      grip(left,-.304,-.15,.387,.047)
    } else if (slot === 1) {
      for (const {side, hand} of limbs) {
        if(waiting){
          hand.position.set(side*.447,.777,.24)
          hand.rotation.set(.08,side*.19,0)
          relax(hand)
        }else{
          hand.position.set(side*.347,.90+pump,1.31-Math.sqrt(.64**2-(.01+pump)**2))
          grip(hand,-side,0,0,.044)
        }
      }
    } else if (slot === 2) {
      // Pivot around the immersed tooth so the grips stay clear of the beard
      // at the top of the stroke and the shafts clear the stone rim below.
      tool.rotation.x = -.96*dip
      scratch.set(0,.69,1.2).applyQuaternion(tool.quaternion)
      tool.position.set(0,.69+dip,1.2).sub(scratch)
      for (const {side, hand} of limbs) {
        hand.position.set(side*.155,1.017,.591).applyQuaternion(tool.quaternion).add(tool.position)
        scratch.set(-side*.068,-.107,.20).applyQuaternion(tool.quaternion)
        grip(hand,scratch.x,scratch.y,scratch.z,.032)
      }
    } else if (slot === 3) {
      tool.position.x = working ? .106*sin(t*5) : 0
      for (const {side, hand} of limbs) {
        hand.position.set(side*.216 + tool.position.x,1.105,.656+side*.038)
        grip(hand,-side*.589,0,-side*.103,.029)
      }
    } else {
      const h = working ? (1-cos(t*2.6))*.5 : 0
      tool.position.set(0,.23*h,-.223*h)
      for (const {side, hand} of limbs) {
        hand.position.set(side*.149,.927,.632).add(tool.position)
        hand.rotation.set(-.67,0,0)
        flat(hand)
      }
    }
  }
  // Lock a stance foot to the route, even while the hips round a corner.
  // Lifted feet interpolate between the two fixed footfalls. The pair are
  // half a cycle apart with a brief interval of double support.
  const firstStep=v(),nextStep=v(),footRoll=v()
  function footprint(index,offset,side,route,point){
    const lane=side*.178
    if(!route){
      point.set(lane,0,offset)
      return 0
    }
    const step=route.foot(index)
    const yaw=step.yaw-root.rotation.y
    const dx=step.position[0]-root.position.x,dz=step.position[2]-root.position.z
    const c=cos(root.rotation.y),s=sin(root.rotation.y)
    point.set(dx*c-dz*s+lane*cos(yaw),step.position[1]-root.position.y,
      dx*s+dz*c-lane*sin(yaw))
    return yaw
  }
  function placeLeg(limb,phase,weight,route){
    const {side,boot,shin,thigh,ankle,knee,hip,stagger,bend,axis}=limb
    boot.position.set(side*.248,0,side*stagger)
    let yaw=side*.19,pitch=0
    if(weight>0){
      const cycle=phase/(2*PI)-side*.25
      const p=cycle-Math.floor(cycle)
      const index=2*Math.floor(cycle)+(side>0?1:0)
      const offset=(.25-p)*walkingCycle
      let heading=footprint(index,offset,side,route,firstStep)
      if(p>.56){
        const swing=(p-.56)/.44
        const blend=smooth(swing)
        const heading2=footprint(index+2,offset+walkingCycle,side,route,nextStep)
        const rise=nextStep.y-firstStep.y
        firstStep.lerp(nextStep,blend)
        firstStep.y+=(.105+.38*Math.abs(rise))*sin(PI*swing)**2
        heading+=(heading2-heading)*blend
      }
      boot.position.lerp(firstStep,weight)
      yaw+=(heading+side*.085-yaw)*weight
      // Roll onto the sole from the heel, then lift the heel around
      // the ball of the foot. The pivot itself stays on the floor.
      pitch=weight*(.39*smooth(clamp01((p-.425)/.171))-.54*smooth(clamp01((p-.596)/.354))
        -.15*(1-smooth(clamp01(p/.091))))
      const pivot=pitch>0?.281:-.16
      footRoll.set(0,pivot*sin(pitch),pivot*(1-cos(pitch))).applyAxisAngle(up,yaw)
      boot.position.add(footRoll)
    }
    boot.rotation.set(pitch,yaw,0,'YXZ')
    ankle.set(0,.174,0).applyQuaternion(boot.quaternion).add(boot.position)
    hip.set(torso.position.x+side*.169,torso.position.y-.015,
      side*.053*weight*sin(phase))
    axis.subVectors(hip,ankle)
    const span=axis.length()
    axis.normalize()
    bend.set(side*.12,0,1)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    // A soft knee at full extension avoids a pop on landing.
    const slack=(.64+.023*weight)**2-span*span
    const flex=.5*Math.sqrt(.5*(slack+Math.sqrt(slack*slack+.00036)))
    knee.copy(ankle).lerp(hip,.47).addScaledVector(bend,flex)
    segment(shin,ankle,knee,.296)
    segment(thigh,knee,hip,.338)
  }
  const travelRotation=new T.Quaternion(),travelAngles=new T.Euler()
  function blendRotation(bone,x,y,z,amount){
    travelRotation.setFromEuler(travelAngles.set(x,y,z))
    bone.quaternion.slerp(travelRotation,amount)
  }
  function update(t, {waiting = false, moving = false, stridePhase = t*4*PI/walkingCycle,
    strideWeight=1,route,benchBlend=0,identity = slot,provider,lensHue} = {}) {
    dress(identity,provider,lensHue)
    animateFace(t,identity,moving)
    const amplitude=moving?strideWeight:0
    const travel=moving?1-benchBlend:0
    const working=!waiting&&travel<1
    const stride=amplitude*sin(stridePhase-.12)
    const support=-cos(stridePhase-.16)*amplitude
    const bounce=amplitude*(.021*cos(2*stridePhase-.32)-.009)
    const breath=sin(t*2+slot)*.009
    torso.position.set(.042*support,hipHeight+breath+bounce,0)
    head.position.set(0,neckHeight,.076)
    apron.position.set(.032*support,bounce+.012*amplitude,0)
    apron.rotation.set(.036*amplitude,-.104*stride,.023*support)
    relax()
    if (room.pose) {
      // The room owns the grips and gaze. The common skeleton solves elbows
      // after posing so tools stay in the hands throughout the work cycle.
      tool.visible = working&&!moving
      torso.rotation.set(.17,0,0)
      head.rotation.set(.045+.036*sin(t*2.5), waiting ? .22*sin(t*.78) : 0, .032*sin(t*1.8))
      for (const {side, hand} of limbs) {
        if (working) hand.position.set(side*.23,1.03,.62)
        else hand.position.set(side*.447,.777,.24)
        hand.rotation.set(0,0,0)
      }
      if (working) room.pose(slot,t,rig)
      else room.rest?.(slot,t,rig)
    } else poseForge(t,working,waiting,travel===1)
    head.rotation.x-=.49*Math.max(0,torso.rotation.x+head.rotation.x-.056)
    if(moving){
      tool.visible=hammer.visible=false
      // Hips lead the stride, shoulders counter-rotate, gaze stays level.
      blendRotation(torso,.055+.043*amplitude,.112*stride,.048*support,travel)
      blendRotation(head,-.031-.018*amplitude*cos(2*stridePhase),-.082*stride,-.034*support,travel)
      head.position.lerp(scratch.set(0,neckHeight-bounce*.41,.076),travel)
    }
    for (const [i,limb] of limbs.entries()) {
      placeLeg(limb,stridePhase,amplitude,route)
      const fold=amplitude*clamp01((limb.knee.z-.045)/.24)
      for(const mesh of apron.children)mesh.morphTargetInfluences[i]=fold
      reach(limb,Math.abs(identity)%3,travel,stride)
    }
  }
  update(0)
  // Height used to project the selection target in both room and bridge
  // views, from the boot sole to the top of the curled felt cap.
  return { root, update, height:hipHeight+neckHeight+capHeight*head.scale.y }
}

// A hand is one indexed mesh. All poses have the same topology, allowing
// the fingers to fit a range of tool diameters without allocating per frame.
// +Z runs from little finger to index, +Y towards the forearm. Model the
// left hand once, mirroring the surface winding for the right.
const handShapes=new Map()
function sculptHand(T,side,kind) {
  const key=kind*2+(side>0?1:0)
  if(handShapes.has(key))return handShapes.get(key)
  const {sin,cos,PI}=Math
  const v=(...xyz)=>new T.Vector3(...xyz)
  const indices=[],bare=[],colors=[]
  const hide=new T.Color(kind===1?0x70492e:0x8c4d29)
  const skin=new T.Color(0xffebdd),nail=new T.Color(0xffe8df)
  function build(radius,open=false,base=false,flat=false) {
    const points=[]
    function connect(ring,next,faces){
      if(!base)return
      for(let j=0;j<ring.length;j++){
        const k=(j+1)%ring.length
        faces.push(ring[j],ring[k],next[j],ring[k],next[k],next[j])
      }
    }
    function surface(rows,sides,sample,neighbour=null) {
      const palm=sides===36
      const rings=[]
      let faces=indices
      for(let i=0;i<rows;i++){
        const ring=[]
        for(let j=0;j<sides;j++) {
          const angle=2*PI*j/sides-(palm?PI/3:0)
          const [p,color,light]=sample(i,angle)
          if(!i&&neighbour&&j>=8&&j<=10){
            // The last three vertices on the little-finger side of a
            // knuckle also belong to the finger next to it.
            const shared=neighbour[12-j]
            ring.push(shared)
            p.x*=side
            p.lerp(v().fromArray(points,3*shared),.5).toArray(points,3*shared)
            continue
          }
          ring.push(points.length/3)
          points.push(side*p.x,p.y,p.z)
          if(!base)continue
          const skinTone=color!==hide
          const gain=(skinTone?.88:1.63)*light*(color===nail?1.32:1)
          colors.push(color.r*gain,color.g*gain,color.b*gain)
          faces=skinTone&&kind===1?bare:indices
        }
        if(i)connect(rings[i-1],ring,faces)
        rings.push(ring)
      }
      if(base){
        const end=palm?rings[0]:rings.at(-1)
        for(let j=1;j<sides-1;j++){
          if(palm)indices.push(end[0],end[j+1],end[j])
          else faces.push(end[0],end[j],end[j+1])
        }
      }
      return rings
    }
    // Flatter at the metacarpals, fuller at the heel. The four ridges
    // converge towards the wrist and continue into the knuckles.
    const palm=[
      [.119,.049,.05,-.017,.69],[.092,.052,.061,-.013,.79],
      [.073,.052,.067,-.008,.9],[.052,.05,.077,-.006,1],
      [.034,.045,.085,-.003,1.03],[.019,.042,.089,0,1],
      [.005,.04,.092,0,1.08]
    ]
    const palmRings=surface(palm.length,36,(i,a)=>{
      const [y,rx,rz,z,w]=palm[i],q=sin(a),d=cos(a)
      const ridge=-cos(q*PI*4+.08),back=Math.max(0,d)
      const f=Math.min(1,i/6)
      const crease=(1-ridge)*back*f
      const x=flat?.014*(1-f):open?.009*f:radius+.035-.015*(1-f)
      const p=v(x+rx*d*(1+.26*q*q)-.0037*crease,y+.018*q*q*f-.004*q*f,
        z+rz*q*(1+.14*d*d)-(open?0:.027*(1-f)))
      return [p,kind===2?skin:hide,w*(1-.13*crease+.11*back)]
    })
    // Rounded pads, narrower joint creases and a slightly raised nail.
    // The local cross section turns with each phalanx, including the tip.
    function digit(path,width,thumb=false,neighbour=null) {
      const points=path.map(xyz=>v(...xyz))
      const profiles=[1.13,1.15,1.03,.95,1.012,.92,.94,.88,.82,.87,.79,.75,.6,.34,.065]
      const light=[1.07,1.04,1,.85,1.13,.76,1.04,.97,.75,1.08,.94,1.12,1.15,.97,.8]
      const axis=v(),across=v(),lateral=v()
      return surface(points.length,12,(i,a)=>{
        axis.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]).normalize()
        if(thumb)across.set(0,0,1).addScaledVector(axis,-axis.z).normalize()
        else across.set(-axis.y,axis.x,0).normalize()
        lateral.crossVectors(axis,across)
        const c=cos(a),s=sin(a),exposed=kind===2||kind===1&&i>4
        const edge=kind===1&&i===4
        const cap=exposed&&i>=10&&i<=13&&c>.6
        const root=thumb?[.51,.91,1.12,1.16][i]??1:i===0?1.19:1
        const r=width*profiles[i]*root*(edge?1.13:exposed?.92:1)
        const p=points[i].clone().addScaledVector(across,r*c*(1+.16*s*s)+(cap?.0016:0))
          .addScaledVector(lateral,r*s*(1+.12*c*c))
        const shade=light[i]*(1-(thumb?.18:.43)*s**6+.11*c)
        return [p,cap?nail:exposed?skin:hide,shade*(edge?1.34:1)]
      },neighbour)[0]
    }
    const roots=[]
    for(let n=0;n<4;n++){
      const z=[-.069,-.025,.022,.068][n],width=[.0205,.023,.024,.0227][n]
      const top=[-.015,-.031,-.037,-.029][n]
      const length=[.121,.148,.156,.143][n]
      // Each digit has a different resting arc. The index opens furthest,
      // while the shorter little finger folds back towards the palm.
      const arc=[1.22,1.1,.89,.64][n],fan=[-.019,-.008,.004,.018][n]
      const r=radius+width*.95
      const path=[]
      for(const f of [0,.097,.18,.33,.39,.431,.5,.598,.65,.704,.766,.838,.913,.973,1]){
        if(flat){
          path.push([-.007-.011*f,top-length*f,z+fan*1.6*f])
        }else if(open){
          const angle=arc*(.12+.39*f+.45*Math.max(0,f-.4))
          path.push([.016-length*f*sin(angle),top-length*f*cos(angle),z+fan*f])
        }else{
          const u=.19+f*[2.91,3.21,3.36,3.17][n]
          // The tips curl back under the thumb. A narrow pen draws the
          // fingertip closer to the palm than a heavy wrapped haft.
          const offset=Math.max(0,f-.67)*3
          path.push([(r+.01*(1-f))*cos(u),-r*sin(u)+.007*offset,z+(n-1.5)*.003*f])
        }
      }
      roots.push(digit(path,width,false,roots.at(-1)))
    }
    // Walk the outer perimeter of the four joined knuckles. Interpolate
    // the final two palm rings into it to blend the tendons into the web.
    const [little,ring,middle,index]=roots
    const edge=[...little.slice(0,3),ring[11],...ring.slice(0,3),middle[11],...middle.slice(0,3),
      index[11],...index.slice(0,9),...middle.slice(5,9),...ring.slice(5,9),...little.slice(5)]
    for(const [row,blend] of [[5,.24],[6,.63]]){
      palmRings[row].forEach((id,j)=>{
        const p=v().fromArray(points,3*id),target=v().fromArray(points,3*edge[j])
        p.lerp(target,blend).toArray(points,3*id)
      })
    }
    connect(palmRings.at(-1),edge,indices)
    // Three slender welts fan out from the leather cuff. Follow the
    // existing palm vertices so the seams flex with the back of the hand.
    if(kind!==2)for(const j of [3,6,9]){
      surface(6,6,(i,a)=>{
        const p=v().fromArray(points,3*palmRings[i+1][j])
        const width=i===0||i===5?.0005:.0027
        p.x=p.x*side+width*cos(a)
        p.z+=width*sin(a)
        return [p,hide,.64+1.35*Math.max(0,cos(a))**3]
      })
    }
    // The opposing thumb crosses the index, with a broad thenar pad.
    const r=radius+.025
    const thumb=open?
      [[.003,.057,.019],[-.011,.044,.03],[-.019,.03,.05],[-.027,.016,.068],
       [-.04,.003,.09],[-.05,-.012,.096],[-.059,-.024,.101],[-.066,-.035,.104],
       [-.07,-.043,.105],[-.076,-.052,.106],[-.08,-.061,.106],[-.082,-.068,.105],
       [-.084,-.075,.103],[-.084,-.08,.101],[-.084,-.082,.10]]:
      [[r,.052,.025],[r-.008,r,.042],[.035,r+.009,.063],[.015,r+.012,.074],
       [-.01,r+.01,.076],[-.03,r+.005,.072],[-.049,r,.064],[-r-.009,r-.012,.057],
       [-r-.016,r-.022,.052],[-r-.023,.033,.046],[-r-.025,.025,.042],[-r-.026,.015,.038],
       [-r-.026,.007,.034],[-r-.025,.002,.032],[-r-.024,-.001,.031]]
    if(flat)for(const p of thumb){
      p[0]=-.005+.18*p[0]
      p[2]=p[2]*1.24
    }
    digit(thumb,.028,true)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    if(base){
      const leatherCount=indices.length
      if(bare.length){
        indices.push(...bare)
        g.addGroup(0,leatherCount,0)
        g.addGroup(leatherCount,bare.length,1)
      }
      if(side<0)for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]]
    }
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  const g=build(.04,false,true)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const targets=[build(.04,true),build(.012),build(.056),build(.04,true,false,true)]
  // Unwrap the entire hand with the fingers extended. The same coordinates
  // cross the web and all four knuckles, even when curled into a fist.
  const flat=targets[3].attributes.position,uv=[],fingertips=new Set(bare)
  for(let i=0;i<flat.count;i++){
    const x=side*flat.getX(i),y=flat.getY(i),z=flat.getZ(i)
    // The leather and the bare forehead share the upper left of each map.
    if(kind!==2&&!fingertips.has(i))uv.push(.229+1.19*z+.33*x,.79+1.12*y-.25*x)
    else uv.push(.165+.358*z+.096*x,.89+.316*y-.071*x)
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  for(const attribute of ['position','normal'])
    g.morphAttributes[attribute]=targets.map(t=>t.attributes[attribute])
  handShapes.set(key,g)
  return g
}
