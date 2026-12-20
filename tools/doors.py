"""Open closed leaves in the web copy, including handles & panels."""
import numpy as np,json
from pathlib import Path
W=Path(__file__).resolve().parents[1]/'work'
# axis of hinge, width vector, z and rotation in quarter turns
doors=[(2.926,7.592,0,.956,0,1),(2.93,3.725,0,.8,6.084,1),
       (3.385,4.812,.848,0,6.084,1),(4.8065,10.226,.849,0,6.084,1),
       (5.157,2.34,.806,0,0,-1),
       (4.095,4.187,0,.806,0,1)]
def open_doors():
 obs=json.loads((W/'objects.json').read_text())
 verts=np.memmap(W/'verts.raw',mode='c',dtype='f').reshape(-1,3,9)
 moves={}
 j=0
 for ob in obs:
  name,c,k,a,b,mats=ob
  part=verts[j:j+k];j+=k
  if c not in ('17.11','17.12'):continue
  for x,y,w,h,z,turn in doors:
   if a[2]<z-.012 or b[2]>z+2.04 or a[0]<x-(.11 if h else .002) or b[0]>x+w+(.11 if h else .002) or a[1]<y-(.11 if w else .002) or b[1]>y+h+(.11 if w else .002):continue
   if not ('Puerta al anexo' in name or name.startswith(('Hoja de madera','Montante','Travesaño','Almohadón','Manija','Placa de latón','Pomo','Puerta del garaje','Larguero del garaje','Parante del paño','Vidrio de la carpintería','Cuarterón de cochera'))):continue
   origin=[x,y]
   rot=np.array([[0,turn],[-turn,0]])
   offset=np.array([w if w else -turn,h if h else turn],float)
   offset=np.array([.045 if w else -.12*turn,.045 if h else .12*turn])
   part[:,:,:2]=(part[:,:,:2]-origin)@rot+origin+offset
   part[:,:,3:5]=part[:,:,3:5]@rot
   ob[3]=part[:,:,:3].min((0,1)).tolist()
   ob[4]=part[:,:,:3].max((0,1)).tolist()
   moves[name]=[origin,offset.tolist(),turn]
   break
 print('Opened',len(moves))
 verts.tofile(W/'scene.raw')
 (W/'scene.json').write_text(json.dumps(obs))
 (W/'moves.json').write_text(json.dumps(moves))
if __name__=='__main__':open_doors()

