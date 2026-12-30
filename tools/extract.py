"""Extract evaluated geometry. Run with Blender on Rev15, never save the source."""
import bpy as b, numpy as np, json, runpy, sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]
W=P/'work'
D=b.data
S=next(s for s in D.scenes if s.name.startswith('10 '))
b.context.window.scene=S
vistas=runpy.run_path(str(Path(b.data.filepath).with_name('vistas.py')))['vistas']
# Keep the balcony viewpoint inside the revised parapet.
vistas=list(vistas)
vistas[12]=[*vistas[12][:2],[8.29,16.94,7.657],*vistas[12][3:]]
vistas[13]=[*vistas[13][:2],[8.475,14.216,7.613],*vistas[13][3:]]
# Stand beyond the front bathroom leaf, looking towards the radiator.
vistas[33]=[*vistas[33][:2],[5.69, 2.484, 7.64],[5.118, 0.635, 7.178],18]
(P/'public/views.json').write_text(json.dumps(vistas),encoding='utf8')
materials=[]
for m in D.materials:
 ns=m.node_tree.nodes if m.use_nodes else []
 bs=next((n for n in ns if n.type=='BSDF_PRINCIPLED'),None)
 def inp(k,d=0):return bs.inputs[k].default_value if bs else d
 tx=next((n.image.name.split('_Diffuse')[0] for n in ns if n.type=='TEX_IMAGE' and n.image and '_Diffuse' in n.image.name),None)
 mp=next((n for n in ns if n.type=='MAPPING'),None)
 mx=next((n for n in ns if n.type=='MIX_RGB' and n.blend_type=='MULTIPLY' and not n.inputs[2].is_linked),None)
 materials.append(dict(name=m.name,r=inp('Roughness',.5),met=inp('Metallic'),emit=inp('Emission Strength'),ec=list(inp('Emission Color',[0,0,0])[:3]),trans=inp('Transmission Weight'),base=list(m.diffuse_color[:3]),tex=tx,tint=list(mx.inputs[2].default_value[:3]) if mx else None,scale=list(mp.inputs['Scale'].default_value) if mp else None))
(W/'materials.json').write_text(json.dumps(materials),encoding='utf8')
lut={m['name']:i for i,m in enumerate(materials)}
for o in S.objects:
 if o.type=='CURVE':
  o.data.bevel_resolution=min(o.data.bevel_resolution,1)
  o.data.resolution_u=min(o.data.resolution_u,6)
 if o.type=='MESH':
  for mod in o.modifiers:
   if mod.type=='BEVEL':mod.segments=min(mod.segments,1 if mod.width<.003 else 3)
b.context.view_layer.update()
deps=b.context.evaluated_depsgraph_get()
objects=[]
def arr(seq,name,n=3,dtype='f'):
 a=np.empty((len(seq),n),dtype)
 seq.foreach_get(name,a.ravel())
 return a
with (W/'verts.raw').open('wb') as out:
 for o in S.objects:
  if o.hide_render or not o.visible_get() or o.type not in ('MESH','FONT','CURVE'):continue
  c=next((c.name.split(' ')[0] for c in o.users_collection if c.name[:2].isdigit() and not c.name.startswith('00 ')),'00')
  ob=o.evaluated_get(deps)
  m=ob.to_mesh()
  if not m or not len(m.loop_triangles):
   ob.to_mesh_clear();continue
  M=np.array(ob.matrix_world)
  idx=arr(m.loop_triangles,'loops',3,'i').ravel()
  if np.linalg.det(M[:3,:3])<0:idx=idx.reshape(-1,3)[:,::-1].ravel()
  v=arr(m.vertices,'co')@M[:3,:3].T+M[:3,3]
  xyz=v[arr(m.loops,'vertex_index',1,'i').ravel()[idx]]
  normals=arr(m.corner_normals,'vector')[idx]@np.linalg.pinv(M[:3,:3])
  normals/=np.maximum(1.e-12,np.linalg.norm(normals,axis=1,keepdims=True))
  uv=arr(m.uv_layers.active.data,'uv',2)[idx] if m.uv_layers.active else np.zeros((len(idx),2))
  mats=[lut[t.name] if t else 0 for t in m.materials] or [0]
  ma=np.take(mats,arr(m.loop_triangles,'material_index',1,'i'),mode='clip').repeat(3,axis=0)
  np.hstack((xyz,normals,uv,ma)).astype('f').tofile(out)
  objects.append([o.name,c,len(idx)//3,xyz.min(0).round(5).tolist(),xyz.max(0).round(5).tolist(),mats])
  ob.to_mesh_clear()
(W/'objects.json').write_text(json.dumps(objects),encoding='utf8')
print('Export',len(objects),sum(o[2] for o in objects))
