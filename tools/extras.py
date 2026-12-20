"""Additional geometry in the web export, also used for Cycles light transport."""
import numpy as np
def additions(mesh,reshape):
 def solid(name,lo,hi,material,template=11996,collection='17.11'):
  t=mesh(template)[0]
  for axis,(a,b) in enumerate(zip(lo,hi)):reshape(t,axis,a,b)
  t[:,:,8]=material
  return name,t,collection
 from reference import fittings
 yield from fittings(mesh,solid)
 for j in range(1,10):
  t=mesh(11929)[0];t[:,:,1]+=.116*j
  yield 'Barrote continuo',t,'17.16'
 for i in [5929,5930,5931]:
  t=mesh(i)[0]
  reshape(t,1,10.106,11.11)
  yield ['Extensión de losa','Base de parquet nueva','Parquet nuevo'][i-5929],t,'17.01'
 yield solid('Peldaño al balcón',(1.02,3.48,6.084),(2.61,3.81,6.264),94)
 yield solid('Nariz de peldaño',(1.02,3.465,6.23),(2.61,3.834,6.27),16)
 yield solid('Umbral al balcón',(1.025,3.21,6.405),(2.615,3.5,6.45),106)
 for i,x in enumerate([1.444,2.19]):
  group='leaf:miniL' if i==0 else 'leaf:miniR'
  for j,z in enumerate([7.602,7.312,6.782]):
   yield solid('Divisor del vidrio',(x-.358,3.462,z),(x+.36,3.493,z+.025),9,11996,group)
  yield solid('Junquillo vertical',(x-.012,3.456,6.49),(x+.012,3.49,8.075),9,11996,group)
 yield solid('Vidrio de banderola',(1.07,3.445,8.132),(2.58,3.46,8.305),164)
 # A shallow cabinet is recessed against the masonry behind the dark vestibule leaf.
 for z in (3.415,3.91,4.4,4.91,5.435):
  yield solid('Repisa del zaguán',(9.098,.357,z),(9.945,.507,z+.028),17)
 for x in (9.062,9.944):
  yield solid('Costado del armario',(x,.36,3.396),(x+.035,.509,5.47),94)
 # Deep enamel bath. Rounded continuous rim, sloping interior and recessed base.
 def ring(w,l,r,z):
  pts=[]
  for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
   for angle in np.linspace(j*np.pi/2,(j+1)*np.pi/2,12):
    pts.append([3.602+(w-r)*sx+r*np.cos(angle),2.307+(l-r)*sy+r*np.sin(angle),z])
  return np.array(pts)
 rings=[ring(*v) for v in [(.364,.83,.081,6.097),(.364,.83,.081,6.164),(.394,.888,.074,6.186),(.405,.89,.067,6.635),(.422,.914,.058,6.648),(.423,.916,.058,6.685),(.419,.912,.065,6.696),(.361,.853,.162,6.696),(.35,.84,.17,6.682),(.341,.827,.17,6.648),(.294,.706,.217,6.277),(.268,.664,.22,6.244),(.236,.637,.222,6.234),(.001,.001,.001,6.234)]]
 tris=[]
 for a,b in zip(rings,rings[1:]):
  for j in range(len(a)):
   tris.extend([[a[j-1],a[j],b[j]],[a[j-1],b[j],b[j-1]]])
 t=np.zeros((len(tris),3,9),'f');t[:,:,:3]=tris
 n=np.cross(t[:,1,:3]-t[:,0,:3],t[:,2,:3]-t[:,0,:3])
 t[:,:,3:6]=(n/np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12))[:,None,:]
 t[:,:,8]=81
 yield 'Bañera esmaltada',t,'17.18'
 for ix,(lo,hi) in enumerate([((3.24,2.84,6.775),(3.315,3.15,6.838)),((3.17,2.865,6.785),(3.25,2.907,6.824)),((3.17,3.092,6.785),(3.25,3.134,6.824)),((3.31,2.974,6.793),(3.515,3.017,6.827)),((3.48,2.974,6.755),(3.516,3.017,6.826))]):
  yield solid('Grifería cromada',lo,hi,96)
 yield solid('Desagüe de bañera',(3.54,2.78,6.232),(3.609,2.85,6.239),43,12008)
 # Plastered envelope and timber reception desk at the back of the garage.
 for lo,hi in [((.295,9.04,.001),(.327,12.857,2.637)),((.297,12.814,.002),(2.846,12.87,2.894)),((2.797,8.705,0),(2.84,12.85,2.89)),((.27,8.78,2.625),(2.838,12.86,2.667))]:
  yield solid('Enlucido de recepción',lo,hi,72)
 yield solid('Friso de azulejos',(.328,9.19,.01),(.349,12.82,1.32),39)
 yield solid('Mostrador de recepción',(.38,11.43,.03),(2.48,11.933,1.003),125)
 yield solid('Cubierta de cedro',(.34,11.36,1.002),(2.536,12.006,1.064),20,10449)
 for j in range(7):
  x=.421+j*.286
  yield solid('Tablero de mostrador',(x,11.412,.125),(x+.259,11.434,.928),136)
 for z in (.067,.952):
  yield solid('Moldura de mostrador',(.37,11.396,z),(2.493,11.446,z+.045),16)
 for i in range(9228,9296):
  t=mesh(i)[0];t[:,:,:3]+=[-.11,5.88,-5.796]
  yield 'Notebook recepción',t,'17.12'

