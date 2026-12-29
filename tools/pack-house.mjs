import {readFile,writeFile,unlink,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {MeshoptDecoder as decoder,MeshoptEncoder as encoder} from 'meshoptimizer'
import {surfaceFiles,trimPlants} from '../src/house-data.js'

// The source export stays intact for Blender, the chair extractor and dev.
// Preserve chunk numbers, face order and all 20 bytes of each surviving vertex.
export async function packHouse(dir){
  if(resolve(dir)===resolve('public'))throw Error('No se puede compilar sobre public/')
  const [json,archive,chairs,furniture]=await Promise.all([
    readFile('public/house.json'),readFile('public/house.bin'),readFile('src/chair-data.json'),readFile('src/furniture-data.json'),
    decoder.ready,encoder.ready
  ])
  const meta=JSON.parse(json),reserved={...JSON.parse(chairs).chunks,...JSON.parse(furniture).chunks}
  const raw=gunzipSync(archive),parts=[]
  let offset=0
  for(const [id,c] of meta.chunks.entries()){
    const data=raw.subarray(offset,offset+c.v+c.i)
    offset+=data.length
    // Furniture runs address the original triangles. Shrub tips seed new leaves
    // in order across chunks; keep those source meshes for the runtime pass.
    if(reserved[id]||c.leaf||c.glass||c.lo[1]>=-6.1&&c.lo[1]+c.size[1]<=13.18){
      parts.push(data);continue
    }
    const vertices=new Uint16Array(c.n*10),index=new Uint32Array(c.count)
    decoder.decodeVertexBuffer(new Uint8Array(vertices.buffer),c.n,20,data.subarray(0,c.v))
    decoder.decodeIndexBuffer(new Uint8Array(index.buffer),c.count,4,data.subarray(c.v))
    let tips=false
    const count=trimPlants(c,vertices,index,()=>{tips=true})
    if(tips||count===c.count){parts.push(data);continue}
    if(!count){
      Object.assign(c,{n:0,count:0,v:0,i:0})
      continue
    }
    // Motion indices use the original vertex numbers. The gzip-friendly
    // bitset allows a linear remap on phones without duplicating the LOD.
    const live=new Uint8Array(Math.ceil(c.n/8)),map=new Uint32Array(c.n)
    for(let i=0;i<count;i++)live[index[i]>>3]|=1<<(index[i]&7)
    let n=0
    for(let i=0;i<c.n;i++)if(live[i>>3]&(1<<(i&7))){
      map[i]=n
      vertices.copyWithin(n*10,i*10,i*10+10)
      n++
    }
    for(let i=0;i<count;i++)index[i]=map[index[i]]
    const v=encoder.encodeVertexBuffer(new Uint8Array(vertices.buffer,0,n*20),n,20)
    // Triangle codecs may rotate corners, changing flat varyings.
    const ix=encoder.encodeIndexSequence(new Uint8Array(index.buffer,0,count*4),count,4)
    parts.push(v,ix,live)
    Object.assign(c,{sourceN:c.n,n,count,v:v.length,i:ix.length,mask:live.length})
  }
  if(offset!==raw.length||offset!==meta.bytes)throw Error('Tamaño de geometría incorrecto')
  const packed=Buffer.concat(parts)
  meta.sourceBytes=meta.bytes
  meta.bytes=packed.length
  // One large response can exceed the browser's per-entry cache limit.
  // Independent gzip streams also allow concurrent transfers on slow links.
  await mkdir(join(dir,'assets'),{recursive:true})
  meta.streams=[]
  // The 6K lightmap can exceed the browser's HTTP cache entry limit.
  // Version each map independently so a change only invalidates that file.
  meta.mapVersions={}
  for(const name of surfaceFiles){
    const bytes=await readFile(join(dir,name))
    meta.mapVersions[name]=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  }
  const size=12*1024*1024
  for(let offset=0;offset<packed.length;offset+=size){
    const body=gzipSync(packed.subarray(offset,offset+size),{level:4})
    const hash=createHash('sha256').update(body).digest('hex').slice(0,16)
    const file=`assets/house-${hash}.bin`
    await writeFile(join(dir,file),body)
    meta.streams.push(file)
  }
  await writeFile(join(dir,'house.json'),JSON.stringify(meta))
  await unlink(join(dir,'house.bin'))
}
