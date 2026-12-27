// The four openings share the front plane of the masonry at z = 0.
// Room coordinates run from (0, 0) at top left to (1, 1) at bottom right.
// Room IDs stay in journal order, independent of their physical tower.
// Both halls run from the underside of the bridge to one common floor.
// Their widths differ and only the Observatory's roof drum steps up.
const hallHeight=9.4,hallCenter=-.4-hallHeight/2
export const lowerFloor=-.4-hallHeight
export const towerSizes=[[16.5,12],[19.8,10.6],[17.8,hallHeight],[14.6,hallHeight]]
export const towerOpenings=[[9.9,7.5],[-11.5,5.7],[-11.5,hallCenter],[9.9,hallCenter]]
export const towerKeeps=[2,3].map(n=>{
 const x=towerOpenings[n][0],[width,height]=towerSizes[n]
 return {s:Math.sign(x),edge:Math.abs(x)+width/2,height}
})

export function towerProjection({width,height,angles,zoom,panX,panY,travel}){
 const {sin,cos,min,abs}=Math
 const f=travel?.fraction??0
 const [yaw,tilt]=angles
 const az=(-.17+(yaw+.24)*.56)*(1-f),pitch=(.153+(tilt-.49)*.83)*(1-f)
 const dx=cos(az),dz=sin(az),up=cos(pitch),lift=sin(pitch)
 // Include the return walls, roof finials and plinth. Reserve the same
 // margin for both ends of the building as the ridge turns into view.
 const span=42.1*dx+5.65*abs(dz)+.9
 // An oblique projection keeps the cut face square to the screen. Only
 // depth, never the horizontal span of the facade, affects screen height.
 const depthRise=lift/dx
 const heightNeeded=25.1*up+2.15*depthRise+1.1
 const scale=min(width/span,height/heightNeeded)*zoom
 const [fx,fy]=travel?towerOpenings[travel.room]:[0,0]
 // Straighten the front plane as it fills the viewport. The perspective
 // lens inside it varies with the opening's aspect ratio all the way in.
 const [fw,fh]=towerSizes[travel?.room??0]
 const sx=scale*(1-f)+width/fw*f
 const sy=scale*(1-f)+height/fh*f
 const cx=width/2+(panX+(1.6*dx-1.4*dz)*scale)*(1-f)-fx*dx*sx*f
 const cy=height/2+(panY+scale*.95*up)*(1-f)+fy*up*sy*f
 function project(x,y,z=0){
   return [cx+sx*(x*dx-z*dz),cy-sy*(y*up-z*depthRise)]
 }
 function roomPoint(n,u,v){
   const [x,y]=towerOpenings[n],[w,h]=towerSizes[n]
   return project(x+(u-.5)*w,y+(.5-v)*h)
 }
 function roomSize(n){return [sx*towerSizes[n][0],sy*towerSizes[n][1]]}
 function pick(u,v){
   const x=(u-cx)/(sx*dx),y=(cy-v)/(sy*up)
   return towerOpenings.findIndex(([a,b],n)=>Math.abs(x-a)<=towerSizes[n][0]/2&&Math.abs(y-b)<=towerSizes[n][1]/2)
 }
 const medals=[-3.2,-1.9,1.9,3.2].map(x=>project(x,0,.51))
 const radius=Math.min(23,scale*.48)
 function badgeAt(x,y){
   let nearest=-1,limit=radius+4
   for(const [i,[u,v]] of medals.entries()){
     const d=Math.hypot(x-u,y-v)
     if(d<limit){nearest=i;limit=d}
   }
   return nearest
 }
 function aim(camera){
   camera.position.set(dz*up*55,lift*55,dx*up*55)
   camera.lookAt(0,0,0)
   camera.left=-cx/sx;camera.right=(width-cx)/sx
   camera.top=cy/sy;camera.bottom=(cy-height)/sy
   camera.updateProjectionMatrix()
   // Cancel the x slope from combining yaw with pitch while retaining
   // parallax on the return walls. Match project() and its inverse pick().
   const projection=camera.projectionMatrix
   projection.elements[1]=projection.elements[5]*dz*depthRise
   camera.projectionMatrixInverse.copy(projection).invert()
   camera.updateMatrixWorld()
 }
 return {aim,project,roomPoint,pick,badgeAt,medals,radius,roomSize,
   tilt:pitch,yaw:az,scale}
}
