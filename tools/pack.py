"""Quantized geometry by spatial cluster, with dedicated channels for parquet."""
import numpy as np,json,collections
from pathlib import Path
P=Path(__file__).resolve().parents[1]
W=P/'work'
obs=json.loads((W/'tour.json').read_text())
data=np.memmap(W/'tour.raw',mode='c',dtype='f').reshape(-1,3,9)
uv=np.load(W/'uv.npy',mmap_mode='r')
# In Rev15 two combined foliage meshes stayed at the pre-Rev13 elevation.
# Translate the leaves in the web export and sample the corresponding lawn chart.
uv=np.array(uv)
groups=collections.defaultdict(list)
# Replaced in the web viewer by detailed models at the same locations.
# Keep original footprints for navigation and atlas indexing for the rest of the house.
replaced={
 '17.09':{'Guarda de baño','Mochila de loza','Pie de inodoro','Taza','Asiento','Lavamanos','Cuenco','Espejo','Canilla de baño'},
 '17.03':{'Candelero','Corona de latón','Corona','Remate','Peana del caballo','Caballo • cuello','Crin','Orejas'},
 '16':{'Pata de metegol','Lateral de metegol','Arco de metegol','Cancha',
       'Barra giratoria','Jugador','Cabeza de jugador'},
 '12':{'Banco de jardín','Sillón de jardín'},
 '17.11':{'Dispenser','Bidón de agua','Banco del pasillo','Respaldo de banco',
          'Pie de silla de terraza','Cordón trenzado','Aro de silla','Radiador de oficina','Marco blanco','Travesaño blanco','Lona de la terraza'},
 '17.12':{'Lavarropas','Tapa de carga','Perfil de tapa','Perilla de lavado'},
 '17.21':{'Cafetera','Bandeja de café','Display','Pico de café'}
}
# Cut the bank to the actual landing polygon, keeping the lightmap attributes
# of generated edge vertices. Leave the bevel, stone and risers untouched.
def pave(tris,charts,faces):
 out=[]
 for t in np.concatenate((tris,charts),axis=2):
  pieces=[list(t)]
  for face in faces:
   rest=[]
   for poly in pieces:
    for a,b in zip(face,np.roll(face,-1,axis=0)):
     if not poly:break
     normal=np.array([a[1]-b[1],b[0]-a[0]])
     prev=poly[-1]
     d=(prev[:2]-a)@normal
     inside,outside=[],[]
     for p in poly:
      e=(p[:2]-a)@normal
      if (d<0)!=(e<0):
       cut=prev+(p-prev)*d/(d-e)
       inside.append(cut);outside.append(cut)
      (outside if e<0 else inside).append(p)
      prev,d=p,e
     if len(outside)>=3:rest.append(outside)
     poly=inside
   pieces=rest
  for poly in pieces:
   for i in range(1,len(poly)-1):out.append([poly[0],poly[i],poly[i+1]])
 return np.asarray(out,dtype='f').reshape(-1,3,11)
# Keep the baked charts of the masonry outside the new window openings.
window_walls=set()
windows=[np.array([[y,4.54],[v,4.54],[v,5.54],[y,5.54]])
         for y,v in [(13.39,14.72),(15.59,16.79)]]
# Keep the parapet flush with the kitchen. Move the office front back,
# leaving the ground and kitchen storeys of the shared side wall intact.
facade=17.50
setback=19.39-facade
recess=1.16
rear=16.30-recess
reveal=15.824-recess
windows.append(np.array([[reveal,6.48],[18,6.48],[18,9.2],[reveal,9.2]]))
# Indices in the evaluated Rev15 export, including the open door leaves.
office_front={*range(29,33),*range(73,83),118,*range(590,601),*range(758,762),
              1884,4500,4501,*range(8714,8719),9055,*range(9134,9182),
              *range(9268,9272),*range(9778,9788),*range(9881,9887),*range(9889,9892)}
