import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MeshoptDecoder as decoder} from 'meshoptimizer'
import {trimPlants} from '../src/house-data.js'
import {panels} from '../src/visibility.js'

const dir=process.argv[2]||'dist'
const meta=JSON.parse(readFileSync(dir+'/house.json'))
const original=JSON.parse(readFileSync('public/house.json'))
// A stale version leaves browsers sampling an old bake at the new UVs.
for(const name of ['radiance.png','probes.jpg']){
  const bytes=readFileSync(dir+'/'+name)
  assert(bytes.equals(readFileSync('public/'+name)),name)
  assert.equal(meta.mapVersions[name],createHash('sha256').update(bytes).digest('hex').slice(0,16),name)
  if(name==='radiance.png'){
    assert.equal(bytes.toString('ascii',12,16),'IHDR')
    assert.equal(bytes.readUInt32BE(16),meta.width)
    assert.equal(bytes.readUInt32BE(20),meta.width)
    assert.equal(bytes[24],8)
    assert.equal(bytes[25],2) // RGB, no alpha premultiplication
  }
}
const raw=gunzipSync(readFileSync('public/house.bin'))
const packed=Buffer.concat(meta.streams.map(file=>gunzipSync(readFileSync(dir+'/'+file))))
const motion=gunzipSync(readFileSync('src/compact/motion.bin'))
const table=new Uint32Array(motion.buffer,motion.byteOffset,1+2*meta.chunks.length)
assert.equal(meta.sourceBytes,original.bytes)
assert.equal(table[0],original.bytes)
assert.equal(meta.chunks.length,original.chunks.length)
assert.equal(packed.length,meta.bytes)
await decoder.ready

function decode(c,bytes){
  const vertices=new Uint16Array(c.n*10),indices=new Uint32Array(c.count)
  decoder.decodeVertexBuffer(new Uint8Array(vertices.buffer),c.n,20,bytes.subarray(0,c.v))
  const read=c.mask?decoder.decodeIndexSequence:decoder.decodeIndexBuffer
  read(new Uint8Array(indices.buffer),c.count,4,bytes.subarray(c.v,c.v+c.i))
  return {vertices,indices}
}
function walls(c,{vertices,indices}){
  const boxes=[]
  panels(c,vertices,indices,null,boxes)
  // The unused tail after in-place trimming can repeat an existing panel.
  return new Set(boxes.map(box=>JSON.stringify(box)))
}
let src=0,dst=0,lod=table.byteLength,removed=0
for(const [id,c] of meta.chunks.entries()){
  const old=original.chunks[id],size=c.v+c.i+(c.mask||0)
  const source=raw.subarray(src,src+old.v+old.i),output=packed.subarray(dst,dst+size)
  const length=table[id*2+1],bytes=table[id*2+2]
  src+=source.length;dst+=size;lod+=bytes
  if(!c.mask&&c.count){
    assert(output.equals(source))
    continue
  }
  const {vertices,indices}=decode(old,source)
  const count=trimPlants(old,vertices,indices,()=>assert.fail('Missing shrub tips'))
  assert.equal(c.count,count)
  removed+=(old.count-count)/3
  if(!count){assert.equal(length,0);continue}
  const result=decode(c,output),mask=output.subarray(c.v+c.i)
  if(!old.event)assert.deepEqual(walls(c,result),walls(old,{vertices,indices}),`Occluders in chunk ${id}`)
  const map=new Int32Array(old.n).fill(-1)
  let n=0
  for(let i=0;i<old.n;i++)if(mask[i>>3]&(1<<(i&7))){
    map[i]=n
    for(let j=0;j<10;j++)assert.equal(result.vertices[n*10+j],vertices[i*10+j])
    n++
  }
  assert.equal(n,c.n)
  for(let i=0;i<count;i++)assert.equal(result.indices[i],map[indices[i]])
  if(length){
    const fast=new Uint32Array(length)
    decoder.decodeIndexBuffer(new Uint8Array(fast.buffer),length,4,motion.subarray(lod-bytes,lod))
    for(const i of fast)assert(map[i]>=0)
  }
}
assert.equal(src,raw.length)
assert.equal(dst,packed.length)
assert.equal(lod,motion.length)
console.log({chunks:meta.chunks.length,removed,original:src,packed:dst})
