// After exporting the house and generating the base walk grid, run
// node tools/furniture-data.mjs, python tools/nav.py --furniture and
// python tools/walk.py --furniture before packing the house.
// Match the original Blender objects against meshopt's reordered triangles.
// Store runs of indices only. The app reuses the actual house vertices.
import {readFileSync,writeFileSync,openSync,readSync,closeSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MeshoptDecoder} from 'meshoptimizer'
import assert from 'node:assert/strict'

const objects=JSON.parse(readFileSync('work/tour.json'))
const meta=JSON.parse(readFileSync('public/house.json'))
const data=gunzipSync(readFileSync('public/house.bin'))
const raw=openSync('work/tour.raw','r'),offsets=[0]
for(const o of objects)offsets.push(offsets.at(-1)+o[2]*108)
const list=[],cells=new Map(),chunks={},sources=[]
const key=(x,y,z,m)=>((m*4000+Math.round(x*200))*9000+Math.round(y*200))*2500+Math.round(z*200)
// Inclusive object ranges in the evaluated house. Keep tabletop accessories together.
function add(id,name,...ranges){
 const item={id,name,count:0}
 list.push(item)
 for(const [start,end=start,shift=0] of ranges)for(let i=start;i<=end;i++){
   sources.push(i)
   const v=new Float32Array(objects[i][2]*27)
   readSync(raw,v,0,v.byteLength,offsets[i])
   for(let j=0;j<v.length;j+=27){
     const x=(v[j]+v[j+9]+v[j+18])/3,y=(v[j+1]+v[j+10]+v[j+19])/3-shift,z=(v[j+2]+v[j+11]+v[j+20])/3

     const rec={x,y,z,id:list.length-1}
     for(const dx of [-.0006,.0006])for(const dy of [-.0006,.0006])for(const dz of [-.0006,.0006]){
       const k=key(x+dx,y+dy,z+dz,v[j+8])
       if(!cells.has(k))cells.set(k,new Set())
       cells.get(k).add(rec)
     }
     item.count++
   }
 }

}
add('pool','Mesa de pool',[7231,7278])
add('dining','Mesa de comedor',[7626,7771])
add('bench','Banco del comedor',[7617,7625])
add('glass','Mesa de vidrio y laptop',[7555,7571])
add('arm1','Sillón del estudio 1',[7403,7478])
add('arm2','Sillón del estudio 2',[7479,7554])
add('pouf','Puf del estudio',[7579])
for(let i=0;i<3;i++)add('pouf'+i,'Puf '+(i+1),[10394+i])
add('desk1','Escritorio del estudio',[8720,8731],[8808,8875])
add('desk2','Escritorio de biblioteca',[8877,8888],[8964,9031])
add('arm3','Sillón del estudio superior',[8732,8807])
add('arm4','Sillón de biblioteca',[8889,8963])
add('office1','Mesa de trabajo 1',[9082,9093],[9760,9764],[9767,9768])
add('office2','Mesa de trabajo 2',[9107,9118,1.1],[9769,9773,1.1],[9776,9777,1.1])
add('cedar','Mesa del palier',[9818,9825])
add('work1','Mesa de planta baja',[9892,9903])
add('work2','Escritorio del dormitorio',[9904,9915])
add('work3','Mesa de la sala',[9916,9927])
add('fold1','Mesas plegadas del depósito',[11040,11048])
add('fold2','Mesas plegadas del archivo',[12720,12734])
add('patio1','Butaca del patio 1',[4476,4478])
add('patio2','Butaca del patio 2',[4479,4481])
add('pos','Mesa del postnet',[11909,11910])
add('obelisk','Mesa del Obelisco',[13219,13223])
add('shelf','Estantería del café',[11911,11926])
add('stage','Escenario',[13375,13377])
add('round1','Mesa del escenario',[13458,13460])
add('round2','Mesa redonda del jardín',[13461,13463])
add('pine','Mesa de caballetes',[4464,4475])
closeSync(raw)
await MeshoptDecoder.ready
let offset=0
for(const [id,c] of meta.chunks.entries()){
 const start=offset
 offset+=c.v+c.i
 if(c.leaf||!c.count)continue
 const v=new Uint16Array(c.n*10),ix=c.n<=65535?new Uint16Array(c.count):new Uint32Array(c.count)
 MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,data.subarray(start,start+c.v))
 MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ix.buffer),ix.length,ix.BYTES_PER_ELEMENT,data.subarray(start+c.v,offset))
 const runs=[]
 for(let j=0;j<ix.length;j+=3){
   const a=ix[j]*10,b=ix[j+1]*10,d=ix[j+2]*10,m=v[a+3]

   const coord=k=>c.lo[k]+(v[a+k]+v[b+k]+v[d+k])*c.size[k]/196605
   const x=coord(0),y=coord(1),z=coord(2)
   const bucket=cells.get(key(x,y,z,m))
   if(!bucket)continue
   let best,dist=.00058**2
   for(const r of bucket){
     const value=(r.x-x)**2+(r.y-y)**2+(r.z-z)**2
     if(value<dist){best=r;dist=value}
   }
   if(!best)continue
   const i=best.id,last=runs.at(-1)
   if(last&&last[0]===i&&last[1]+last[2]===j)last[2]+=3
   else runs.push([i,j,3])
   list[i].count--
 }
 if(runs.length)chunks[id]=runs
}
console.log(list.map(c=>[c.id,c.count]),Object.keys(chunks).length)
for(const item of list){assert.equal(item.count,0);delete item.count}
writeFileSync('src/furniture-data.json',JSON.stringify({bytes:meta.bytes,list,chunks,sources})+'\n')
