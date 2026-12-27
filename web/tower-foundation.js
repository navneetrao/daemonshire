import {towerKeeps} from './tower-camera.js'

// Each keep has its own rocky outcrop. The ravine runs all the way down
// between them, so both crossings stand clear of the mountain sky.
// Set the viaduct and watchtowers behind the cut face for parallax.
export function buildFoundation({T,scene,box,mesh,cylinder,stone,group,mat,random}){
 const {PI,sin,cos}=Math
 const slate=mat.stone.clone(),rock=mat.darkstone.clone(),cap=mat.trim.clone()
 slate.color.set(0x546180)
 rock.color.set(0x5c6581)
 cap.color.set(0x8896ac)
 const roof=mat.copper.clone();roof.color.set(0x335168)
 const window=new T.MeshStandardMaterial({color:0xf6b85b,emissive:0xff9828,emissiveIntensity:1.6})
 const base=group(scene,0,0,-1.84),inner=1.81
 const boulder=new T.DodecahedronGeometry(1)
 for(const {s:side,edge,height} of towerKeeps){
   const foot=group(base,0,-height-2.16,0)
   const width=edge+1.46-inner,bays=side<0?13:11,bayWidth=width/bays
   // The bottom plinth projects just beyond the load-bearing masonry.
   box(foot,rock,side*(inner+width/2),-11,0,width,22,3.86)
   for(let i=0;i<bays;i++){
     const h=1.6+random()*1.3,x=side*(inner+(i+.5)*bayWidth)
     stone(foot,slate,x,-h/2,.95,bayWidth-.005,h,2.13)
     if(i%2===0){
       box(foot,rock,x,-5.53,1.81,.68,11,.85)
       box(foot,cap,x,-.11,1.88,.91,.22,.97)
     }
   }
   const footing=group(foot,side*(edge+.9),0,1.52)
   cylinder(footing,rock,0,-6,0,.97,1.77,12,8).rotation.y=PI/8
   for(const y of [-.09,-.44,-2.17,-5.11]){
     const r=1.1-y*.068
     cylinder(footing,slate,0,y,0,r,r+.06,.21,8).rotation.y=PI/8
   }
   const span=group(foot,side*(edge+.6),2.53,-1.63)
   span.rotation.y=side*.27
   // Tapered voussoirs meet in a keystone beneath each stretch of parapet.
   for(let bay=0;bay<4;bay++){
     const x0=bay*5.27
     box(span,rock,side*x0,-6.66,0,.92,13,1.09)
     for(let i=0;i<15;i++){
       const a=(i+.5)*PI/15
       const block=box(span,i===7?cap:slate,side*(x0+2.635+2.62*cos(a)),-2.77+2.62*sin(a),0,
         .62,i===7?.72:.53,1.05,.025)
       block.rotation.z=side*(a-PI/2)
       const y=2.76-Math.sqrt(Math.max(0,2.64**2-((i-7)*.352)**2))
       box(span,rock,side*(x0+(i+.5)*.352),-y*.5,0,.354,y,.884)
     }
     box(span,slate,side*(x0+2.635),.055,0,5.27,.383,1.23)
     box(span,cap,side*(x0+2.635),.266,0,5.27,.082,1.31)
     for(let i=0;i<9;i++)box(span,slate,side*(x0+i*.585),.446,.39,.31,.318,.332)
     if(bay===1||bay===3){
       const g=group(span,side*x0,0,0)
       const top=bay===1?(side<0?3.02:1.85):4.54
       const course=(m,y,r,b,h)=>cylinder(g,m,0,y,0,r,b,h,10)
       course(rock,top*.5-6,.756,1.175,top+12)
       for(const y of [-1,.29,top-.14,top+.166])course(cap,y,.877,.915,.16)
       for(let i=0;i<10;i++){
         const a=i*PI/5,p=group(g,0,top-.91,0)
         p.rotation.y=a
         box(p,slate,0,0,.757,.267,.991,.055)
         box(p,(i+side)%3?window:mat.black,0,0,.795,.104,.665,.027)
         box(p,cap,0,-.371,.801,.221,.089,.081)
       }
       course(roof,top+1.12,.27,1.025,1.96)
       course(mat.brass,top+2.09,.3,.31,.064)
       course(slate,top+2.53,.023,.283,.85)
       course(mat.brass,top+3.09,.011,.053,.48)
     }
   }
   // Stagger the cliff faces under the viaducts and into the depths
   // visible on a portrait display. Keep the full rotated rock outside
   // the gap, even when the far edge of a tower swings into view.
   for(let i=0;i<40;i++){
     const w=1+random()*3,d=1+random()*1.9,y=-2.54-random()*4.6
     const x=inner+.68+Math.max(w,d)+random()*29.8
     const ridge=mesh(foot,boulder,i%4?rock:slate,side*x,y,random()*4-1)
     ridge.scale.set(w,Math.min(-.16-y,1+random()*3),d)
     ridge.rotation.y=random()*PI
   }
   for(let j=0;j<11;j++){
     const x=side*(5.4+j*3.25),top=-3.1-random()*2.9
     const cliff=mesh(foot,boulder,j%3?rock:slate,x,top-30,random()*1.3-.42)
     cliff.scale.set(3.14,31,2.95)
     cliff.rotation.y=random()*PI
   }
 }
 base.traverse(o=>{o.castShadow=o.receiveShadow=false})
}
