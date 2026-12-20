"""Synchronize edited triangle sets into a temporary Blender session for Cycles."""
def apply_web_edits(W,D,S,b,np,json):
 original=json.loads((W/'scene.json').read_bytes())
 tour=json.loads((W/'tour.json').read_bytes())
 hidden,replaced=json.loads((W/'changes.json').read_bytes())
 for i in hidden:D.objects[original[i][0]].hide_render=True
 data=np.memmap(W/'tour.raw',mode='r',dtype='f').reshape(-1,3,9)
 offsets=np.cumsum([0]+[o[2] for o in tour])
 mats=[D.materials[m['name']] for m in json.loads((W/'materials.json').read_bytes())]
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
  S.collection.objects.link(D.objects.new(m.name,m))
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

