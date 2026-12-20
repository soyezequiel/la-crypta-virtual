import {MeshoptEncoder as enc} from 'meshoptimizer'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
await enc.ready
const chunks=JSON.parse(fs.readFileSync('work/packed.json'))
const src=fs.readFileSync('work/packed.bin')
let pos=0
const output=[]
for(const c of chunks){
 const v=new Uint32Array(src.buffer,src.byteOffset+pos,c.n*5)
 pos+=c.n*20
 const i=new Uint32Array(src.buffer,src.byteOffset+pos,c.count)
 pos+=c.count*4
 const [map]=enc.reorderMesh(i,true,false)
 const dst=new Uint32Array(v.length)
 for(let j=0;j<c.n;j++)for(let k=0;k<5;k++)dst[map[j]*5+k]=v[j*5+k]
 const a=enc.encodeVertexBuffer(new Uint8Array(dst.buffer),c.n,20)
 const b=enc.encodeIndexBuffer(new Uint8Array(i.buffer,i.byteOffset,i.byteLength),c.count,4)
 c.v=a.length;c.i=b.length
 output.push(a,b)
}
const buf=Buffer.concat(output)
fs.writeFileSync('public/house.bin',gzipSync(buf,{level:4}))
const [width,rows]=JSON.parse(fs.readFileSync('work/size.json'))
const openings=JSON.parse(fs.readFileSync("work/openings.json")).filter(([, , ,parts])=>!parts.some(([id])=>id==='streetP'))
openings.push(['puerta de la escalera de servicio',3.39,true,[['serviceTop',7.98,11.295,.666,.029,-87.5]]])
const ids=openings.flatMap(o=>o[3].map(p=>p[0]))
if(ids.length!==new Set(ids).size)throw Error('Duplicate door leaf in house export')
for(const [,,,parts] of openings)for(const p of parts)if(p[0]==='wc'){
 // Resting open against the left jamb, dark side facing the hall.
 p.splice(1,5,7.95,7.874,.77,-.164,78)
}else if(p[0]==='study'){
 p.splice(1,5,7.783,3.495,-.154,-.897,80.26)
}else if(p[0]==='terraceL'||p[0]==='terraceR'){
 p[2]-=1.16
}else if(p[0]==='kitchen'){
 // Glazed leaf parked along the stair wall. The right jamb is the hinge.
 p.splice(1,5,7.854,12.84,0,-.956,90)
}
fs.writeFileSync('public/house.json',JSON.stringify({openings,chunks,width,rows,bytes:buf.length,materials:JSON.parse(fs.readFileSync('work/materials.json'))}))
console.log('Mesh',buf.length,fs.statSync('public/house.bin').size)
