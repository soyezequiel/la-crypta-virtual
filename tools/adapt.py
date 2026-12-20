"""Web-only edits before atlas generation. Update the light transport scene and separate moving parts."""
import json
from pathlib import Path
import numpy as np
W=Path(__file__).resolve().parents[1]/'work'
obs=json.loads((W/'scene.json').read_text())
moves=json.loads((W/'moves.json').read_text())
v=np.memmap(W/'scene.raw',mode='r',dtype='f').reshape(-1,3,9)
from renovate import tags,transform,reshape
from extras import additions
changes=set(); changed_indices=[]
out=[]
start=np.cumsum([0]+[ob[2] for ob in obs])
def mesh(i):
 return v[start[i]:start[i+1]].copy(),None
def write(i,t,st,part=None):
 name,collection,_,a,b,mats=obs[i]
 p=t[:,:,:3]
 out.append((name,part or collection,len(t),p.min((0,1)).tolist(),p.max((0,1)).tolist(),mats))
 if len(t)!=start[i+1]-start[i] or not np.array_equal(t,v[start[i]:start[i+1]]):
  changes.add(i);changed_indices.append(len(out)-1)
 t.tofile(geom)
def fit(t,axis,lo,hi):
 a=t[:,:,axis]
 a[:]=lo+(hi-lo)*(a-a.min())/np.ptp(a)
assert obs[10600][0]=='Junquillo.057' and obs[10615][0].endswith('baja.003')
assert obs[4552][0]=='Maceta de barro.001' and obs[375][0]=='Puerta del lateral'
with (W/'tour.raw').open('wb') as geom:
 for i,(name,c,k,a,b,mats) in enumerate(obs):
  t,st=mesh(i)
  t=transform(i,t)
  if t is None:
   changes.add(i);continue
  part=tags.get(i)
  if i in (10600,10605):
   t[:,:,1]+= (7.485 if i==10600 else 8.655)-t[:,:,1].mean()
  if i==10615:
   # Continue the transversal passage on axis with the front-room jambs.
   for lo,hi,base in [(.33,2.423,0),(3.399,4.142,0),(2.423,3.399,2.076)]:
    piece=t.copy()
    fit(piece,1,lo,hi)
    if base:fit(piece,2,base,2.912)
    write(i,piece,st)
   for template in [11619,11620,11622,11623,11624,11625,11626,11627,11657,11658,11659,11660]:
    trim,uvs=mesh(template)
    trim[:,:,1]=(trim[:,:,1]-4.59)*1.09+2.911
    write(template,trim,uvs)
   continue
  if name.startswith('Puerta al anexo') and name in moves:
   # Rehang on the true jamb, handle on the free side. Rest pose is open.
   t[:,:,:2]=[4.095+3.169,4.19+4.232]-t[:,:,:2]
   t[:,:,3:5]*=-1
   part='leaf:annex'
  if 375<=i<=384:part='leaf:side'
  if i==309:
   # Split the arched back panel on the centre seam, cap both cut edges.
   for side in ('left','right'):
    half=t.copy()
    x=half[:,:,0]
    x[:]=np.minimum(x,1.616) if side=='left' else np.maximum(x,1.62)
    write(i,half,st,'leaf:'+side)
    cap,uvs=mesh(317)
    fit(cap,0,*((1.602,1.616) if side=='left' else (1.62,1.634)))
    fit(cap,1,3.29,3.394)
    write(317,cap,uvs,'leaf:'+side)
   continue
  if 310<=i<=325 or 328<=i<=343:
   if i>=332:t[:,:,0]-=.34
   part='leaf:'+('left' if t[:,:,0].mean()<1.618 else 'right')
  if i==1531:fit(t,2,-.368,1.327)
  if i==1532:
   fit(t,2,1.327,1.345)
   fit(t,1,20.44,22.5)
  if i==1417:fit(t,1,18.34,22.5)
  if i in (1416,1417,1532):
   z=t[:,:,2]
   z[z>1.337]=1.345
  if 4552<=i<=4554:t[:,:,0]-=.81
  if name=='Plantas en macetas':
   x,y,z=t[:,:,:3].mean(1).T
   t[(x<1.68)&(x>.95)&(y>17.55)&(y<18.52),:,0]-=.81
  write(i,t,st,part)
 for n,t,c in additions(mesh,reshape):
  p=t[:,:,:3];changed_indices.append(len(out))
  out.append((n,c,len(t),p.min((0,1)).tolist(),p.max((0,1)).tolist(),[int(t[0,0,8])]))
  t.tofile(geom)
(W/'changes.json').write_text(json.dumps([sorted(changes),changed_indices]))
(W/'tour.json').write_text(json.dumps(out))
print('Web scene',len(out),'objects')
