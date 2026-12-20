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
const seq=(first,n)=>Array.from({length:n},(_,i)=>first+i)
function add(type,ids,seat,angle,stack=0,tier=0,shift=0){
 const center=objects[seat][3].map((x,i)=>(x+objects[seat][4][i])/2)
 const item={type,x:center[0],y:center[1]-shift,z:Infinity,angle,stack,tier}
 list.push(item)
 item.count=0
 for(const i of ids){
   sources.push(i)
   const v=new Float32Array(objects[i][2]*27)
   readSync(raw,v,0,v.byteLength,offsets[i])
   for(let j=0;j<v.length;j+=27){
     const x=(v[j]+v[j+9]+v[j+18])/3,y=(v[j+1]+v[j+10]+v[j+19])/3-shift,z=(v[j+2]+v[j+11]+v[j+20])/3
     item.z=Math.min(item.z,v[j+2],v[j+11],v[j+20])
     const rec={x,y,z,id:list.length-1}
     for(const dx of [-.0006,.0006])for(const dy of [-.0006,.0006])for(const dz of [-.0006,.0006]){
       const k=key(x+dx,y+dy,z+dz,v[j+8])
       if(!cells.has(k))cells.set(k,new Set())
       cells.get(k).add(rec)
     }
     item.count++
   }
 }
 for(const k of ['x','y','z'])item[k]=+item[k].toFixed(5)
}
for(const i of [11927,11933,11939])add('dining',seq(i,6),i,0)
add('office',[...seq(9094,13),9765,9766],9105,Math.PI)
add('office',[...seq(9119,13),9774,9775],9130,0,0,0,1.1)
for(const [s,[first,angle]] of [[9828,0],[9844,0],[9860,0],[12333,.2],[12365,-1.61],[12397,1.6],
 [12580,.08],[12612,-1.39],[13165,-1.39]].entries()){
 for(let tier=0;tier<(s<3?2:4);tier++){
   const i=first+8*tier
   add(s<3?'ash':'plastic',seq(i,8),i,angle,s+1,tier)
 }
}
closeSync(raw)
await MeshoptDecoder.ready
let offset=0
for(const [id,c] of meta.chunks.entries()){
 const start=offset
 offset+=c.v+c.i
 if(c.glass||c.leaf||c.lo[1]>14.1||c.lo[1]+c.size[1]<1.3)continue
 const v=new Uint16Array(c.n*10),ix=c.n<=65535?new Uint16Array(c.count):new Uint32Array(c.count)
 MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,data.subarray(start,start+c.v))
 MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ix.buffer),ix.length,ix.BYTES_PER_ELEMENT,data.subarray(start+c.v,offset))
 const runs=[]
 for(let j=0;j<ix.length;j+=3){
   const a=ix[j]*10,b=ix[j+1]*10,d=ix[j+2]*10,m=v[a+3]
   if(![0,6,9,16,39,43,44,45,104].includes(m))continue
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
console.log(list.map(c=>c.count),Object.keys(chunks).length)
for(const item of list){assert.equal(item.count,0);delete item.count}
writeFileSync('src/chair-data.json',JSON.stringify({bytes:meta.bytes,list,chunks,sources})+'\n')
