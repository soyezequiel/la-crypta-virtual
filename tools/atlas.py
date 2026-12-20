"""Planar irradiance charts + compact directional samples for detail."""
import numpy as np,json,math,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]
W=P/'work'
obs=json.loads((W/'tour.json').read_text())
data=np.memmap(W/'tour.raw',mode='r',dtype='f').reshape(-1,3,9)
uv=np.zeros((*data.shape[:2],2),'f')
N=6144
charts=[]
samples=[]
codes=[]
ii=0
for name,c,k,a,b,mats in obs:
 part=data[ii:ii+k]
 xyz=part[:,:,:3]
 length=np.subtract(b,a)
 inside=c.startswith('17') or (0<=a[0]<=10 and 0<=a[1]<=18 and b[2]<9)
 ppm=54 if inside else 29
 if c in ['11','09','11.01','10'] or max(length)>28:ppm=6
 elif max(length)>15:ppm=15
 used=np.zeros(k,bool)
 parquet=name.startswith('Parquet')
 if sorted(length)[1]>.042 and not name.startswith(('Sarmientos','Césped','Medianeras • hiedra','Enredadera','Cercos y','Parra del')):
  norm=np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
  area=np.linalg.norm(norm,axis=1)
  norm/=np.maximum(1e-12,area[:,None])
  groups={}
  if parquet:
   groups[(0,0,1,0)]=np.flatnonzero(norm[:,2]>.99)
  else:
   for j in np.flatnonzero(area>.008 if inside else area>.026):
    key=tuple((norm[j]*1000).round().astype(int))+(round(float(xyz[j,0]@norm[j])*1000),)
    groups.setdefault(key,[]).append(j)
  for key,faces in groups.items():
   if len(faces)==0:continue
   n=norm[faces[0]]
   u=np.roll(np.eye(3)[np.argmax(abs(n))],1)
   v=np.cross(n,u);v/=np.linalg.norm(v);u=np.cross(v,n)
   ax=np.stack((u,v),axis=1)
   tri=xyz[faces]
   st=tri@ax
   lo=st.min((0,1));sz=st.max((0,1))-lo
   if min(sz)<.018:continue
   if parquet:
    faces=np.arange(k)
    st=xyz@ax
    q=(np.array([[0,0],[1,0],[1,1],[0,1]])*sz+lo)@ax.T+n*b[2]
    tri=q[[[0,1,2],[0,2,3]]]
   ids=np.array(faces)+ii
   charts.append((ids,(st-lo)/sz,tri+n*.0025,(tri@ax-lo)/sz,sz*ppm))
   used[faces]=True
 rest=np.flatnonzero(~used)+ii
 if len(rest):
  points=data[rest].reshape(-1,9)
  p=points[:,:3];n=points[:,3:6]
  coarse=c in ('13','11','09','10') or name.startswith(('Sarmiento','Parra','Césped','Enredadera','Medianeras','Cercos'))
  cell=.155 if coarse else .052 if inside else .093
  quant=np.floor(p/cell).astype('int64')
  normals=(n*(1 if coarse else 1.4)).round().astype('int64')+3
  code=((quant[:,0]*8192+quant[:,1])*8192+quant[:,2])*512+normals@np.array([64,8,1])
  codes.append(code)
  samples.append(rest)
 ii+=k
print('charts',len(charts),sum(q[4].prod() for q in charts),flush=True)
ids=np.concatenate(samples)
_,first,inv=np.unique(np.concatenate(codes),return_index=True,return_inverse=True)
rows=math.ceil(len(first)/N)
print('points',len(first),'rows',rows,flush=True)
points=data[ids[first//3],first%3]
n=points[:,3:6].copy()
n[np.linalg.norm(n,axis=1)<.1]=[0,0,1]
p=points[:,:3]+n*.003
v=np.cross(n,np.eye(3,dtype='f')[np.argmin(abs(n),axis=1)])
u=np.cross(v,n)*.0008;v*=.0008
# Triangle covering just the center of one texel
tri=np.stack((p-u-v,p+u-v,p+v),axis=1)
origin=np.stack((np.arange(len(first))%N,np.arange(len(first))//N),axis=1)+.5
uv[ids]=origin[inv].reshape(-1,3,2)
out=[np.concatenate((tri,origin[:,None,:]+np.array([[-.48,-.48],[.48,-.48],[0,.48]])),axis=2).astype('f')]
for factor in np.arange(1.2,.12,-.04):
 sizes=np.ceil(np.array([q[4] for q in charts])*factor).astype(int)+5
 y=rows+4;x=h=0
 pos=[]
 for j in np.argsort(-sizes.min(1)):
  w,t=sorted(sizes[j],reverse=True)
  if x+w>N:x=0;y+=h;h=0
  h=max(h,t)
  pos.append((j,x,y))
  x+=w
 if y+h<N and sizes.max()<N:break
assert y+h<N
print('scale',factor,'height',y+h,flush=True)
for j,x,y in pos:
 ids,st,t,ts,_=charts[j]
 def coord(a):
  b=a*(sizes[j]-5)
  return (b[:,:,::-1] if sizes[j,0]<sizes[j,1] else b)+[x+2.5,y+2.5]
 uv[ids]=coord(st)
 out.append(np.concatenate((t,coord(ts)),axis=2).astype('f'))
np.save(W/'uv.npy',uv/N)
np.save(W/'receivers.npy',np.concatenate(out))
(W/'size.json').write_text(json.dumps([N,rows]))
print('receivers',sum(map(len,out)))

