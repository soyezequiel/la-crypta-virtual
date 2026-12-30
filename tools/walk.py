from pathlib import Path
import sys,json,collections
P=Path(__file__).resolve().parents[1]
W=P/'work'
sys.path.insert(0,str(W/'lib'))
import numpy as np,cv2
from PIL import Image
s=25
empty='--furniture' in sys.argv
occ=np.load(W/('unfurnished.npy' if empty else 'vol.npy'))
# Rebuild only the kitchen storey, before the normal body and headroom sweeps.
# Keep the hall threshold, exterior walls and the other two storeys intact.
def kitchen_box(x,y,u,v,h=2.44,solid=1):
 i,j=np.rint((np.array([x,y])+[1,11])*s).astype(int)
 a,b=np.rint((np.array([u,v])+[1,11])*s).astype(int)
 occ[96:96+round(h*s),j:b+1,i:a+1]=solid
kitchen_box(6.76,13.08,10.00,17.15,solid=0)
for bounds in [
 (6.73,15.02,7.71,15.16),(8.67,15.02,10.04,15.16),
 (6.74,13.08,7.16,13.47,.77),(7.08,13.39,7.33,13.62,.48),
 (6.74,13.48,7.31,14.64,.87),(6.74,14.64,7.21,15.01,1.43),
 (8.14,13.04,8.64,13.13,.91),(8.65,13.03,10.03,13.40),
 (9.68,13.4,10.03,14.21),(9.07,13.59,9.68,14.13,1.32),
 (9.20,14.15,10.03,15.02,1.92),(8.76,14.84,9.17,15.02,.86),
 (6.74,15.16,7.29,16.81,.88),(6.74,16.81,7.19,17.19),
 (7.53,16.65,8.46,17.19,.87),(9.48,15.16,10.03,17.19,1.31),
 (9.45,16.75,10.03,17.19),(8.44,15.18,8.87,16.14,.98)]:
 kitchen_box(*bounds)
# Oak sill, two fixed returns of the gates, radiator and stairwell return.
for bounds in [(6.49,7.80,7.83,8.16,.061),(6.49,8.02,6.75,8.105,1.13),
               (7.579,8.02,7.856,8.83,1.20),(6.48,7.21,6.61,7.795,.765),
               (7.94,11.97,8.052,12.26,2.02),(7.56,10.054,7.95,11.1,.16),
               (7.52,9.35,7.62,9.45,1.027)]:
 kitchen_box(*bounds)
