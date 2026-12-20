"""Denoise chart texels in linear HDR with the OIDN distributed with Blender."""
import os,ctypes as C,numpy as np
from pathlib import Path
folder=Path(os.environ.get('BLENDER_SHARED',r'C:\Program Files\Blender Foundation\Blender 4.5\blender.shared'))
os.environ['PATH']=str(folder)+os.pathsep+os.environ['PATH']
handle=os.add_dll_directory(str(folder))
dll=C.CDLL(str(folder/'OpenImageDenoise.dll'))
ptr=C.c_void_p
text=C.c_char_p
def fn(name,args,ret=None):
 method=getattr(dll,'oidn'+name)
 method.argtypes=args;method.restype=ret
 return method
dev=fn('NewDevice',[C.c_int],ptr)(1)
fn('CommitDevice',[ptr])(dev)
def check():
 msg=text()
 if fn('GetDeviceError',[ptr,C.POINTER(text)],C.c_int)(dev,C.byref(msg)):
  raise RuntimeError(msg.value)
check()
def denoise(image):
 h,w,_=image.shape
 src=np.ascontiguousarray(image,dtype=np.float32)
 dst=np.empty_like(src)
 f=fn('NewFilter',[ptr,text],ptr)(dev,b'RT')
 for label,arr in ((b'color',src),(b'output',dst)):
  fn('SetSharedFilterImage',[ptr,text,ptr,C.c_int]+[C.c_size_t]*5)(f,label,arr.ctypes.data,3,w,h,0,0,0)
 fn('SetFilterBool',[ptr,text,C.c_bool])(f,b'hdr',True)
 fn('CommitFilter',[ptr])(f)
 fn('ExecuteFilter',[ptr])(f)
 check()
 fn('ReleaseFilter',[ptr])(f)
 return dst
