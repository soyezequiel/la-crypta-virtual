import os,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]
W=P/'work'
sys.path.insert(0,str(W/'lib'))
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import numpy as np, bpy

def pano(i):
 a=np.empty(512*1024*4,'f');bpy.data.images.load(str(W/f'probe{i}.exr')).pixels.foreach_get(a);a=a.reshape(512,1024,4)[::-1]
 return (np.clip(a[:,:,:3]/32,0,1)**.25*255+.5).astype('uint8')
maps=np.array([pano(i) for i in range(20)]).reshape(5,4,512,1024,3).transpose(0,2,1,3,4).reshape(2560,4096,3)
np.save(W/'panos.npy',maps)