# Match the splayed lower flight before the voxel dilation. The walkable
# tops are continuous with the original four treads behind the new edge.
# Clear the old vertical riser through its last voxel at y=10.12.
kitchen_box(7.835,9.054,8.937,10.14,2.42,0)
kitchen_box(7.51,9.365,7.98,10.152,.16)
kitchen_box(7.88,9.305,7.998,9.474,1.129)
for i in range(24):
 x=7.95+.04*i
 y=9.366+.744*(x-7.95)/.94
 kitchen_box(x,y,x+.04,10.124,(1+i//6)*.168)
 kitchen_box(x,y-.035,x+.04,y+.035,1.071+i*.0279)
kitchen_box(7.846,9.02,7.995,9.352,.188)
# WC below the stair. Preserve the sloping soffit and the walls at the jamb.
kitchen_box(8.07,6.99,9.99,8.88,1.71,0)
for bounds in [(8.055,8.005,9.01,8.93,2.29),(9.26,8.27,9.67,8.92,.49),
               (9.56,7.04,10.00,7.62,.89),(9.83,7.82,10.01,8.37,1.05)]:
 kitchen_box(*bounds)
# Salon has a lower floor. The right-hand jamb is flush with the print wall.
def room_box(floor,x,y,u,v,h,solid=1):
 level=1+round((floor+.4)*s)
 i,j=np.rint((np.array([x,y])+[1,11])*s).astype(int)
 a,b=np.rint((np.array([u,v])+[1,11])*s).astype(int)
 occ[level:level+round(h*s),j:b+1,i:a+1]=solid
# Ground floor passage, nested bins, glass crates and the pantry counter.
room_box(0,4.59,.37,5.88,.78,1.85,0)
for bounds in [(3.047,3.61,3.244,5.79,.68),(3.05,3.85,3.244,5.13,1.023),
               (4.223,3.158,4.49,3.422,.62),(4.54,3.156,5.02,3.427,.718),
               (4.191,.345,6.318,.802,1.24),(5.9,.776,6.31,2.201,1.26),
               (4.23,1.06,4.791,1.546,.422),(6.594,3.157,6.816,3.394,1.51),
               (7.075,.386,8.28,.774,1.856)]:
 room_box(0,*bounds)
# Ground-floor depot. Both wing chairs use the builder's rotated footprints.
room_box(0,4.18,5.71,4.98,7.134,1.68,0)
room_box(0,5.31,5.682,5.669,6.044,.584)
room_box(0,5.885,5.713,6.271,6.11,1.507)
for j in range(-5,6):
 r=(.222**2-(j*.04)**2)**.5
 room_box(0,5.364-r,6.329+j*.04,5.364+r,6.329+j*.04,.574)
# Bedroom by the lightwell. Replace the original desk and freestanding shelves.
room_box(0,7.75,3.65,8.52,5.89,1.36,0)
if not empty:room_box(0,7.86,4.76,8.52,5.89,.76)
if not empty:room_box(0,6.52,3.61,8.54,4.61,.56)
if not empty:room_box(0,6.52,3.61,6.59,4.61,.96)
if not empty:room_box(0,6.54,4.70,7.01,5.14,.57)
for bounds in [(8.181,17.595,9.875,18.221,1.548),(9.875,17.571,10.242,18.421,.705),
               (6.57,18.674,7.061,19.267,1.484),(6.61,19.88,7.624,20.222,.504)]:
 if not empty or bounds[0] not in (8.181,9.875):room_box(0,*bounds)
# Party wall along the open side of the tiled lightwell.
room_box(0,10.24,3.57,10.40,6.56,2.56)
room_box(3.112,4.35,7.355,4.919,7.74,.233,0)
room_box(3.112,4.24,7.738,6.28,7.965,2.56)
if not empty:room_box(3.112,4.59,7.13,6.205,7.744,.51)
# Armchair, cabinet in the recess, bronze stand, blue box and the stack of files.
room_box(6.08,6.51,5.02,7.08,6.32,1.17,0)
room_box(6.08,6.52,6.879,6.96,7.32,1.51,0)
room_box(6.08,6.55,6.138,6.923,6.485,1.41)
for j in range(6):
 room_box(6.08,8.59-.09*j,4.665+.078*j,8.656-.09*j,4.78+.078*j,2.03)
if not empty:room_box(6.08,6.495,5.302,7.194,6.094,1.145)
# Streaming room. Clear the former shelving and folded tables on both grids.
room_box(6.08,.39,8.74,3.86,12.59,1.88,0)
for bounds in [
 (3.023,9.04,3.897,9.094,2.02), # open door
 (.97,8.75,2.94,9.24,.89),(.52,8.89,.96,9.17,.46),
 (.45,9.53,.87,9.96,1.51),(.46,12.25,.97,12.67,1.46),
 (.94,10.14,1.70,12.44,.77),(.44,10.93,.96,11.41,.95),
 (2.54,11.16,3.31,12.44,1.19),(2.72,11.01,3.50,12.59,.77),
 (3.28,11.52,3.86,12.20,1.09),(3.70,11.24,3.89,12.52,1.27),
 (3.79,10.26,3.90,11.17,.75),(1.13,12.56,1.85,12.68,.94)]:
 room_box(6.08,*bounds)
# Front passage and bath. Leave the two moving leaves to the door controller.
room_box(6.08,3.17,.4,6.27,3.37,2.08,0)
for bounds in [
 (3.04,3.59,3.52,3.774,.222),(3.07,4.42,3.435,4.64,.197),
 (3.08,4.634,6.282,4.73,2.69),(3.72,3.565,4.953,3.648,2.69),
 (3.17,.402,6.288,.62,.94),(3.16,.69,3.29,2.97,.93),
 (3.25,.686,3.903,1.075,.451),(3.24,1.388,3.872,1.764,.453),
 (3.227,2.051,5.002,3.328,.913),(4.818,2.975,5.016,3.385,2.23),
 (5.76,1.087,6.29,1.763,.852),(4.859,.557,5.46,.744,.856)]:
 room_box(6.08,*bounds)
# Rear bathroom. Keep the door sweep dynamic and the aisle clear of the pedestal.
room_box(6.08,4.15,10.36,6.26,12.77,2.03,0)
for bounds in [
 (4.12,10.48,4.41,10.78,.34),(4.12,11.01,4.58,11.55,.84),
 (4.11,12.43,5.55,12.76,.76),(5.50,12.37,5.58,12.79,2.10),
 (5.76,10.33,6.31,11.34,1.98),(5.57,11.28,6.31,11.35,2.10),
 (5.72,11.49,6.29,11.85,.44),(5.68,12.16,6.29,12.55,.48),
 (6.15,12.17,6.29,12.53,.87),(5.60,12.51,5.82,12.72,.29)]:
 room_box(6.08,*bounds)
room_box(6.08,5.887,6.797,6.274,7.923,.873)
room_box(6.08,6.517,10.736,6.787,11.058,.85)
room_box(6.08,4.278,9.841,4.644,10.091,.181)
room_box(6.08,4.155,8.686,4.78,8.942,.212)
# Remove the former overhang, including its rail, from the source voxel
# volume. The brickwork below terminates at 17.50, on all three floors.
room_box(5.76,6.32,17.56,10.52,20.13,1.64,0)
# Clear the old office front, including the full-height lateral wall.
room_box(6.08,6.43,13.96,10.40,17.50,2.51,0)
room_box(6.04,6.69,13.96,10.13,17.24,.04)
for bounds in [
 (6.43,13.96,6.74,15.14,2.35),(10.03,13.96,10.4,15.14,2.35),
 (6.69,14.83,7.53,15.14,2.35),(9.23,14.83,10.13,15.14,2.35),
 (8.87,12.94,9.97,13.60,.74),
 (9.37,14.37,9.85,14.79,.97),(7.02,14.19,7.36,14.54,1.14),
 (6.43,15.14,6.69,17.50,1.11),(10.13,15.14,10.40,17.50,1.11),
 (6.43,17.22,10.40,17.50,1.11),
 (7.52,16.76,7.88,17.11,1.04)]:
 if not empty or bounds[0] not in (8.87,7.52):room_box(6.08,*bounds)
# Remove the former landing over the winders. Rebuild the two short
# runs of upper guardrail so the landing cannot lead into the opening.
room_box(5.84,8.12,10.16,9.04,11.08,1.28,0)
room_box(6.08,8.02,10.04,9.04,10.10,.98)
room_box(6.08,8.02,10.08,8.08,11.12,.98)
Z,Y,X=occ.shape
# Opaque barriers at handle-to-eye height used by the door interaction rays.
layers=np.array([occ[k+26:k+36].all(axis=0) for k in (10,95,162)])
if not empty:np.packbits(layers,bitorder='little').tofile(P/'public/sight.bin')
# Sweep the body vertically, then horizontally by its radius; the feet can rise on stairs.
def dilation(rad):
 kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(rad*2+1,rad*2+1))
 return np.stack([cv2.dilate(o,kernel) for o in occ])
fat=dilation(5)
free=fat.copy()
for k in range(1,42):
 free[:-k]&=1-fat[k:]
free[175:]=0;free[:8]=0
free[:,:,:27]=0;free[:,:,284:]=0;free[:,:25]=0
# compact per-cell stack
z,y,x=np.nonzero(free)
stack=np.zeros((Y,X,5),np.uint8)
for iz in range(Z):
 ys,xs=np.where(free[iz])
 if len(ys):stack[ys,xs,np.sum(stack[ys,xs]>0,axis=1)]=iz
print('spans',len(x))
table=collections.defaultdict(list)
for iz,iy,ix in zip(z.tolist(),y.tolist(),x.tolist()):table[(ix,iy)].append(iz)
def coords(pt):return tuple(round((a+b)*s) for a,b in zip(pt,(1,11,.4)))
def near(pt,r=13):
 x,y,z=coords(pt)
 return min(((i,j,k) for i in range(x-r,x+r+1) for j in range(y-r,y+r+1) for k in table.get((i,j),[]) if abs(k-z)<10),key=lambda a:(x-a[0])**2+(y-a[1])**2+2*(z-a[2])**2,default=None)
start=near([7.4,9,3.39])
seen={start:None};queue=collections.deque(seen)
while queue:
 x,y,z=queue.popleft()
 for i,j in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
  for k in table.get((i,j),[]):
   if abs(z-k)<=7 and (i,j,k) not in seen:
    seen[i,j,k]=(x,y,z);queue.append((i,j,k))
print('connected',len(seen))
views=json.loads((P/'public/views.json').read_text())
for i,(name,t,(x,y,z),to,f) in enumerate(views):
 p=near([x,y,z-1.56])
 print(i+1,name,p,'ok' if p in seen else '--')
out=np.zeros((Y,X*3,3),'uint8')
for (x,y),zs in table.items():
 for z in zs:
  i=0 if z<75 else 1 if z<140 else 2
  out[Y-1-y,i*X+x]=(38,150+z%50,157) if (x,y,z) in seen else (255,128,55)
if not empty:Image.fromarray(out).save(W/'walk.png')
if not empty:stack.tofile(P/'public/walk.bin')
# One byte of headroom per span.
space=np.zeros_like(stack)
for level in range(5):
 ys,xs=np.nonzero(stack[:,:,level])
 floor=stack[ys,xs,level]
 clear=np.ones(len(xs),bool)
 for dz in range(36,57):
  clear &= fat[floor+dz,ys,xs]==0
  if dz>=42:space[ys,xs,level]+=clear
if not empty:space.tofile(P/'public/clearance.bin')


if empty:
 # Save sparse replacements, leaving solo routes byte-identical.
 old=np.fromfile(P/'public/walk.bin',dtype=np.uint8).reshape(-1,5)
 new=stack.reshape(-1,5)
 rows=np.where((new!=old).any(axis=1))[0]
 print('Changed cells',len(rows))
 with (P/'src/furniture-floor.bin').open('wb') as f:
  for row in rows:
   f.write(int(row).to_bytes(4,'little'))
   f.write(new[row].tobytes())
   f.write(space.reshape(-1,5)[row].tobytes())
