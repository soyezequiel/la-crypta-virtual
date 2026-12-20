"""Run after pack.py. Check the actual quantized triangles inside the landing."""
import json
import numpy as np
from pathlib import Path
W=Path(__file__).resolve().parents[1]/'work'
raw=np.memmap(W/'tour.raw',mode='r',dtype='f').reshape(-1,3,9)
x,y=np.meshgrid(np.arange(3.49,5.61,.01),np.arange(-5.77,-4.06,.01))
def coverage(tris,margin=0):
 g=np.zeros_like(x,dtype=bool)
 for t in tris:
  if t[:,0].max()<3.48 or t[:,0].min()>5.62 or t[:,1].max()<-5.78 or t[:,1].min()>-4.05:continue
  edges=[]
  for a,b in zip(t,np.roll(t,-1,axis=0)):
   d=np.linalg.norm(b[:2]-a[:2])
   if d>0:edges.append(((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))/d)
  if len(edges)!=3:continue
  e=np.stack(edges)
  g|=(e.min(axis=0)>margin)|(e.max(axis=0)<-margin)
 return g
j=0
for name,_,k,*rest in json.loads((W/'tour.json').read_bytes()):
 if name=='Talud natural':before=coverage(raw[j:j+k,:,:3])
 if name=='Acceso peatonal desde la vereda':
  p=raw[j:j+k,:,:3]
  stone=coverage(p[np.all(p[:,:,2]==p[:,:,2].max(),axis=1)],.001)
 j+=k
ts=[]
with (W/'packed.bin').open('rb') as f:
 for o in json.loads((W/'packed.json').read_bytes()):
  a=o['lo'];s=o['size']
  if a[0]>5.62 or a[0]+s[0]<3.48 or a[1]>-4.05 or a[1]+s[1]<-5.78:
   f.seek(o['n']*20+o['count']*4,1);continue
  v=np.fromfile(f,'uint16',count=o['n']*10).reshape(-1,10)
  idx=np.fromfile(f,'uint32',count=o['count']).reshape(-1,3)
  ids=idx[v[idx[:,0],3]==102]
  ts.extend(a+v[ids,:3]/65535.*s)
after=coverage(ts)
print('Overlapping points before', (before&stone).sum(),'after',(after&stone).sum(),'total sampled',stone.sum())
assert (before&stone).sum()>5000 and not (after&stone).any()