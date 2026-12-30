"""Inspect the local GCBA Polygon SHP and join it to the 2608 street segment.
Run python tools/villanueva-survey.py <tejido directory> <output.json>.
No reprojection package required. Input coordinates are lon/lat WGS84.
"""
from collections import Counter
import csv, json, math, mmap, struct, sys
from pathlib import Path

root, target = map(Path,sys.argv[1:])
zabala = (-58.44364763903399,-34.56423440094527)
garcia = (-58.44235464955645,-34.56584041733289)
# Local tangent plane at mid-block, ellipsoid WGS84.
phi = math.radians((zabala[1]+garcia[1])/2)
e2 = 0.00669437999014
d = 1-e2*math.sin(phi)**2
mx = math.radians(6378137*math.cos(phi)/math.sqrt(d))
my = math.radians(6378137*(1-e2)/d**1.5)
a,b = (garcia[0]-zabala[0])*mx,(garcia[1]-zabala[1])*my
length = math.hypot(a,b)
def project(x,y):
    u,v = (x-zabala[0])*mx,(y-zabala[1])*my
    return ((a*u+b*v)/length-66, (a*v-b*u)/length-14.37)

def data(suffix):
    with (root/('tejido.'+suffix)).open('rb') as f:
        return mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ)

crs = (root/'tejido.prj').read_text()
assert 'GCS_WGS_1984' in crs and 'Degree' in crs and 'PROJCS' not in crs
db, shp, shx = map(data,['dbf','shp','shx'])
n, header, stride = struct.unpack_from('<IHH',db,4)
assert len(shx)==100+n*8 and len(db)-header-stride*n in (0,1)
for file in (shp,shx):
    assert struct.unpack_from('>i',file)[0]==9994 and struct.unpack_from('>i',file,24)[0]*2==len(file)
    assert struct.unpack_from('<ii',file,28)==(1000,5)
fields = []
for pos in range(32,header-1,32):
    fields.append((db[pos:pos+11].rstrip(b'\0').decode(),db[pos+16]))
assert [f for f,_ in fields]==['id','smp','consolidad','altura','altos','origen','tipo','fuente']
assert sum(w for _,w in fields)+1==stride
records, rejected = [],Counter()
fronts = {'23-'+key for key in (
    '032-001 032-010A 032-024 032-025A 032-025B 032-026 '
    '033-004E 033-006A 033-007 033-008A 033-009 033-010 033-011 033-012D'
).split()}
for i in range(n):
    off,size = struct.unpack_from('>ii',shx,100+8*i)
    off *= 2
    assert struct.unpack_from('>ii',shp,off)==(i+1,size) and off+8+size*2<=len(shp)
    if not struct.unpack_from('<i',shp,off+8)[0]:continue
    x,y,X,Y = struct.unpack_from('<4d',shp,off+12)
    if X < -58.445 or x > -58.441 or Y < -34.5668 or y > -34.5635: continue
    pos = header+i*stride
    if db[pos]!=32:rejected['deleted']+=1;continue
    pos+=1
    row={}
    for k,w in fields:
        row[k]=db[pos:pos+w].decode('utf8').strip()
        pos+=w
    # Broad envelope includes the far faces of both intersections.
    if struct.unpack_from('<i',shp,off+8)[0]!=5:raise ValueError(i)
    m,count = struct.unpack_from('<ii',shp,off+44)
    start = list(struct.unpack_from('<%di'%m,shp,off+52))+[count]
    assert 44+4*m+16*count==size*2 and start[0]==0
    pts=[project(*struct.unpack_from('<dd',shp,off+52+4*m+16*j)) for j in range(count)]
    xs,ys=zip(*pts)
    if row['smp'] not in fronts and (max(xs)<-95 or min(xs)>184 or max(ys)<-65 or min(ys)>32):continue
    rings=[pts[j:k] for j,k in zip(start,start[1:])]
    if any(len(r)<4 or r[0]!=r[-1] for r in rings):rejected['open']+=1;continue
    area=abs(sum(p[0]*q[1]-q[0]*p[1] for r in rings for p,q in zip(r,r[1:])))/2
    try:h=float(row['altura'])
    except ValueError:h=0
    if not 0<h<200 or not math.isfinite(area) or area<.01:rejected['height/area']+=1;continue
    row.update(altura=round(h,2),area=round(area,2),bounds=[round(t,2) for t in [min(xs),max(xs),min(ys),max(ys)]],
               rings=[[[round(x,3),round(y,3)] for x,y in r] for r in rings])
    records.append(row)
print(n,fields,crs,round(length,3),mx,my,len(records),rejected)
for k in ('origen','tipo','fuente','altos','consolidad'):
    print(k,Counter(r[k] for r in records).most_common(10))
assert len(set(row['id'] for row in records)) == len(records)
target.write_text(json.dumps(records,ensure_ascii=False),encoding='utf8')
# Check the selection independently against every DBF row for each frontage.
selected = [row for row in records if row['smp'] in fronts]
expected = Counter()
for i in range(n):
    pos = header+i*stride
    smp = db[pos+11:pos+61].strip().decode()
    if db[pos]==32 and smp in fronts: expected[smp]+=1
print('By cadastral key',expected)
assert set(expected)==fronts and expected==Counter(r['smp'] for r in selected)
print('Complete frontage polygons:',len(selected))
with target.with_suffix('.csv').open('w',encoding='utf8',newline='') as stream:
    writer=csv.writer(stream,lineterminator='\n')
    writer.writerow('id smp altura altos consolidad origen tipo fuente area_m2 xmin xmax ymin ymax'.split())
    for r in sorted(selected,key=lambda r:(r['smp'],r['id'])):
        writer.writerow([r[k] for k in 'id smp altura altos consolidad origen tipo fuente area'.split()]+r['bounds'])
