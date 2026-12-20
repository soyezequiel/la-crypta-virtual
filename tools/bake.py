"""Launch from Blender in background mode on the original scene. Only writes work/."""
import bpy as b, numpy as np, json, sys
from mathutils import Vector
from pathlib import Path
W=Path(__file__).resolve().parents[1]/'work'
D=b.data
S=next(s for s in D.scenes if s.name.startswith('10 '))
b.context.window.scene=S
from mathutils import Matrix
from math import pi
for name,(origin,offset,turn) in json.loads((W/'moves.json').read_text()).items():
 p=Vector((*origin,0))
 o=D.objects[name]
 o.matrix_world=Matrix.Translation(p+Vector((*offset,0)))@Matrix.Rotation(turn*pi/2,4,'Z')@Matrix.Translation(-p)@o.matrix_world
pr=b.context.preferences.addons['cycles'].preferences
pr.compute_device_type='OPTIX'
pr.get_devices()
for device in pr.devices:
 device.use=device.type=='OPTIX' and '3080 Ti' in device.name
 if device.use:print('OptiX:',device.name,flush=True)
assert any(d.use for d in pr.devices)
S.render.engine='CYCLES'
S.cycles.device='GPU'
S.cycles.samples=int(sys.argv[-1]) if '--' in sys.argv else 192
S.cycles.use_denoising=False
S.cycles.max_bounces=6
S.cycles.diffuse_bounces=4
S.cycles.glossy_bounces=2
S.cycles.sample_clamp_indirect=4
S.cycles.use_adaptive_sampling=False
S.render.use_persistent_data=False
# Afternoon light from the street. Matching direction in volume shader.
sun=D.lights.new('Sol de tarde','SUN')
sun.energy=16.5
sun.color=(1,.704,.398)
sun.angle=.021
key=D.objects.new('Sol de tarde',sun)
S.collection.objects.link(key)
key.rotation_euler=Vector((-.186,1,-.41)).to_track_quat('-Z','Y').to_euler()
for o in S.objects:
 if o.type=='LIGHT' and o.data.type=='AREA' and o.location.z<9:
  o.data.energy*=.49 if o.name.startswith(('Rebote','Apoyo','Tubo','Luz del giro','Claridad del ojo')) else .8
 if o.type=='LIGHT' and o.location.z<9.5 and o.location.y>0 and o.location.y<17.28:
  o.data.energy*=.18 if o.location.z<3.1 else .33
 if o.type=='CURVE':
  o.data.bevel_resolution=min(o.data.bevel_resolution,1)
  o.data.resolution_u=min(o.data.resolution_u,6)
for mat in D.materials:
 if mat.name in ('Lámpara opal','Velas eléctricas'):
  mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value*=.59
sys.path.insert(0,str(W.parent/'tools'))
from light_scene import apply_web_edits
apply_web_edits(W,D,S,b,np,json)
# White receivers are invisible to all secondary and shadow rays
N,rows=json.loads((W/'size.json').read_text())
r=np.load(W/'receivers.npy').reshape(-1,5)
me=D.meshes.new('Atlas')
me.vertices.add(len(r));me.loops.add(len(r));me.polygons.add(len(r)//3)
me.vertices.foreach_set('co',np.ascontiguousarray(r[:,:3]).ravel())
me.loops.foreach_set('vertex_index',np.arange(len(r),dtype='i'))
me.polygons.foreach_set('loop_start',np.arange(0,len(r),3,dtype='i'))
me.update(calc_edges=True)
uv=me.uv_layers.new()
uv.data.foreach_set('uv',np.ascontiguousarray(r[:,3:]/N).ravel())
ob=D.objects.new('Irradiance',me)
S.collection.objects.link(ob)
for channel in ('diffuse','glossy','transmission','volume_scatter','shadow'):
 setattr(ob,'visible_'+channel,False)
mat=D.materials.new('Lambert')
mat.use_nodes=True
nt=mat.node_tree
nt.nodes.clear()
diff=nt.nodes.new('ShaderNodeBsdfDiffuse')
diff.inputs[0].default_value=(1,1,1,1)
nt.links.new(diff.outputs[0],nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
img=D.images.new('Irradiance',N,N,alpha=True,float_buffer=True)
img.colorspace_settings.name='Non-Color'
node=nt.nodes.new('ShaderNodeTexImage');node.image=img
nt.nodes.active=node
me.materials.append(mat)
b.context.view_layer.update()
b.ops.object.select_all(action='DESELECT')
ob.select_set(True)
b.context.view_layer.objects.active=ob
print('Baking',len(me.polygons),S.cycles.samples,flush=True)
b.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=0,use_clear=True)
px=np.empty(N*N*4,'f')
img.pixels.foreach_get(px)
np.save(W/'baked.npy',px.reshape(N,N,4))
print('Baked',px.max(),px.mean(),flush=True)


