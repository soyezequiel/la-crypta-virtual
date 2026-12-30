"""Bake diffuse light on the original scene in Blender background mode."""
from pathlib import Path
import sys,json
import bpy as b, numpy as np

W=Path(__file__).resolve().parents[1]/'work'
sys.path.insert(0,str(W.parent/'tools'))
from light_scene import prepare_scene,furniture_ids
D=b.data
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
furnished='--furniture' in args
S=prepare_scene(W,furnished)
if args and args[-1].isdigit():S.cycles.samples=int(args[-1])
# White receivers are invisible to all secondary and shadow rays.
N,rows=json.loads((W/'size.json').read_text())
r=np.load(W/'receivers.npy').reshape(-1,3,5)
if furnished:
 # Only bake onto portable objects. Small details share a texel by position
 # and normal, so leave any sample shared with the architecture untouched.
 uv=np.load(W/'uv.npy',mmap_mode='r')
 tour=json.loads((W/'tour.json').read_bytes())
 movable=furniture_ids(W)
 owner=np.zeros((N,N),np.uint8)
 start=0
 for i,obj in enumerate(tour):
  end=start+obj[2]
  coords=(uv[start:end].reshape(-1,2)*N).astype('i')
  owner[coords[:,1],coords[:,0]]|=1 if i in movable else 2
  start=end
 assert start==len(uv)
 # A detail triangle covers one pixel. Chart vertices use exactly the UVs
 # of the source mesh, separated from adjacent charts by five pixels.
 x,y=r[:,0,3:].astype('i').T
 r=r[owner[y,x]==1]
 assert len(r)>0
r=r.reshape(-1,5)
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
px=px.reshape(N,N,4)
if furnished:
 y,x=np.nonzero(px[:,:,3]>0)
 np.savez(W/'furniture-light.npz',y=y,x=x,color=px[y,x])
 print('Furniture samples:',len(x),flush=True)
else:
 np.save(W/'baked.npy',px)
print('Baked',px.max(),px.mean(),flush=True)
