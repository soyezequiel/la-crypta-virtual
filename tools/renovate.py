"""Rev15 web corrections in metres, Z up. The source mesh indices are stable across exports."""
from pathlib import Path
import numpy as np, json, math
W=Path(__file__).resolve().parents[1]/'work'
O=json.loads((W/'scene.json').read_bytes())
# id, start/end index, hinge, rest vector, signed opening angle in degrees, starts open
groups=[]
tags={}
def door(label,z,*leaves):
 parts=[]
 for key,i,j,x,y,dx,dy,deg,open_ in leaves:
  if i:
   for ix in range(i,j+1):
    assert ix not in tags
    tags[ix]='leaf:'+key
  parts.append([key,x,y,dx,dy,deg])
 groups.append([label,z,open_,parts])
door('portal',3.39,('main',251,269,8.793,.299,0,1.46,-90,True))
door('puerta al jardín',3.39,('gardenL',964,976,.406,12.893,0,-.51,-90,True),('gardenR',1013,1025,1.414,12.893,0,-.51,90,True))
door('portón de calle',0,('streetL',1149,1162,.381,-5.78,1.363,0,91,False),('streetR',1163,1176,3.122,-5.78,-1.315,0,-91,False))
door('entrada peatonal',0,('streetP',1177,1197,5.615,-5.78,-2.15,0,90,False))
door('puerta del patio',0,('wash',1503,1525,7.97,17.298,0,.93,-90,True))
# Standard panel-and-rail leaves include the 65 subsequent mouldings and fittings.
for i,key,label,x,y,dx,dy,deg in [
 (6229,'salon','puerta del salón',6.39,8.162,-.95,.096,84.23),
 (6310,'kitchen','puerta de la cocina',6.892,12.925,.069,.984,86),
 (8342,'wc','puerta del baño',7.95,7.086,.764,.186,-76.32),
 (8664,'bathA','puerta del baño',5.09,3.495,.154,-.897,-80.26),
 (8742,'study','puerta del estudio',6.873,3.495,.154,-.897,-80.26),
 (9658,'library','puerta del estudio',2.929,3.725,.799,0,-90),
 (9853,'landing','puerta del palier',6.395,8.991,-.884,.079,84.9),
 (9949,'bathB','puerta del baño',4.807,10.226,0,.848,90),
 (10033,'office','puerta de la oficina',6.737,11.194,.056,.928,86.55),
 (10631,'front','puerta del frente',5.157,2.34,0,-.806,-90),
 (10714,'storage','puerta del depósito',5.085,7.43,0,-.836,-90),
 (11146,'boiler','puerta de la caldera',8.34,13.606,.729,.271,-69.6),
 (11224,'service','puerta del sanitario',8.34,16.186,.77,.287,-69.55),
 (11382,'court','puerta del cuarto',7.677,6.559,-.076,-.87,85),
 (12131,'dining','puerta del comedor',6.39,11.672,-.944,.058,86.5)]:
 assert O[i][0].startswith('Hoja de madera') and O[i+65][0].startswith('Manija'),(i,O[i+65][0])
 door(label,round(O[i][3][2],2),(key,i,i+65,x,y,dx,dy,deg,True))
door('puerta al pulmón',0,('patio',10936,10946,9.172,6.696,.768,0,-88,False))
door('puerta de vidrio',0,('glass',10971,10998,6.41,9.78,-.87,.202,76.93,True))
door('puerta de la cochera',0,('garage',11564,11582,2.926,7.592,-.956,0,90,True))
for ix in range(10610,10615):tags[ix]='leaf:garage'
door('puerta del balcón',6.08,('terraceL',9428,9435,7.573,15.924,0,-.804,-90,True),('terraceR',9436,9443,9.186,15.924,0,-.804,90,True))
for ix in range(10223,10227):tags[ix]='leaf:terraceL' if ix<10225 else 'leaf:terraceR'
door('puerta del balconcito',6.08,('miniL',8636,8645,1.072,3.508,.745,0,89,False),('miniR',8626,8635,2.568,3.508,-.745,0,-89,False))
door('armario del zaguán',3.39,('cupboard',12771,12780,9.95,.559,-.868,0,-92,False))
for ix in [*range(6443,6447),*range(11734,11744)]:tags[ix]='leaf:main'
for ix in range(9532,9536):tags[ix]='leaf:terraceL' if ix<9534 else 'leaf:terraceR'
(W/'openings.json').write_text(json.dumps(groups))
removed={303,1492,1494,8616,8619,8620,8624,*range(467,476),*range(9727,9805),*range(10443,10455),*range(10491,10498),*range(12934,12972),*range(11931,11951),*range(11995,12010),*range(10229,10438)}
def reshape(t,axis,a,b):
 q=t[:,:,axis]
 q[:]=a+(q-q.min())*((b-a)/np.ptp(q))
