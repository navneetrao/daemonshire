"""Brass post owl. Eight articulated wing positions in a strip, followed by a gear and hoist."""
import sys, os
sys.path.insert(0,os.path.dirname(__file__))
from render_parts import camera,light,ball,cyl,box,cone,rod,render,gold,black,pi,sin,cos,s
s.world.color=(.28,.27,.37)
camera(0,0,40,3200,320,90)
face=(pi/2,0,0)
jade='136568'
for i in range(8):
 x=(i-4.5)*4
 a=sin(i*pi/4)
 ball(x,0,-.24,1.26,1.07,1.64,jade)
 ball(x,-.32,-.38,.97,.65,1.18,gold)
 ball(x,-.42,.28,1.72,1,1.31,'70341e')
 for d in (-1,1):
  cone(x+d*.61,0,.9,.21,.62,gold,(0,d*.45,0))
  ball(x+d*.28,-.15,-1,.36,.47,.29,gold)
  for j in range(6):
   r=.73-j*.051;ang=a*.93-j*.144+.19
   ball(x+d*(.48+r*cos(ang)),0,-.18+r*sin(ang),r*2,.19,.31,gold if j%2==0 else 'bf5725',(0,-d*ang,0))
  for y,r,c in [(-.76,.446,gold),(-.88,.37,black),(-.99,.29,'4cfff4*'),(-1.08,.16,black)]:
   cyl(x+d*.42,y,.32,r,.16,c,face)
  ball(x+d*.42+.065,-1.18,.4,.1,.1,.1,'fffbe5*')
 cone(x,-.96,.01,.15,.43,gold,(pi,0,0))
 box(x,-.91,-.63,.72,.1,.42,'ffe1a2')
 for d in [-1,1]:rod((x,-1,-.7),(x+d*.34,-1,-.44),.026,'9a4a28')
 cyl(x,-1.07,-.65,.094,.1,'b8261d',face)
for i in range(18):
 a=pi*i/9
 box(14+1.53*sin(a),0,1.53*cos(a),.32,.36,.58,gold,.044,(0,a,0))
for r,c,z in [(1.56,gold,0),(1.33,black,-.1),(1.23,jade,-.19),(.52,gold,-.44),(.28,black,-.6),(.19,'ffc93c*',-.73)]:cyl(14,z,0,r,.23,c,face)
for i in range(6):box(14,-.32,0,.104,.16,2.68,gold,.02,(0,i*pi/6,0))
for j in range(4):
 box(18,-.2*j,-.22*j,3.64-.38*j,.6,.24,gold if j%2==0 else '7b351c')
for x in [17,18,19]:cyl(x,-.87,-.38,.12,.21,'ffba51*',face)
for x in [-16,-6,4,14]:
 light((x,-5,5),1050,(1,.77,.48),5,(x,0,0))
 light((x,-6,-3),410,(.44,.7,1),4,(x,0,0))
render('rook')