office_sides={42,43,72,1427,1886,5828,9266,9267,9273,9887,9888,12480,12481}
assert obs[9051][0]=='Paño de oficina.003' and obs[9182][0]=='Baldosa de terraza'
j=0
for obj,(name,c,k,a,b,materials) in enumerate(obs):
 base=name.split('.')[0]
 if (c=='17.10' or 'Tabique.049'<=name<='Tabique.053' or
     (c=='17.02' and base in ('Jamba de paso','Tapajuntas','Junquillo','Dintel','Guardapolvo')
      and 14.86<a[1]<15.14 and 6.73<a[0]<8 and b[1]<15.16) or
     (c=='17.02' and 17.0<a[1]<17.25 and base!='Tabique' and 7.59<a[0]<9.16 and b[1]<17.28)):
  j+=k
  continue
 if name=='Tabique.071' or (c=='17.11' and 6.42<a[0]<6.44 and b[0]<6.71 and
                            b[1]>13.39 and a[1]<16.79 and a[2]<5.54 and b[2]>4.54):
  window_walls.update(range(j,j+k))
 if (c=='17.06' or base in replaced.get(c,()) or
     (c=='17.12' and base in ('Frasco de lavado','Tapa de frasco') and b[1]<14)):
  j+=k
  continue
 if c in ('leaf:streetP','leaf:wc','leaf:kitchen') or name in ('Aplique.001','Tulipa.003','Tulipa.004','Tulipa.005','Tabique alto.014'):
  j+=k
  continue
 tri=data[j:j+k]
 y=tri[:,:,1]
 if obj in office_front:
  y-=recess
  if obj==30:
   # Continuous garden-facing brickwork around the new exposed corner.
   x=tri[:,:,0]
   x[x<6.70]-=.26
 elif obj in office_sides:
  y[y>15.8]-=recess
 elif obj in (40,1887,9182,782):
  y[y<16.6]-=recess
 elif obj in (9050,9053,9054,9056):
  y[y>15.8]-=recess
 elif obj==9051:
  # New short return between the last office pane and the balcony door.
  # Reuse the brick and light chart of the part removed above the low wall.
  return_id=j
  jamb=tri.copy()
  jy,jz=jamb[:,:,1],jamb[:,:,2]
  jy[:]=np.where(jy<16,jy-recess,jy-facade+rear-.26)
  jz[jz<2]+=6.48-a[2]
  jamb_charts=uv[j:j+k]
 elif obj in (9080,9081):
  y-=.58
 elif 9107<=obj<=9133 or 9769<=obj<=9777:
  y-=1.10
 if name in ('Base de balcón','Baldosa de terraza'):
  y=tri[:,:,1]
  y[y>19.0]-=setback
 if c=='05' and a[1]>19.28 and b[1]<19.56 and 5.8<a[2]<6.5 and base in ('Cornisa','Goterón'):
  # Retain only the narrow lip of the stone courses in front of the brick.
  tri[:,:,1]-=setback+.09
 if name=='Retorno corto':
  z=tri[:,:,2]
  z[z>6.37]+=.10
 if c=='05' and base in ('Protección de terraza','Poste lateral'):
  # Extend both side rails between the new jambs and the front posts.
  y[:]=rear+.01+(y-17.42)*(17.44-rear-.01)/(19.33-17.42)
 elif c=='05' and base in ('Retorno lateral de terraza','Cubremuro de terraza'):
  j+=k
  continue
 if c=='05' and base in ('Pretil de terraza','Malla de seguridad','Balaustre','Pasamanos') and 19.3<b[1]<19.4:
  y=tri[:,:,1]
  y[y>19.0]-=setback
  if base=='Pretil de terraza':
   # Meet the top of the brickwork without overlapping the facade.
   z=tri[:,:,2]
   z[z<6.0]+=6.071-a[2]
   x=tri[:,:,0]
   x[x<6.5]+=6.69-a[0]
 if c=='12' and name.startswith('Bandera de balcón'):
  tri[:,:,1]-=setback
 # This trailing vine hung from the removed overhang. Keep the separate
 # vines growing on the window sill and either side of the downpipe.
 if c=='13' and 'Sarmientos.040'<=name<='Sarmientos.057':
  j+=k
  continue
 # The wall is solid around the powder room, then turns into a low apron
 # against the stringer. The balusters above the nosing are in the open.
 if name=='Cierre bajo escalera':
  tri[:,:,1]=8.15+(tri[:,:,1]-8.15)*.44
 if name=='Zócalo bajo escalera':
  tri[:,:,1]=8.14+(tri[:,:,1]-8.14)*.444
 if name=='Encuentro del bajo escalera':
  height=.128+.674*(tri[:,:,0]-7.95)
  tri[:,:,2]=3.39+(tri[:,:,2]-3.39)*height/2.50
 # Flared start to the stairs. Pull the first newel forward and taper the
 # displacement to zero at the winder. Keep the top landing and WC intact.
 if (c=='17.16' and b[1]>10.038 and a[0]<8.89) or name=='Encuentro del bajo escalera':
  x,y,z=[tri[:,:,q] for q in range(3)]
  left=np.clip((8.889-x)/.94,0,1)
  near=np.clip((11.11-y)/.915,0,1)
  mask=(y>10.03)&(z<5.224)&(x<8.889)
  depth=.744*left*near*mask
  # Inverse transpose of the locally sheared surface for the normals.
  dx=.744/.94*near*mask*(x>7.949)
  dy=.744/.915*left*mask*(y>10.195)
  normals=tri[:,:,3:6]
  normals[:,:,1]/=1.+dy
  normals[:,:,0]-=dx*normals[:,:,1]
  normals/=np.maximum(np.linalg.norm(normals,axis=2,keepdims=True),1.e-6)
  tri[:,:,1]-=depth
 if name=='Listel de escalera principal.001':
  j+=k
  continue
 # The garden side of the fence has a low brick plinth and a mesh screen above it.
 if c=='08' and name in ('Medianera de jardín','Albardilla'):
  tri[:,:,2]=.41+(tri[:,:,2]-.41)*.583
 if c=='08' and name in ('Muro del fondo','Remate del cerco'):
  tri[:,:,2]=.81+(tri[:,:,2]-.81)*.886
 if c=='13' and base in ('Rama de arbusto','Rama','Sarmientos') and a[1]>34.43 and b[0]<2.88 and a[2]<3.91:
  j+=k
  continue
 if c=='13' and base=='Fondo':
  tri[:,:,0]=1.306+(tri[:,:,0]-1.306)*1.19
  tri[:,:,1]=36.288+(tri[:,:,1]-36.288)*1.18
 # Match the narrower opening beside the chaise and radiator in the vestibule.
 if c=='17.02' and base in ('Contrahuella del comedor','Huella ancha de nogal','Nariz maciza',
                             'Umbral del comedor','Nariz del comedor') and 7.3<a[1]<7.99:
  tri[:,:,0]=np.minimum(tri[:,:,0],4.334)
 if c=='17.22' and base=='Elemento del radiador' and (a[1]<1.73 or b[1]>2.44):
  j+=k
  continue
 if c=='17.22' and base=='Colector de agua':
  tri[:,:,1]=2.085+(tri[:,:,1]-2.085)*.683
 # Keep the cornice clear of the paired arched recess.
 if base=='Media caña de yeso' and 6.40<a[0]<6.49 and 7<a[1]<7.05:
  tri[:,:,1]=7.954+(tri[:,:,1]-a[1])*(b[1]-7.954)/(b[1]-a[1])
 # Stack the wooden shutters either side of the rear window.
 if c=='05' and materials==[110] and base in ('Postigo','Lama','Bastidor') and 17.58<a[1]<17.75 and 7.8<a[0]<9.35:
  tri[:,:,0]+=(-.832 if a[0]<8.53 else .551 if a[0]<8.9 else .24)
 if c=='leaf:study':
  # Handle on the right as seen from the landing. Rotate the complete leaf and its normals.
  angle=np.radians(-19.48)
  rot=np.array([[np.cos(angle),np.sin(angle)],[-np.sin(angle),np.cos(angle)]])
  tri[:,:,:2]=(tri[:,:,:2]-[6.873,3.495])@rot+[7.783,3.495]
  tri[:,:,3:5]=tri[:,:,3:5]@rot
 if name in ('Contención','Sardinel','Larguero del cerco','Larguero del cerco.001'):
  # Continue the brickwork, cap and rails into the existing left pier.
  # The old chart includes the buried part of the bank and the pier.
  # Reuse its exposed patch on the yard side. Material UVs are world-space.
  y=tri[:,:,1]
  inside=y.min(1)>y.max()-.0005
  chart=uv[j:j+k][inside]
  lo,span=chart.min((0,1)),np.ptp(chart,axis=(0,1))
  if name=='Contención':
   chart=lo+span*[.14,.49]+(chart-lo)*[.15,.48]
  else:
   chart[:,:,0]=lo[0]+span[0]*.16+(chart[:,:,0]-lo[0])*.46
  uv[j:j+k][inside]=chart
  x=tri[:,:,0]
  x[x<6]-=2.351
 if name=='Talud natural':
  bank=slice(j,j+k)
 if name=='Acceso peatonal desde la vereda':
  faces=tri[np.all(tri[:,:,2]==tri[:,:,2].max(),axis=1),:,:2]
  assert len(faces)==5
 if name=='Césped • talud':
  p=tri[:,:2,:2].mean(1)
  keep=np.ones(k,dtype=bool)
  for face in faces:
   for_blade=np.ones(k,dtype=bool)
   for a,b in zip(face,np.roll(face,-1,axis=0)):
    for_blade&=(p-a)@np.array([a[1]-b[1],b[0]-a[0]])>=0
   keep&=~for_blade
 # Isolated vine fragment and redundant trim across the balcony.
 if name in ('Sarmientos.065','Filete.013'):
  j+=k
  continue
 if c in ('leaf:miniR','leaf:miniL'):
  if name in ('Falleba.018','Manija de ventana.018'):
   tri[:,:,0]=2.85-tri[:,:,0]
   tri[:,:,3]*=-1
   tri[:]=tri[:,::-1].copy()
  if name.startswith(('Falleba','Manija de ventana')):tri[:,:,2]+=.29
  if not name.startswith(('Divisor','Junquillo')):
   x=tri[:,:,0]
   if c=='leaf:miniR':x[:]=2.574+(x-2.574)*1.048
   else:x[:]=1.066+(x-1.066)*1.048
 if name=='Base • Jardín':
  v=tri[:,:,:3]
  ix=np.argmax(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])[:,2])
  lawn=np.linalg.solve(np.c_[v[ix,:,:2],np.ones(3)],uv[j+ix])
 if name=='Césped • jardín':
  pos=tri[:,:,:3].mean(1)
  # Leave the sunken patio and paving clear.
  move=((pos[:,0]<8.17)&(pos[:,1]>=20.48))|(pos[:,1]>=22.49)|((pos[:,0]<6.43)&(pos[:,1]>=18.35))
  # Widen and fan the triangular blades from their roots. Clip to the existing
  # footprints of the stepping stones, gravel, stage and sunken patio.
  roots=tri[:,:2,:2].mean(1)
  x,y=roots.T
  keep=move.copy()
  for label,_,_,lo,hi,_ in obs:
   if label.startswith('Laja sobre césped') and not (2.20<lo[0]<7.99 and 22.9<lo[1]<25):
    keep&=~((x>lo[0]-.012)&(x<hi[0]+.012)&(y>lo[1]-.012)&(y<hi[1]+.012))
  # The concert floor is removable. Continue the lawn below the platform.
  width=1.68+.18*np.cos(1.84*y+2.86*x)
  tri[:,:2,:2]=roots[:,None,:]+(tri[:,:2,:2]-roots[:,None,:])*width[:,None,None]
  tri[:,2,:2]=roots+1.44*(tri[:,2,:2]-roots)
  tri[:,2,2]=.389+(tri[:,2,2]-.389)*(1.74+.24*np.sin(2*x)*np.cos(2.3*y))
  # Replant the cut blades in nearby gaps. Reuse their normals and materials
  # rather than adding another grass mesh or another pass to the renderer.
  cut=np.flatnonzero(~keep)
  rng=np.random.default_rng(1367)
  source=rng.choice(np.flatnonzero(keep),len(cut),replace=False)
  delta=roots[source]-roots[cut]+rng.uniform(-.012,.012,(len(cut),2))
  tri[cut,:,:2]+=delta[:,None,:]
  tri[:,:,2]+=.952
  coords=tri[:,:,:2].copy()
  coords[:,:,1]=np.maximum(coords[:,:,1],22.62)
  uv[j:j+k]=coords@lawn[:2]+lawn[2]
  print("Grass",len(tri),"replanted",len(cut))
 if name=='Plantas en macetas':
  tri[:,:,2]+=.952
 pos=tri[:,:,:3].mean(1)
 if c=='13':
  # The courtyard creeper used to cross both kitchen walls.
  p=tri[:,:,:3]
  through=((p[:,:,0]>6.40)&(p[:,:,0]<10.10)&(p[:,:,1]>13.02)&
           (p[:,:,1]<17.34)&(p[:,:,2]>3.38)&(p[:,:,2]<5.92)).any(1)
  # No unsupported ivy over the open sides of the terrace.
  through|=((p[:,:,0]>6.68)&(p[:,:,0]<10.15)&(p[:,:,1]>rear)&
            (p[:,:,1]<17.32)&(p[:,:,2]>6.08)).any(1)
  through|=((p[:,:,0]>6.05)&(p[:,:,0]<10.86)&(p[:,:,1]>rear+.01)&
            (p[:,:,1]<18.1)&(p[:,:,2]>6.49)).any(1)
  if base=='Parra del patio • hojas plegadas':
   through|=(pos[:,0]>6)&(pos[:,1]>19.2)
  if base in ('Medianeras • hiedra','Ramillas','Cercos y arbustos'):
   through|=((p[:,:,0]<2.47)&(p[:,:,1]>32.086)&(p[:,:,2]<3.974)).any(1)
 indices=np.floor(pos/[4,4,3]).astype(int)
 # separate transparent panes, which do not cast opaque shadows
 trans=np.isin(tri[:,0,8],[28,164,163])
 key=indices@np.array([10000,100,1])
 # Switch the stage and freestanding tables without hiding a piece of the ground.
 if ((c=='12' and base in ('Tarima','Césped de escenario','Frente OSB','Tabla de pino','Caballete','Refuerzo',
                           'Soporte de guirnalda','Cable del jardín','Casquillo de guirnalda','Bombita de guirnalda'))
     or (base=='Pata de mesa' and a[1]>30)
     or (base=='Laja sobre césped' and 2.20<a[0]<7.99 and 22.9<a[1]<25)):
  key+=10000000
 for code in np.unique(key):
  for flag in np.unique(trans):
   ids=np.flatnonzero((key==code)&(trans==flag))
   if c=='13':ids=ids[~through[ids]]
   if name=='Césped • talud':ids=ids[keep[ids]]
   if len(ids):groups[(int(code),bool(flag),c[5:] if c.startswith("leaf:") else None)].append(j+ids)
 j+=k
