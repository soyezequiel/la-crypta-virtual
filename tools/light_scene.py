"""Synchronize edited triangle sets into a temporary Blender session for Cycles."""
import json,sys
from math import pi
from mathutils import Vector,Matrix
import bpy as b, numpy as np

def furniture_ids(W):
 ids=set()
 for filename in ('chair-data.json','furniture-data.json'):
  data=json.loads((W.parent/'src'/filename).read_bytes())
  ids.update(data['sources'])
 return ids

def prepare_scene(W,furnished=False):
 D=b.data
 S=next(s for s in D.scenes if s.name.startswith('10 '))
 b.context.window.scene=S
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
 S.cycles.samples=512
 S.cycles.use_denoising=False
 S.cycles.max_bounces=8
 S.cycles.diffuse_bounces=6
 S.cycles.glossy_bounces=2
 S.cycles.sample_clamp_indirect=4
 S.cycles.use_adaptive_sampling=False
 S.render.use_persistent_data=False
 # Afternoon light from the street. Matching direction in volume shader.
 sun=D.lights.new('Sol de tarde','SUN')
 sun.energy=16.5
 sun.color=(1,.704,.398)
 sun.angle=.014
 key=D.objects.new('Sol de tarde',sun)
 S.collection.objects.link(key)
 key.rotation_euler=Vector((-.186,1,-.41)).to_track_quat('-Z','Y').to_euler()
 for o in S.objects:
  if o.type=='LIGHT' and o.data.type=='AREA' and o.location.z<9:
   o.data.energy*=.49 if o.name.startswith(('Rebote','Apoyo','Tubo','Luz del giro','Claridad del ojo')) else .8
  if o.type=='LIGHT' and o.location.z<9.5 and o.location.y>0 and o.location.y<17.28:
   o.data.energy*=.18 if o.location.z<3.1 else .33
   # Let the HDR sky and window sources shape the rooms. Keep practical lamps warm.
   if o.name.startswith(('Rebote en cielorraso','Rebote de sala','Rebote de la oficina')):
    o.data.energy*=.52
   elif o.name.startswith(('Ventanal al billar','Claridad del estudio','Luz del jardín',
                           'Luz ventana de oficina','Luz del pulmón','Patio de luz','Luz de balcón')):
    o.data.color=(.71,.84,1.)
    o.data.energy*=1.65
  if o.type=='CURVE':
   o.data.bevel_resolution=min(o.data.bevel_resolution,1)
   o.data.resolution_u=min(o.data.resolution_u,6)
 for mat in D.materials:
  if mat.name in ('Lámpara opal','Velas eléctricas'):
   mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value*=.59
 apply_web_edits(W,D,S,furnished)
 return S

def apply_web_edits(W,D,S,furnished):
 original=json.loads((W/'scene.json').read_bytes())
 tour=json.loads((W/'tour.json').read_bytes())
 hidden,replaced=json.loads((W/'changes.json').read_bytes())
 for i in hidden:D.objects[original[i][0]].hide_render=True
 data=np.memmap(W/'tour.raw',mode='r',dtype='f').reshape(-1,3,9)
 offsets=np.cumsum([0]+[o[2] for o in tour])
 mats=[D.materials[m['name']] for m in json.loads((W/'materials.json').read_bytes())]
 edited={}
 for i in replaced:
  a=data[offsets[i]:offsets[i+1]]
  n=len(a)
  m=D.meshes.new('Web '+tour[i][0])
  m.vertices.add(3*n);m.loops.add(3*n);m.polygons.add(n)
  m.vertices.foreach_set('co',np.ascontiguousarray(a[:,:,:3]).ravel())
  m.loops.foreach_set('vertex_index',np.arange(n*3,dtype='i'))
  m.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype='i'))
  m.update(calc_edges=True)
  ids,ix=np.unique(a[:,0,8].astype('i'),return_inverse=True)
  for mat in ids:m.materials.append(mats[mat])
  m.polygons.foreach_set('material_index',ix.astype('i'))
  uv=m.uv_layers.new()
  uv.data.foreach_set('uv',np.ascontiguousarray(a[:,:,6:8]).ravel())
  edited[i]=D.objects.new(m.name,m)
  S.collection.objects.link(edited[i])
 light=D.lights.new('Luz de mostrador','POINT')
 light.energy=24;light.color=(1,.54,.28);light.shadow_soft_size=.21
 key=D.objects.new('Luz de mostrador',light)
 key.location=(1.35,11.23,2.12);S.collection.objects.link(key)
 for pos,energy,rgb,size in [((1.612,4.65,2.47),108,(1,.92,.83),.68),((1.612,3.68,1.423),25,(.79,.89,1),.49),((.57,10.42,4.918),18,(1,.88,.41),.24),((3.46,1.91,2.36),39,(1,.81,.64),.34),((7.68,15.87,2.21),24,(1,.79,.65),.31),((8.09,1.67,5.42),35,(1,.75,.46),.38),((5.05,-.35,2.24),27,(.59,.81,1),.48)]:
  lamp=D.lights.new('Aplique web','POINT')
  lamp.energy=energy;lamp.color=rgb;lamp.shadow_soft_size=size
  key=D.objects.new('Luz local',lamp);key.location=pos;S.collection.objects.link(key)
 b.context.view_layer.update()
 print('Adjusted for web',len(hidden),len(replaced),flush=True)

 # Indices refer to the evaluated web tour, not the original Blender ordering.
 # Keep all receiver UVs so portable pieces still sample their own illumination.
 ids=set() if furnished else furniture_ids(W)
 # Rev15 props replaced by interactive models and the removed landing bench.
 assert tour[7279][0]=='Bola de billar' and tour[9816][0]=='Banco del pasillo'
 ids.update(range(7279,7301))
 ids.update(range(1751,1812))
 ids.update(range(13378,13458))
 ids.update(range(6801,6808))
 ids.update((9816,9817))
 for i in ids:
  obj=edited[i] if i in edited else D.objects[tour[i][0]]
  obj.hide_render=True
 print('Excluded from lighting:',len(ids),flush=True)
