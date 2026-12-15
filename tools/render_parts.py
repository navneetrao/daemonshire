import bpy as B, math as M, os
from mathutils import Vector
from math import pi,cos,sin
B.ops.wm.read_factory_settings(use_empty=True)
s=B.context.scene
s.render.engine='CYCLES';s.cycles.samples=int(os.getenv('SAMPLES','5'));s.cycles.use_denoising=True
s.cycles.max_bounces=3;s.cycles.transparent_max_bounces=3
s.render.film_transparent=True
s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=B.data.worlds.new('Twilight');s.world.color=(.24,.32,.52)
C={}
def mat(h):
 if h not in C:
  m=B.data.materials.new(h);m.use_nodes=True
  col=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
  bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=col
  if h.endswith('*'):
   bs.inputs['Emission Color'].default_value=col;bs.inputs['Emission Strength'].default_value=10 if h=='ffba51*' else 3.5
  if h=='efa942':bs.inputs['Metallic'].default_value=.52
  C[h]=m
 return C[h]
gold='efa942';black='281829'
templates={}
prototypes={}
s.cycles.max_bounces=5
s.world.color=(.072,.122,.31)
s.cycles.sample_clamp_indirect=4

def shape(kind,x,y,z,a,b,d,h,rot=(0,0,0),bev=0):
 key=(kind,a,b,d,h,bev)
 if key not in templates:
  if kind not in prototypes:
   if kind=='cube': B.ops.mesh.primitive_cube_add(size=1)
   if kind=='ball': B.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.5)
   if kind=='cyl': B.ops.mesh.primitive_cylinder_add(vertices=32,radius=.5,depth=1)
   if kind=='cone': B.ops.mesh.primitive_cone_add(vertices=32,radius1=.5,depth=1)
   ob=B.context.object; prototypes[kind]=ob.data.copy()
  else:
   ob=B.data.objects.new(kind,prototypes[kind].copy());s.collection.objects.link(ob)
  for v in ob.data.vertices:v.co.x*=a;v.co.y*=b;v.co.z*=d
  ob.data.materials.append(mat(h))
  if kind=='ball':
   for p in ob.data.polygons:p.use_smooth=True
  if bev:
   m=ob.modifiers.new('Soft edges','BEVEL');m.width=bev;m.segments=3
  templates[key]=ob
 else:
  ob=templates[key].copy();s.collection.objects.link(ob)
 ob.location=(x,y,z);ob.rotation_euler=rot
 return ob
def box(x,y,z,a,b,d,h,bv=.04,rot=(0,0,0)):return shape('cube',x,y,z,a,b,d,h,rot,bv)
def ball(x,y,z,a,b,d,h,rot=(0,0,0)):return shape('ball',x,y,z,a,b,d,h,rot)
def cyl(x,y,z,r,d,h,rot=(0,0,0)):return shape('cyl',x,y,z,2*r,2*r,d,h,rot,min(.026,d/6,r/3))
def cone(x,y,z,r,d,h,rot=(0,0,0)):return shape('cone',x,y,z,2*r,2*r,d,h,rot)
def rod(a,b,r,h):
 v=Vector(b)-Vector(a);cyl(*((Vector(a)+Vector(b))/2),r,v.length,h,v.to_track_quat('Z','Y').to_euler())
def light(loc,power,col,size=1,target=None):
 data=B.data.lights.new('Glow','AREA' if target else 'POINT');data.energy=power;data.color=col
 if target:data.shape='DISK';data.size=size
 else:data.shadow_soft_size=size
 o=B.data.objects.new('Glow',data);s.collection.objects.link(o);o.location=loc
 if target:o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
cam=B.data.objects.new('Camera',B.data.cameras.new('Ortho'));s.collection.objects.link(cam);s.camera=cam;cam.data.type='ORTHO'
def camera(x,z,scale,w,h,ang=57):
 cam.location=(x,-35*sin(M.radians(ang)),z+35*cos(M.radians(ang)));cam.rotation_euler=(M.radians(ang),0,0);cam.data.ortho_scale=scale
 s.render.resolution_x=w;s.render.resolution_y=h
def render(name):
 s.render.filepath=os.path.abspath('web/'+name+'.png')
 B.ops.render.render(write_still=True)