def open_grille(tris,charts):
 # Clip in door-rest coordinates, interpolating every attribute at the four reveals.
 # This also opens the depth mesh used for sunlight when the leaf is closed.
 out=[]
 for tri in np.concatenate((tris,charts),axis=2):
  poly=list(tri)
  for axis,bound,sign in ((1,1.31,1),(1,1.508,-1),(2,4.66,1),(2,4.912,-1)):
   if not poly:break
   inner,outer=[],[]
   a=poly[-1]
   for b in poly:
    da,db=sign*(a[axis]-bound),sign*(b[axis]-bound)
    if (da<0)!=(db<0):
     v=a+(b-a)*da/(da-db)
     inner.append(v);outer.append(v)
    (inner if db>=0 else outer).append(b)
    a=b
   for i in range(1,len(outer)-1):out.append([outer[0],outer[i],outer[i+1]])
   poly=inner
 vertices=np.asarray(out).reshape(-1,11)
 return vertices[:,:9],vertices[:,9:]

# Repeat the pickets at the same 179 mm pitch on the new wall section.
picket=next(i for i,o in enumerate(obs) if o[0]=='Listón de la verja.008')
start=sum(o[2] for o in obs[:picket])
end=start+obs[picket][2]
copies=np.tile(data[start:end],(12,1,1))
copies[:,:,0]-=np.repeat(np.arange(9,21)*.179,end-start)[:,None]
extra_charts=np.tile(uv[start:end],(12,1,1))
window_ids=np.array(sorted(window_walls))
manifest=[]
with (W/'packed.bin').open('wb') as out:
 for (code,glass,leaf),slices in groups.items():
  ids=np.concatenate(slices)
  if leaf=='main':
   v,chart=open_grille(data[ids],uv[ids])
  else:
   raw=data[ids];maps=uv[ids]
   cut=(ids>=bank.start)&(ids<bank.stop)&(raw[:,:,0].min(1)<5.61)&(raw[:,:,1].min(1)<-4.06)
   if np.any(cut):
    edge=pave(raw[cut],maps[cut],faces)
    raw=np.concatenate((raw[~cut],edge[:,:,:9]))
    maps=np.concatenate((maps[~cut],edge[:,:,9:]))
   sides=np.isin(ids,window_ids)
   if np.any(sides):
    strip=raw[sides].copy()
    strip[:,:,:3]=strip[:,:,[1,2,0]]
    edge=pave(strip,maps[sides],windows)
    edge[:,:,:3]=edge[:,:,[2,0,1]]
    raw=np.concatenate((raw[~sides],edge[:,:,:9]))
    maps=np.concatenate((maps[~sides],edge[:,:,9:]))
   if return_id in ids:
    raw=np.concatenate((raw,jamb))
    maps=np.concatenate((maps,jamb_charts))
   if start in ids:
    raw=np.concatenate((raw,copies))
    maps=np.concatenate((maps,extra_charts))
   v=raw.reshape(-1,9)
   chart=maps.reshape(-1,2)
  lo=v[:,:3].min(0);size=np.maximum(v[:,:3].max(0)-lo,.0001)
  p=np.zeros((len(v),10),np.uint16)
  p[:,:3]=np.rint((v[:,:3]-lo)/size*65535)
  p[:,3]=v[:,8]
  p[:,4:6]=np.rint(chart*65535)
  p.view('uint8')[:,12:15]=np.rint((v[:,3:6]+1)*127.5).clip(0,255)
  q=((v[:,8]>=126)&(v[:,8]<=132))|(v[:,8]==2)
  p[q,8:10]=np.rint((v[q,6:8]+1)*16384)
  unique,ind=np.unique(p.view('V20').ravel(),return_inverse=True)
  manifest.append(dict(lo=lo.tolist(),size=size.tolist(),glass=glass,n=len(unique),count=len(ind)))
  if leaf:manifest[-1]['leaf']=leaf
  if code>9000000:manifest[-1]['event']=True
  unique.tofile(out);ind.astype('uint32').tofile(out)
print(len(groups),'clusters',sum(m['n'] for m in manifest),'vertices')
(W/'packed.json').write_text(json.dumps(manifest))

