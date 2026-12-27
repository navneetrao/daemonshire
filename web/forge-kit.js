// Derive fine relief once per repeating texture. The source image supplies
// grain and worn edges, while the original colour and roughness stay intact.
export function surfaceNormals(T,map){
 const image=map?.image
 if(!image?.width||!image.height)return null
 let {width:w,height:h,data:rgba}=image
 if(!rgba){
   if(typeof document==='undefined')return null
   // Limit the four additional mip chains to about 12 MiB in total.
   const scale=Math.min(1,768/Math.max(w,h))
   w=Math.max(1,Math.round(w*scale));h=Math.max(1,Math.round(h*scale))
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   if(!ctx)return null
   ctx.drawImage(image,0,0,w,h)
   try{rgba=ctx.getImageData(0,0,w,h)?.data}
   catch(error){if(error.name==='SecurityError')return null;throw error}
 }
 if(rgba?.length!==4*w*h)return null
 const height=new Float32Array(w*h),pixels=new Uint8Array(w*h*4)
 let seed=7289
 for(let i=0;i<height.length;i++){
   const k=4*i,luma=(.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2])/255
   // Dark cracks fall away more sharply than the highlights on a flat face.
   // Perturb height rather than normal direction so the grain has real slopes.
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   height[i]=luma*(1.35-.53*luma)+(seed/4294967296-.5)*.033
 }
 // A wrapped Sobel derivative is continuous across repeated tile edges.
 // In a flipped DOM image the positive V axis points towards smaller rows.
 const ySign=map.flipY?1:-1
 for(let y=0;y<h;y++){
   const row=y*w,up=(y?y-1:h-1)*w,down=(y+1===h?0:y+1)*w
   for(let x=0;x<w;x++){
     const left=x?x-1:w-1,right=x+1===w?0:x+1
     const a=height[up+left],b=height[up+right],c=height[down+left],d=height[down+right]
     const dx=.62*(a-b+c-d+2*(height[row+left]-height[row+right]))
     const dy=.62*ySign*(c+d-a-b+2*(height[down+x]-height[up+x]))
     const gain=127.5/Math.sqrt(1+dx*dx+dy*dy),k=4*(row+x)
     pixels[k]=Math.round(127.5+dx*gain)
     pixels[k+1]=Math.round(127.5+dy*gain)
     pixels[k+2]=Math.round(127.5+gain)
     pixels[k+3]=255
   }
 }
 const normals=new T.DataTexture(pixels,w,h)
 normals.colorSpace=T.NoColorSpace;normals.flipY=map.flipY
 normals.wrapS=normals.wrapT=T.RepeatWrapping
 normals.repeat.copy(map.repeat);normals.offset.copy(map.offset)
 normals.center.copy(map.center);normals.rotation=map.rotation
 normals.anisotropy=map.anisotropy
 normals.magFilter=T.LinearFilter;normals.minFilter=T.LinearMipmapLinearFilter
 normals.generateMipmaps=true;normals.needsUpdate=true
 return normals
}

