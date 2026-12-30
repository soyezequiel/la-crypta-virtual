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
 a=np.load(W/'baked.npy',mmap_mode='c')
 assert a.shape==(n,n,4)
 if 'furniture' in sys.argv:
  with np.load(W/'furniture-light.npz') as patch:
   y,x=patch['y'],patch['x']
   assert len(x) and np.all(a[y,x,3]>0)
   # Retain a little room fill inside the deeper folds of upholstery.
   a[y,x,:3]=.92*patch['color'][:,:3]+.08*a[y,x,:3]
 if 'garden' in sys.argv:
  patch=np.load(W/'garden.npz')
  a[patch['y'],patch['x']]=patch['color']
 from denoise import denoise
 def encode(rgb):
  if not np.isfinite(rgb).all():raise ValueError('Invalid irradiance')
  return (np.cbrt(np.clip(rgb/12,0,1))*255+.5).astype(np.uint8)
 def filter_charts(strip):
  # Copy the nearest covered RGB triplet into the gutter. A per-channel
  # maximum spreads highlights and creates false colours at grazing angles.
  rgb=strip[:,:,:3].copy()
  empty=(strip[:,:,3]==0).astype('uint8')
  distance,labels=cv2.distanceTransformWithLabels(empty,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
  border=(empty!=0)&(distance<=2.8)
  nearest=np.flatnonzero(empty==0)[labels[border]-1]
  rgb[border]=rgb.reshape(-1,3)[nearest]
  clean=denoise(rgb)
  # Keep bilinear taps on the same chart, even after the HDR filter.
  clean[border]=clean.reshape(-1,3)[nearest]
  clean[distance>2.8]=0
  return clean
 # Adjacent vertex samples are unrelated. Only filter the planar charts.
 # Overlap strips for the filter, then quantize once for the WebGL decoder.
 out=np.empty((n,n,3),np.uint8)
 out[:rows+1]=encode(a[:rows+1,:,:3])
 for y in range(rows+1,n,768):
  start=max(rows+1,y-64)
  clean=filter_charts(a[start:y+832])
  out[y:y+768]=encode(clean[y-start:y-start+768])
 Image.fromarray(out).save(dst/'radiance.png',compress_level=7)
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

