from pathlib import Path
import sys,json,shutil
P=Path(__file__).resolve().parents[1]
W=P/'work'
sys.path.insert(0,str(W/'lib'))
import cv2,numpy as np
from PIL import Image
dst=P/'public'
if 'panos' in sys.argv:
 Image.fromarray(np.load(W/'panos.npy')).save(dst/'probes.jpg',quality=95,subsampling=0)
elif 'light' in sys.argv:
 n,rows=json.loads((W/'size.json').read_text())
 a=np.load(W/'baked.npy',mmap_mode='r')
 assert a.shape==(n,n,4)
 if 'garden' in sys.argv:
  a=np.load(W/'baked.npy',mmap_mode='c')
  patch=np.load(W/'garden.npz')
  a[patch['y'],patch['x']]=patch['color']
 # Pad chart boundaries and filter noise in a perceptual encoding, preserving hard shadows.
 out=np.empty((n,n,3),np.uint8)
 for y in range(0,n,512):
  b=a[y:y+512,:,:3]
  out[y:y+512]=(np.clip(b/12,0,1)**(1/3)*255+.5).astype(np.uint8)
 charts=out[rows+1:]
 mask=(a[rows+1:,:,3]>0).astype('uint8')
 for j in range(3):
  border=cv2.dilate(mask,None)-mask
  charts[border>0]=cv2.dilate(charts,None)[border>0]
  mask+=border
 from denoise import denoise
 raw=(charts.astype('f')/255)**3*12
 for y in range(0,len(raw),768):
  start=max(0,y-64)
  clean=denoise(raw[start:y+832])
  charts[y:y+768]=(np.clip(clean[y-start:y-start+768]/12,0,1)**(1/3)*255+.5).astype(np.uint8)
 Image.fromarray(out).save(dst/'radiance.png',compress_level=3)
else:
 src=P.parent/'Taller/pbr'
 shutil.copyfile(next(src.glob('*.hdr')),dst/'sky.hdr')
 for jpg in src.glob('*_Diffuse.jpg'):
  k=jpg.stem[:-8]
  shutil.copyfile(jpg,dst/(k+'.jpg'))
  def channel(key):return np.asarray(Image.open(src/f'{k}_{key}.jpg').convert('L'),dtype='f')/255
  h=channel('Displacement');rough=channel('Rough')
  dx,dy=[(np.roll(h,1,j)-np.roll(h,-1,j)) for j in (1,0)]
  gain={'dark_wood':1.45,'dirty_concrete':2.4,'brick_wall_006':8,'grass_ground':5,'red_brick_03':4}[k]
  rgb=np.stack((.5+dx*gain*.5,.5-dy*gain*.5,rough),axis=2)
  Image.fromarray(np.clip(rgb*255,0,255).astype('uint8')).save(dst/(k+'-nr.jpg'),quality=92,subsampling=0)

