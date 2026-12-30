from pathlib import Path
import math,sys,json
import bpy as b

W=Path(__file__).resolve().parents[1]/'work'
sys.path.insert(0,str(W.parent/'tools'))
from light_scene import prepare_scene
D=b.data
S=prepare_scene(W)
# point, min & max for parallax correction
boxes=[
((3.45,5.91,4.74),(.27,3.45,3.1),(6.4,8.13,5.96)),
((4.5,1.95,4.56),(3.05,.3,3.1),(6.4,3.46,5.96)),
((3.5,10.2,4.96),(.25,8.12,3.39),(6.43,13.12,5.96)),
((7.45,4.6,4.96),(6.42,.28,3.39),(10.15,8.12,5.96)),
((7.45,9.96,4.96),(6.42,8.12,3.39),(10.15,12.97,5.96)),
((7.6,14.4,4.96),(6.42,12.97,3.39),(10.15,17.25,5.96)),
((8.22,13.9,7.58),(6.35,10.87,6.08),(10.14,16.16,8.9)),
((6.1,9.54,7.58),(.25,8.04,6.08),(10.15,10.87,8.9)),
((7.39,3.21,7.58),(6.37,.25,6.08),(10.15,8.04,8.9)),
((2.38,5.51,7.58),(.25,.25,6.08),(6.37,8.04,8.9)),
((2.63,11.83,7.58),(.25,10.87,6.08),(6.36,13.14,8.9)),
((6.64,8.04,1.51),(2.95,7.45,0),(10.15,9.63,2.91)),
((7.46,14.5,1.52),(6.41,11.14,0),(10.15,17.29,2.91)),
((5.52,5.81,1.51),(2.95,.25,0),(10.15,7.45,2.91)),
((4.13,10.91,1.51),(2.95,9.63,0),(6.41,13.2,2.91)),
((1.55,7.9,1.51),(.2,.25,0),(2.95,13.35,2.91)),
((4.5,22,3.3),(0,13,1.34),(10.45,37,13)),
((5,-4,2.65),(-3,-15,0),(14,.25,13)),
((9.53,10.08,5.57),(8,8,3.4),(10.2,11.2,8.9)),
((8.38,18,7.52),(6.34,16.14,6),(10.4,19.5,10))]
S.render.resolution_x=1024;S.render.resolution_y=512
S.render.resolution_percentage=100;S.render.use_persistent_data=True
S.cycles.samples=96;S.cycles.use_denoising=True
S.cycles.denoiser='OPTIX'
S.render.image_settings.file_format='OPEN_EXR'
S.render.image_settings.color_mode='RGB'
S.render.image_settings.color_depth='16'
cam=D.objects.new('Probe',D.cameras.new('Probe'))
S.collection.objects.link(cam);S.camera=cam
cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
cam.rotation_euler=(math.pi/2,0,0)
cam.data.clip_start=.025
for i,(pt,lo,hi) in enumerate(boxes):
 cam.location=pt
 S.render.filepath=str(W/f'probe{i}.exr')
 b.ops.render.render(write_still=True)
(W.parent/'public/probes.json').write_text(json.dumps(boxes))