// Forge world units are metres. Local up is +Y and the rear wall sits at Z = -5.
export function forgeKit(T,scene,textures){
 let seed=452
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const {stone:rock,floor}=textures
 const relief=(map,strength,bumpScale,bumpMap=map)=>map.surfaceNormals?
   {normalMap:map.surfaceNormals,normalScale:new T.Vector2(strength,strength)}:{bumpMap,bumpScale}
 const finish=(color,roughness,metalness,map,strength,bumpScale)=>new T.MeshStandardMaterial({
   color,roughness,metalness,...map&&{map,...relief(map,strength,bumpScale)}
 })
 const mat={
   stone:finish(0xe0dfdf,.79,.02,rock,.84,.036),
   darkstone:finish(0x898889,.87,0,rock,.68,.025),
   trim:finish(0xf4e7d7,.68,.035,rock,.49,.019),
   iron:finish(0x474247,.54,.71),steel:finish(0x96979b,.39,.77),
   copper:finish(0xb06b44,.46,.7),gold:finish(0xfcc566,.33,.75),
   brass:finish(0xd39747,.42,.72),black:finish(0x1d1818,.88,.05),
   wood:textures.wood?finish(0xf5dcbd,.72,.035,textures.wood,.46,.014):finish(0x80502d,.76,.06,rock,.34,.012),
   floor:finish(0xa4a7b5,.53,.07,floor,.95,.068)
 }
 // Break up the gloss, preserving the deeper pits between worn flagstones.
 mat.floor.roughnessMap=floor.clone()
 mat.floor.roughnessMap.colorSpace=T.NoColorSpace
 mat.floor.roughness=1
 const wear=textures.metal.clone()
 wear.colorSpace=T.NoColorSpace
 for(const m of [mat.iron,mat.steel,mat.gold,mat.brass,mat.copper]){
   m.map=textures.metal
   Object.assign(m,relief(textures.metal,.28,.011,wear))
   m.color.multiplyScalar(1.87)
   m.roughnessMap=wear;m.roughness*=1.56
 }
 function group(parent,x=0,y=0,z=0){
   const g=new T.Group()
   parent.add(g);g.position.set(x,y,z)
   return g
 }
 function mesh(parent,geometry,material,x=0,y=0,z=0){
   const obj=new T.Mesh(geometry,material)
   obj.position.set(x,y,z);parent.add(obj)
   obj.receiveShadow=obj.castShadow=true
   return obj
 }
 // Bevel the outer ring of each face. Noise is a function of the vertex
 // position so adjacent faces keep exactly the same corners.
 function block(w,h,d,r,chipped=false){
   if(!r)return new T.BoxGeometry(w,h,d)
   const geo=new T.BoxGeometry(1,1,1,3,3,3)
   const {position,normal,uv}=geo.attributes
   const v=new T.Vector3(),n=new T.Vector3(),u=random(),a=random()
   r=Math.min(r,w*.47,h*.47,d*.47)
   for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i)
     n.set(Math.abs(v.x)>.4?Math.sign(v.x):0,Math.abs(v.y)>.4?Math.sign(v.y):0,Math.abs(v.z)>.4?Math.sign(v.z):0).normalize()
     const radius=chipped?r*(.78+.32*Math.sin(v.x*38+v.y*27+v.z*21+u*40)):r
     v.set(Math.sign(v.x)*(w/2-r),Math.sign(v.y)*(h/2-r),Math.sign(v.z)*(d/2-r)).addScaledVector(n,radius)
     position.setXYZ(i,v.x,v.y,v.z)
     if(chipped){
       const axis=Math.floor(i/32)
       uv.setXY(i,u+(axis===0?v.z:v.x)*.59,a+(axis===1?v.z:v.y)*.59)
     }
     normal.setXYZ(i,n.x,n.y,n.z)
   }
   return geo
 }
 const box=(p,m,x,y,z,w,h,d,r=0)=>mesh(p,block(w,h,d,r),m,x,y,z)
 const stone=(p,m,x,y,z,w,h,d)=>mesh(p,block(w,h,d,.029+random()*.029,true),m,x,y,z)
 const cylinder=(p,m,x,y,z,r,b,h,n=16)=>mesh(p,new T.CylinderGeometry(r,b,h,n),m,x,y,z)
 function rod(p,m,a,b,r,sides=10){
   const dir=new T.Vector3().subVectors(b,a)
   const obj=cylinder(p,m,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,r,dir.length(),sides)
   obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
   return obj
 }
 return {T,scene,mat,box,stone,cylinder,rod,mesh,group,random,textures,batch:root=>batchForge(T,root)}
}

// Bake fixed objects by material. Transparent effects and animated subtrees
// retain their own transforms and draw order.
export function batchForge(T,scene){
 const buckets=new Map()
 scene.updateMatrixWorld(true)
 function collect(node){
   if(node.userData.dynamic||!node.visible)return
   const m=node.material
   if(node.isMesh&&!node.isInstancedMesh&&!Array.isArray(m)&&!m.transparent&&!m.isShaderMaterial&&
      !m.vertexColors&&node.geometry.attributes.normal&&node.geometry.attributes.uv){
     const key=[m.id,node.castShadow,node.receiveShadow,node.renderOrder].join('/')
     if(!buckets.has(key))buckets.set(key,[])
     buckets.get(key).push(node)
   }
   for(const child of node.children)collect(child)
 }
 collect(scene)
 for(const objects of buckets.values()){
   if(objects.length<2)continue
   const first=objects[0],out=new T.BufferGeometry()
   let vertices=0,indices=0
   for(const {geometry:g} of objects){
     vertices+=g.attributes.position.count
     indices+=g.index?.count??g.attributes.position.count
   }
   const position=new T.BufferAttribute(new Float32Array(vertices*3),3)
   const normal=new T.BufferAttribute(new Float32Array(vertices*3),3)
   const uv=new T.BufferAttribute(new Float32Array(vertices*2),2)
   const index=new (vertices>65535?Uint32Array:Uint16Array)(indices)
   const vec=new T.Vector3(),matrix=new T.Matrix3()
   let start=0,at=0
   for(const obj of objects){
     const g=obj.geometry,attr=g.attributes
     const count=attr.position.count
     matrix.getNormalMatrix(obj.matrixWorld)
     for(let i=0;i<count;i++){
       vec.fromBufferAttribute(attr.position,i).applyMatrix4(obj.matrixWorld)
       position.setXYZ(i+start,vec.x,vec.y,vec.z)
       vec.fromBufferAttribute(attr.normal,i).applyNormalMatrix(matrix)
       normal.setXYZ(i+start,vec.x,vec.y,vec.z)
       uv.setXY(i+start,attr.uv.getX(i),attr.uv.getY(i))
     }
     for(let i=0;i<(g.index?.count??count);i++)index[at++]=start+(g.index?g.index.getX(i):i)
     start+=count
   }
   out.setAttribute('position',position);out.setAttribute('normal',normal);out.setAttribute('uv',uv)
   out.setIndex(new T.BufferAttribute(index,1))
   const merged=new T.Mesh(out,first.material)
   merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow;merged.renderOrder=first.renderOrder
   scene.add(merged)
   for(const obj of objects){
     // Some meshes are also pivots for non-batched child objects.
     while(obj.children.length)scene.attach(obj.children[0])
     obj.removeFromParent()
   }
 }
}
