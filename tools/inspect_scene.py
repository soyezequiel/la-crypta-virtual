import bpy as b,collections
D=b.data
print([(s.name,len(s.objects)) for s in D.scenes][:15])
S=next(s for s in D.scenes if s.name.startswith('10 '))
b.context.window.scene=S;b.context.view_layer.update()
print(S.world.name, [(n.type,n.name) for n in S.world.node_tree.nodes])
print([(c.name,c.hide_render,len(c.objects)) for c in S.collection.children])
print('excluded',[(c.name,c.exclude) for c in b.context.view_layer.layer_collection.children if c.exclude])
print(collections.Counter((o.type,o.hide_render,o.visible_get()) for o in S.objects))
stats=collections.Counter()
for o in S.objects:
 if o.hide_render:continue
 if o.type=='LIGHT':print('L',o.name,o.data.type,tuple(round(x,2) for x in o.matrix_world.translation),o.data.energy,tuple(round(x,2) for x in o.data.color))
 if o.type in {'MESH','FONT','CURVE'}:
  ob=o.evaluated_get(b.context.evaluated_depsgraph_get());m=ob.to_mesh()
  if m: stats[o.users_collection[0].name]+=sum(len(p.vertices)-2 for p in m.polygons)
  ob.to_mesh_clear()
print('triangles',sum(stats.values()),stats)
for m in D.materials:
 print('MAT',m.name,tuple(round(x,3) for x in m.diffuse_color[:3]),' '.join(n.type for n in m.node_tree.nodes) if m.use_nodes else '-')
print('images',[(i.name,tuple(i.size)) for i in D.images])
