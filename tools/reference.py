"""Details of the web edition measured against the ten pairs of views."""
import numpy as np
from math import sin,cos,pi
# Remove old furniture, printed posters, gate and misplaced door fittings before atlasing.
omit=set([*range(251,270),*range(375,385),*range(1149,1177),*range(4614,4650),4683,
          *range(5448,5455),*range(6443,6447),*range(8018,8072),*range(11734,11744),
          *range(13876,13882),4722,637])
def fittings(mesh,solid):
 def boards(name,key,origin,L,Z,H,rise,number,thick,side=False):
  # x-axis of the local leaf points from hinge to latch, y-axis points inside.
  def local(label,a,b,mat):
   _,t,_=solid(label,a,b,mat)
   p=t[:,:,:3]
   if b[2]==H:
    q=np.abs(2*p[:,:,0]/L-1)
    top=H-rise*(1-np.sqrt(np.maximum(0,1-q))*(1-.11*q))
    p[:,:,2]=np.minimum(p[:,:,2],a[2]+(p[:,:,2]-a[2])*(top-a[2])/(H-a[2]))
   for at in [0,3]:
    t[:,:,at:at+2]=t[:,:,at:at+2]@np.array([[0,1],[1,0]])
   p[:]+=origin
   return label,t[:,::-1].copy(),'leaf:'+key
  for j in range(number):
   x=j*L/number+.0008;u=x+L/number-.0016
   if side and 1<=j<=2:
    for lo,hi in [(0,.922),(1.57,H)]: yield local(name,(x,-thick,lo),(u,thick,hi),136)
   else:yield local(name,(x,-thick,0),(u,thick,H),136)
  if side:
   yield local('Vidrio esmerilado',(.225,-.008,.915),(.695,.008,1.574),163)
   for a,b in [((.199,-.044,.893),(.23,.044,1.605)),((.685,-.044,.893),(.719,.044,1.605)),((.224,-.044,1.568),(.69,.044,1.608)),((.224,-.044,.89),(.69,.044,.93))]:
    yield local('Contravidrio',a,b,125)
 yield from boards('Roble del portal','main',[8.793,.299,3.39],1.46,0,2.247,.546,6,.044)
 yield from boards('Puerta de servicio','side',[3.05,1.69,.012],.92,0,2.03,.174,4,.035,True)
 # Return the corners of the rectangular opening down to the spring line.
 for s in range(2):
  for j in range(10):
   y=1.68+j*.021 if s==0 else 2.595-j*.021
   yield solid('Encuentro de arco',(2.86,y,1.86+.172*np.sqrt(j/10)),(3.099,y+.021,2.067),9)
 for key,x,sign,L in [('streetL',.381,1,1.365),('streetR',3.122,-1,1.32)]:
  def gate(a,z,b,h,t=.046,m=136):
   x0,x1=sorted([x+a*sign,x+b*sign])
   return solid('Portón calado',(x0,-5.78-t,z),(x1,-5.78+t,h),m,11996,'leaf:'+key)
  yield gate(-.042,.039,.09,1.42,.06)
  yield gate(L-.095,.04,L,1.328,.054)
  for lo in [.044,.71,1.185]:yield gate(.09,lo,L-.095,lo+.111,.044,125)
  for i in range(10):
   d=(L-.185)/10
   yield gate(.09+d*i+.001,.153,.09+d*(i+1)-.001,.714,.031)
  for z in (.106,1.239):
   for face in [-1,1]:
    _,t,c=gate(.022,z-.018,.817,z+.018,.009,43)
    t[:,:,1]+=face*.055
    yield 'Fleje de forja',t,c
 # Mossed header blocks fill the open joint between the lawn and the sunken patio.
 for x,y,dx,dy,count in [(6.566,18.71,0,.13,12),(6.52,20.213,.128,0,14),(8.292,20.34,0,.128,17)]:
  for j in range(count):
   a,b=x+j*dx,y+j*dy
   yield solid('Coronación de patio',(a-(.15 if dy else 0),b,1.287),(a+(.014 if dy else dx-.004),b+(dy-.004 if dy else .229),1.484+.005*sin(j*78)),73)
 # The dais runs parallel to the rear boundary.
 def rotated(t,x,y,z,angle):
  for at in [0,3]:t[:,:,at:at+2]=t[:,:,at:at+2]@np.array([[cos(angle),sin(angle)],[-sin(angle),cos(angle)]])
  t[:,:,:3]+=[x,y,z]
  return t
 for name,a,b,m in [('Tarima',(-1.94,-.93,.0),(1.94,.93,.244),102),('Césped de escenario',(-1.952,-.945,.237),(1.952,.945,.273),102),('Frente OSB',(-1.99,-.98,.003),(1.99,-.946,.327),20)]:
  _,t,_=solid(name,a,b,m)
  yield name,rotated(t,5.66,34.76,1.345,-.352),'12'
 for i in range(8996,9072):
  t=mesh(i)[0]
  t[:,:,:3]-=[8.375,2.414,6.10]
  yield 'Sillón de jardín',rotated(t,3.23,31.01,1.35,-.53),'12'
 for i in [4632,4633,4634,4635]:
  t=mesh(i)[0]
  t[:,:,:3]-=[.975,.41,.059]
  yield 'Banco de jardín',t,'12'
 for x,y,z in [(6.61,34.12,1.618),(6.71,31.31,1.35)]:
  for j in range(3):
   a=j*2*pi/3
   yield solid('Pata de mesa',(x+.148*cos(a)-.018,y+.148*sin(a)-.018,z),(x+.148*cos(a)+.018,y+.148*sin(a)+.018,z+.446),125)
 # Sign and grille backing on the street side.
 yield solid('Base de cartel',(4.66,-.049,1.84),(5.52,.009,2.69),39)

