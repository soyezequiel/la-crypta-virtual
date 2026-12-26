"""Generate stacked walkable spans every 4 cm from the evaluated surfaces."""
from pathlib import Path
import sys,json,collections
P=Path(__file__).resolve().parents[1]
W=P/'work'
sys.path.insert(0,str(W/'lib'))
import numpy as np,cv2
from PIL import Image
s=25
X,Y,Z=12*s,50*s,240
obs=json.loads((W/'tour.json').read_text())
vol=np.zeros((Z,Y,X),'uint8')
data=np.memmap(W/'tour.raw',mode='r',dtype='f').reshape(-1,3,9)
i=0
chairs=set(json.loads((P/'src/chair-data.json').read_text())['sources'])
poufs=json.loads((P/'src/patio-poufs.json').read_text())
seats={seat['source']:seat for seat in poufs['seats']}
empty='--furniture' in sys.argv
if empty:
 chairs.update(json.loads((P/'src/furniture-data.json').read_text())['sources'])
 chairs.update(range(7279,7301)) # cue and original balls, now simulated
 chairs.update(range(1751,1812)) # metegol
 chairs.update(range(13378,13458)) # original outdoor seating
for index,(name,c,k,a,b,mats) in enumerate(obs):
 tri=data[i:i+k,:,:3]
 i+=k
 if index in chairs:continue
 if c.startswith('leaf:'):continue
 if c in ('13','10','09','17.04','17.06','05.01') or b[0]<0 or a[0]>10.4 or b[1]<-10 or a[2]>9.1 or b[2]<-.1:continue
 if name.startswith(('Sarmiento','Enredadera','Parra','Cercos y','Medianeras','Parquet','Bombita','Guirnalda','Letras','Vivo de','Capitoné')):continue
 dims=np.subtract(b,a)
 if max(dims)<.18 or (sorted(dims)[1]<.022 and max(dims)<.95):continue
 if index in seats:
  # Keep the rounded outline between diagonal seats, before the body sweep.
  seat=seats[index]
  xy=(tri[:,:,:2].reshape(-1,2)-seat['from'])*poufs['scale']+seat['to']
  outline=cv2.convexHull(np.rint((xy+[1,11])*s).astype('i'))
  for z in range(round((a[2]+.4)*s),round((b[2]*poufs['scale']+.4)*s)+1):
   cv2.fillConvexPoly(vol[z],outline,1)
  continue
 if k>3500 and max(dims)<1.2 or name.startswith(('Bola de','Puf con','Tulipa','Globo','Lámpara')):
  lo,hi=np.rint((np.array([a,b])+[1,11,.4])*s).astype(int)
  x,y,z=np.maximum(lo,0);u,v,w=hi
  vol[z:w+1,y:v+1,x:u+1]=1
  continue
 if name.startswith('Base de parquet'):tri=tri+[0,0,.013]
 # Conservative rasterization by slicing each triangle into horizontal slabs
 area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)
 for t in (tri[area>.0013]+[1,11,.4])*s:
  l=max(0,round(t[:,2].min()));h=min(Z-1,round(t[:,2].max()))
  if l>h:continue
  p=np.rint(t[:,:2]).astype('i')
  if h==l:
   cv2.fillConvexPoly(vol[l],p,1);continue
  if np.ptp(p,axis=0).min()==0 and k<=108 and np.ptp(t[:,2])>6:
   # Rasterize vertical planes directly into a side view.
   dim=int(p[:,0].min()!=p[:,0].max())
   ix=p[0,dim]
   if 0<=ix<(Y if dim else X):
    sl=vol[:,ix,:] if dim else vol[:,:,ix]
    low=max(0,l);left=max(0,p[:,1-dim].min());right=min(sl.shape[1],p[:,1-dim].max()+1)
    if right>left:
     tile=sl[low:h+1,left:right].copy()
     cv2.fillConvexPoly(tile,np.rint(t[:,[1-dim,2]]-[left,low]).astype('i'),1)
     sl[low:h+1,left:right]=tile
   continue
  if h-l>3 and area.max()<.1 and max(dims)<1.1:
   for z in range(l,h+1):cv2.fillConvexPoly(vol[z],p,1)
   continue
  u=t.tolist()
  for z in range(l,h+1):
   pts=[a[:2] for a in u if abs(a[2]-z)<=.501]
   for a,b in zip(u,u[1:]+u[:1]):
    for depth in [z-.5,z+.5]:
     if (a[2]-depth)*(b[2]-depth)<0:
      q=(depth-a[2])/(b[2]-a[2])
      pts.append([a[j]+(b[j]-a[j])*q for j in (0,1)])
   if pts:cv2.fillConvexPoly(vol[z],cv2.convexHull(np.rint(pts).astype('i')),1)
print('Rasterized',flush=True)
np.save(W/('unfurnished.npy' if empty else 'vol.npy'),vol)


