import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {chromium} from 'playwright'
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import {trimPlants,maps} from '../src/house-data.js'

const dir='src/compact'
mkdirSync(dir,{recursive:true})
if(!process.argv.includes('--motion-only')){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  for(const map of maps)for(const suffix of ['','-nr']){
    const name=map+suffix
    const src=readFileSync('public/'+name+'.jpg')
    const data=await page.evaluate(async url=>{
      const image=new Image()
      image.src=url
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=1024
      canvas.getContext('2d',{alpha:false}).drawImage(image,0,0,1024,1024)
      return canvas.toDataURL('image/webp',.92).split(',')[1]
    },'data:image/jpeg;base64,'+src.toString('base64'))
    writeFileSync(dir+'/'+name+'.webp',Buffer.from(data,'base64'))
  }
 }finally{await browser.close()}
}

// Only store alternate triangle indices. Reuse the full-resolution vertices,
// normals, UV seams and baked lighting, including the same plant cutouts.
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready])
const {chunks,materials}=JSON.parse(readFileSync('public/house.json'))
const parquet=new Set(materials.flatMap((m,i)=>m.name.startsWith('Roble en espiga')?[i]:[]))
const bytes=gunzipSync(readFileSync('public/house.bin'))
const table=new Uint32Array(1+chunks.length*2)
table[0]=bytes.length
const blocks=[Buffer.from(table.buffer)]
let offset=0,full=0,reduced=0
for(const [id,c] of chunks.entries()){
  const start=offset
  offset+=c.v+c.i
  if(c.leaf||c.glass||c.count<3000)continue
  const v=new Uint16Array(c.n*10),index=new Uint32Array(c.count)
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,bytes.subarray(start,start+c.v))
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),c.count,4,bytes.subarray(start+c.v,offset))
  const count=trimPlants(c,v,index)
  if(count<3000)continue
  const xyz=new Float32Array(c.n*3)
  for(let j=0;j<c.n;j++)for(let k=0;k<3;k++)xyz[j*3+k]=v[j*10+k]*c.size[k]/65535
  // Keep the larger error allowance for plants away from the architecture.
  const plants=[],solid=[],floor=[]
  for(let j=0;j<count;j+=3){
    const m=v[index[j]*10+3]
    // Even a millimetre of error can stretch a bevel across the face of a
    // floorboard. Keep its triangles and normals identical when walking.
    if(parquet.has(m)){
      floor.push(index[j],index[j+1],index[j+2])
      continue
    }
    const group=m===26||(m>=59&&m<=71)||(m>=29&&m<=36)?plants:solid
    group.push(index[j],index[j+1],index[j+2])
  }
  // Protect bevel normals and the light atlas on the remaining architecture.
  function simplifySolid(){
    if(solid.length<300)return solid
    const attrs=new Float32Array(c.n*7)
    for(let j=0;j<c.n;j++){
      const d=j*10,k=j*7
      attrs[k]=(v[d+6]&255)/255
      attrs[k+1]=(v[d+6]>>8)/255
      attrs[k+2]=(v[d+7]&255)/255
      attrs[k+3]=v[d+4]/65535
      attrs[k+4]=v[d+5]/65535
      attrs[k+5]=v[d+8]/65535
      attrs[k+6]=v[d+9]/65535
    }
    return MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(solid),xyz,3,
      attrs,7,[.05,.05,.05,1,1,.5,.5],null,Math.floor(solid.length/24)*3,.009,['ErrorAbsolute','Prune'])[0]
  }
  const base=simplifySolid()
  const green=plants.length<300?plants:MeshoptSimplifier.simplify(Uint32Array.from(plants),xyz,3,
    Math.floor(plants.length/30)*3,.028,['ErrorAbsolute','Prune'])[0]
  const lod=new Uint32Array(base.length+green.length+floor.length)
  lod.set(base)
  lod.set(green,base.length)
  lod.set(floor,base.length+green.length)
  if(!lod.length||lod.length>count*.84)continue
  const block=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(lod.buffer,lod.byteOffset,lod.byteLength),lod.length,4)
  table[id*2+1]=lod.length
  table[id*2+2]=block.length
  blocks.push(block)
  full+=count/3
  reduced+=lod.length/3
}
const archive=gzipSync(Buffer.concat(blocks),{level:9})
writeFileSync(dir+'/motion.bin',archive)
console.log({full,reduced,bytes:archive.length})