from reference import omit
removed.update(omit)
removed.update(range(4570,4590))
removed.update(range(7734,7802))
def transform(i,t):
 if i in removed:return None
 if i==913:
  # Project the stone plinth past the brick on all five facets.
  t[:,:,:2]=(t[:,:,:2]-[3.53,13.19])*[1.012,1.012]+[3.53,13.19]
 if 4684<=i<=4770 or 5464<=i<=5476:
  p=t[:,:,:3]
  lo=p.min(axis=1);hi=p.max(axis=1)
  def intersects(a,b):return ((hi>a)&(lo<b)).all(axis=1)
  cut=intersects([.242,12.32,3.31],[1.548,13.925,5.67])|intersects([1.967,12.71,3.39],[5.087,14.965,5.54])
  t=t[~cut]
  if not len(t):return None
 if i==1114 or i==5447:
  x,y,z=t[:,:,:3].transpose(2,0,1)
  # The first strip of the original slope jumped 30 cm at the driveway.
  fade=np.clip((4.53-x)/.87,0,1)*np.clip((y+2.63)/.73,0,1)
  z[:]-=np.minimum(fade*.292,np.maximum(0,z-.005))
  if i==1114:
   q=t[:,:,:3]
   n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
   n/=np.maximum(1e-8,np.linalg.norm(n,axis=1)[:,None])
   t[:,:,3:6]=n[:,None,:]
   lawn=q[(q[:,:,0].min(1)<7.45)&(q[:,:,1].max(1)>-4.5)]
   (W.parent/'public'/'slope.bin').write_bytes(lawn.astype('<f4').tobytes())
 if i==4569:
  # Recover UVs from the 101 by 67 quad weave on each face of the solidified cloth.
  cols,rows=101,67
  count=cols*rows*2
  cell=np.indices((cols,rows)).transpose(1,2,0).reshape(-1,1,2)
  for side in range(2):
   grid=(cell+np.array([[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]))/[cols,rows]
   uv=grid.reshape(-1,3,2)
   if side:uv=uv.reshape(-1,2,3,2)[:,::-1][:,:,[0,2,1]].reshape(-1,3,2)
   t[side*count:(side+1)*count,:,6:8]=uv
  t[2*count:,:,6:8]=0
 if i in (4720,4721,4724,4744,4770,5472,5473,5474,5475,5476):
  x,y,z=t[:,:,:3].mean(1).T
  t=t[~((x>7.36)&(x<9.41)&(y>15.94)&(y<17.15)&(z>5.92)&(z<8.35))]
  if not len(t):return None
 if i in (1533,1534):reshape(t,2,1.296,1.361)
 if i==9725:reshape(t,2,6.084,9.212)
 if i==11930:reshape(t,1,8.148,11.135)

 if i==10015:reshape(t,2,6.084,6.442)
 if i==8618:reshape(t,2,8.11,8.15)
 if i in (8623,8625):reshape(t,2,6.1,8.33)
 if 8626<=i<=8645:
  # Convert both low casements to French doors. Keep the arched transoms fixed.
  if i in [8630,8631,8640,8641]:tags.pop(i,None)
  if i in [8626,8628,8636,8638]:reshape(t,2,6.45,8.12)
  if i in [8629,8639]:reshape(t,2,8.065,8.12)
  if i in [8632,8642]:reshape(t,2,6.48,8.07)

 if i in range(12010,12015):t[:,:,1]-=1.198
 if i in range(9658,9724):
  t[:,:,:2]=[2.929+2.81,3.725+3.77]-t[:,:,:2];t[:,:,3:5]*=-1
 if 12771<=i<=12780:t[:,:,1]+=.165
 if i in range(9949,10015):t[:,:,:2]-=[.045,.12]
 if i in range(10631,10697):t[:,:,:2]-=[.045,-.12]
 if i in range(11564,11583) or 10610<=i<=10614:t[:,:,:2]+=[.12,-.045]
 # Position the two workstations so users sit facing the screen. Leave circulation at the doors.
 for start,cx,cy,tx,ty in [(8984,8.375,1.44,8.39,.94),(9141,1.864,5.78,2.24,6.18)]:
  if start<=i<start+(155 if start==9141 else 156):
   if start+12<=i<start+(87 if start==9141 else 88):
    t[:,:,:2]=[tx+cx,ty+.976+cy+.97]-t[:,:,:2]
    t[:,:,3:5]*=-1
   else:t[:,:,:2]+=[tx-cx,ty-cy]
 if 13374<=i<=13474:
  t[:,:,:2]=(t[:,:,:2]-[8.774,3.184])@np.array([[0,-1],[1,0]])+[9.82,2.23]
  t[:,:,3:5]=t[:,:,3:5]@np.array([[0,-1],[1,0]])
 if 13475<=i<=13589:t[:,:,0]+=.68

 return t

