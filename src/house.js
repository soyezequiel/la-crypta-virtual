import {createDaylight,sunDirection} from './daylight.js'
import {clearArchive,clearDepot} from './clear-archive'
import {cupboardDepth,refitEntrance} from './vestibule.js'
import {clearBathrooms} from './rear-bathroom'
import {clearPantry} from './lower-passage'
import {openLanding} from './stair-opening.js'
import {surfaceProfile,usesGardenMaps} from './surface-profile.js'
import {mosaic} from './exteriors'
import {clearCloth} from './billiards'
import {fitBedroomFurniture} from './bedroom'
import {detachFurniture} from './furniture-models'
import {chairModels} from './chair-models'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { MeshoptDecoder as decoder } from 'meshoptimizer'
import houseSurface from './surface.glsl?raw'
import chairShadow from './chair-shadow.glsl?raw'
import houseVertex from './vertex.glsl?raw'
import {panels,runs} from './visibility'
import lawnURL from './lawn.webp'
import climbersURL from './climbers.webp'
import {maps,surfaceFiles,trimPlants} from './house-data'
import poufs from './patio-poufs.json'
import {appendDetail} from './motion-detail.js'
import {bakeHouseLight} from './xr/static-light.js'
import {MapLoader} from './texture-upload.js'
import motionURL from './compact/motion.bin?url'

// Use one program for opaque surfaces. Each flag is constant for a whole
// draw, so adjacent fragments follow the same material path.
const modes=`
#ifdef FOLIAGE
const bool insideOnly=false,outsideOnly=true,movingSurface=false,gardenSurface=true,stageSurface=false,onlyLeaves=true;
#elif defined(STATIC_INTERIOR)
const bool insideOnly=STATIC_INTERIOR==1,outsideOnly=!insideOnly,gardenSurface=!insideOnly;
const bool movingSurface=false,stageSurface=false,onlyLeaves=false;
#else
uniform bool insideOnly,outsideOnly,movingSurface,gardenSurface,stageSurface;
const bool onlyLeaves=false;
#endif
`
const vertex=modes+houseVertex
const surface=modes+chairShadow+houseSurface
export const houseProgram={vertexShader:vertex,fragmentShader:surface,side:T.DoubleSide}
// The three seats share two fabric materials and straddle the house batches.
// Move the actual vertices so picking and collision see the same clear aisle.
function arrangePatioPoufs(c,hi,vertices){
  if(hi[0]<8.09||c.lo[0]>10||hi[1]<6.83||c.lo[1]>9.46||c.lo[2]>.77)return
  const [left,orange,back]=poufs.seats
  for(let i=0;i<vertices.length;i+=10){
    const fabric=vertices[i+3]
    if(fabric!==97&&fabric!==98)continue
    const x=c.lo[0]+c.size[0]*vertices[i]/65535
    const {from,to}=fabric===97?orange:x<9?left:back
    for(let j=0;j<3;j++){
      const origin=c.lo[j],unit=c.size[j]/65535
      const value=origin+vertices[i+j]*unit
      const moved=(value-(from[j]??0))*poufs.scale+(to[j]??0)
      vertices[i+j]=Math.round((moved-origin)/unit)
    }
  }
}

const compactMaps=import.meta.glob('./compact/*.webp',{eager:true,import:'default'})
async function motionIndices(){
  const response=await fetch(motionURL)
  if(!response.ok)throw Error('motion.bin '+response.status)
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}
export const asset = name => import.meta.env.BASE_URL + name
export async function get(name) {
  const result = await fetch(asset(name))
  if (!result.ok) throw Error(name+' '+result.status)
  return result
}
function lookup(materials){
  const values = new Float32Array(256*16)
  for (const [i,m] of materials.entries()){
    const oak=m.name.startsWith('Roble en espiga')
    const light=m.name.startsWith('Neón Bitcoin')?[22,3.4,.04]:m.ec.map(x=>x*m.emit)
    const type=maps.indexOf(m.tex)+1
    const rough=oak?.235:m.r
    values.set([...(m.tint||m.base),type],i*4)
    values.set([rough,m.met,oak?2:m.name.includes('horizontal')?1:0,m.name.startsWith('Hojas')?1:0],(256+i)*4)
    values.set([...light,0],(512+i)*4)
    values.set([...(m.scale||[1,1,1]),0],(768+i)*4)
  }
  const t=new T.DataTexture(values,256,4,T.RGBAFormat,T.FloatType)
  t.needsUpdate=true
  return t
}
export async function loadHouse(scene,report,quality){
  const loader=new MapLoader()
  const metadata=get('house.json').then(r=>r.json()).then(meta=>({...meta,...houseFiles(meta)}))
  const headset=/OculusBrowser|Quest/i.test(navigator.userAgent)
  const compactStart=quality==='performance'
  const texture=async (name,compact=compactStart)=>{
    const small=compact&&compactMaps['./compact/'+name.replace(/\.jpg$/,'.webp')]
    const tiled=name.endsWith('.jpg') && name!=='probes.jpg'
    const cached=small?null:(await metadata).images.get(name)
    // Keep the floor and wall colours at 2K on Quest. Decode at upload
    // size and keep normal maps compact to limit GPU memory use.
    let t
    if(small&&headset&&['dark_wood.jpg','dirty_concrete.jpg','brick_wall_006.jpg'].includes(name)&&globalThis.createImageBitmap){
      try{
        const response=await fetch(asset(name))
        if(response.ok){
          const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'flipY',
            resizeWidth:2048,resizeHeight:2048,resizeQuality:'high',colorSpaceConversion:'none'})
          t=new T.Texture(bitmap)
          t.needsUpdate=true
        }
      }catch{ /* The compact texture remains available offline. */ }
    }
    t??=await loader.loadAsync(small||asset(name),tiled,cached)
    if(tiled){
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=8
      if(!name.endsWith('-nr.jpg'))t.colorSpace=T.SRGBColorSpace
    }else{
      t.flipY=false
      if(name==='radiance.png'){t.generateMipmaps=false;t.minFilter=T.LinearFilter}
    }
    return t
  }
  const files=surfaceFiles
  let loaded=0,decoded=0
  const progress=()=>report(loaded*4+decoded)
  // Uniform slots are shared by all material variants. Populate them once
  // the images arrive, while the mesh stream is already being decoded.
  const slots=files.map(()=>({value:null}))
  const gardenMaps={map3:{value:null},nr3:{value:null}}
  const geometry=Promise.all([
    metadata,get('probes.json').then(r=>r.json()),decoder.ready
  ]).then(([meta,boxes])=>buildHouse(scene,meta,boxes,slots,gardenMaps,value=>{decoded=value;progress()}))
  const [built,sky,flag,lawn,climbers,motion]=await Promise.all([
    geometry,new HDRLoader().loadAsync(asset('sky.hdr')),
    texture('gadsden.svg'),loader.loadAsync(lawnURL),loader.loadAsync(climbersURL),
    compactStart?motionIndices().catch(e=>{console.warn(e);return null}):null,
    Promise.all(files.map(async (name,i)=>{
      slots[i].value=await texture(name)
      loaded++
      progress()
    }))
  ])
  const {meta,boxes,u,clusters,walls,shrubTips,chairs,applyMotion,indexJobs}=built
  for(const map of [lawn,climbers]){
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping
    map.anisotropy=8
  }
  flag.colorSpace=T.SRGBColorSpace;flag.anisotropy=8
  u.flag.value=flag
  // Only shrink the repeating material maps. The lighting atlas uses
  // exact texel addresses, and signs, screens and interaction art stay sharp.
  gardenMaps.map3.value=lawn
  gardenMaps.nr3.value=climbers
  const details=[...maps.flatMap((_,i)=>[u['map'+i],u['nr'+i]]),gardenMaps.map3,gardenMaps.nr3].map((slot,i)=>{
    const texture=slot.value
    const file=files[i+2],small=file&&compactStart
    return {slot,file,original:small?null:texture,compact:small?texture:null}
  })
  let loading
  async function loadOriginals(){
    const missing=details.filter(d=>!d.original)
    if(missing.length){
      loading??=Promise.all(missing.map(async d=>{
        d.original=await texture(d.file,false)
      })).finally(()=>{loading=null})
      await loading
    }
    return details.filter(d=>d.slot.value!==d.original).map(d=>d.original)
  }
  function setTextureQuality(quality){
    const compact=quality==='performance'
    for(const d of details){
      const {slot,original}=d
      if(compact&&!d.compact){
        const image=document.createElement('canvas')
        image.width=image.height=1024
        image.getContext('2d',{alpha:false}).drawImage(original.image,0,0,1024,1024)
        d.compact=new T.CanvasTexture(image)
        d.compact.wrapS=original.wrapS
        d.compact.wrapT=original.wrapT
        d.compact.colorSpace=original.colorSpace
      }
      const next=compact?d.compact:original
      if(compact)next.anisotropy=headset?8:4
      if(slot.value===next)continue
      slot.value.dispose()
      slot.value=next
    }
  }
  if(compactStart)applyMotion(motion)
  function loadMotion(){
    if(!compactStart)return motionIndices().then(applyMotion,e=>console.warn(e))
  }
  const home={daylight:createDaylight(),firePoint:u.firePoint,stageLamp:u.stageLamp.value,gravelCover:u.gravelCover.value,fireHeat:u.fireHeat,breeze:u.breeze,clusters,walls,shrubTips,setTextureQuality,loadOriginals,loadMotion,materials:meta.materials,probes:boxes,night:u.night,party:u.party,neon:u.neon,weathering:u.map1,houseBrick:u.map2,brick:u.map4,grass:u.map3,panoramas:u.panos,openings:meta.openings,sky,sun:u.sunDir.value,chairs:[]}
  chairs.build(scene,home)
  if(headset)home.bakedSamples=await bakeHouseLight(clusters,u.lm.value,meta)
  home.indexJobs=indexJobs
  home.poolInverse=u.poolInverse.value
  home.poolVisible=u.poolVisible
  return home
}

async function buildHouse(scene,meta,boxes,slots,gardenMaps,report){
  const u={firePoint:{value:new T.Vector4(2.56,26.57,2.06,1)},stageLamp:{value:new T.Vector3(5.35,34.1,2.1)},fireHeat:{value:0},breeze:{value:0},flag:{value:null},night:{value:0},party:{value:0},neon:{value:1},tiles:{value:mosaic()},
    gravelCover:{value:new T.Vector4(-100,0,1,0)},
    poolInverse:{value:new T.Matrix4()},
    poolVisible:{value:true},
    table:{value:lookup(meta.materials)},lm:slots[0],panos:slots[1],
    rowCut:{value:(meta.rows+.5)/meta.width},sunDir:{value:sunDirection},
    // The same 60 probe vectors are sent for every door material.
    // Pack them once instead of flattening Vector3s on each uniform upload.
    boxes:{value:new Float32Array(boxes.flat(2))}
  }
  maps.forEach((_,i)=>{u['map'+i]=slots[2+i*2];u['nr'+i]=slots[3+i*2]})
  Object.assign(u,{insideOnly:{value:false},outsideOnly:{value:false},movingSurface:{value:false},
    gardenSurface:{value:false},stageSurface:{value:false},origin:{value:new T.Vector3()}})
  const materials=[false,true].map(glass=>new T.ShaderMaterial({
    uniforms:u,defines:glass?{PANE:1}:{},side:glass?T.FrontSide:T.DoubleSide,
    transparent:glass,depthWrite:!glass,vertexShader:vertex,fragmentShader:surface
  }))
  // Reuse the two grass sampler slots to stay within WebGL 2's 16-unit minimum.
  const garden=new T.ShaderMaterial({
    uniforms:{...u,...gardenMaps,gardenSurface:{value:true}},
    side:T.DoubleSide,vertexShader:vertex,fragmentShader:surface
  })
  // Share all texture and lighting uniforms, including those mutated when
  // switching quality. A program may omit only unreachable shader branches.
  function variant(base,flag,defines={}){
    const mat=new T.ShaderMaterial({uniforms:{...base.uniforms,[flag]:{value:true}},defines,
      side:base.side,vertexShader:vertex,fragmentShader:surface})
    mat.userData.surfaceOrder=base.id
    return mat
  }
  // Specialize the two large static programs on the headset. In particular
  // the exterior vertex shader never needs the moving-door transforms.
  const headset=/OculusBrowser|Quest/i.test(navigator.userAgent)
  const variants={
    interior:variant(materials[0],'insideOnly',headset?{STATIC_INTERIOR:1}:{}),
    exterior:variant(garden,'outsideOnly',headset?{STATIC_INTERIOR:0}:{}),
    foliage:variant(garden,'outsideOnly',{FOLIAGE:1})
  }
  const clusters=[],walls=[],shrubTips=[],indexJobs=[]
  let trimmedLeaves=0
  let pos=0,last=performance.now()
  const pending=new Map()
  const chairs=chairModels(meta)
  for await (const [id,c,bytes] of readChunks(meta)) {
    if(!c.count)continue
    // Handmade replacements share the original door IDs and moving passes.
    if(c.leaf==='bathB'||c.leaf==='bathA'||c.leaf==='library'||c.leaf==='annex'||c.leaf==='front'||c.leaf==='storage'){
      pos+=c.v+c.i+(c.mask||0)
      continue
    }
    const buffer=new ArrayBuffer(c.n*20)
    decoder.decodeVertexBuffer(new Uint8Array(buffer),c.n,20,bytes.subarray(0,c.v))
    // WebGL reserves the maximum index for primitive restart.
    let index=c.n<=65535?new Uint16Array(c.count):new Uint32Array(c.count)
    const decode=c.mask?decoder.decodeIndexSequence:decoder.decodeIndexBuffer
    decode(new Uint8Array(index.buffer),c.count,index.BYTES_PER_ELEMENT,bytes.subarray(c.v,c.v+c.i))
    pos+=c.v+c.i+(c.mask||0)
    const g=new T.BufferGeometry()
    const short=new T.InterleavedBuffer(new Uint16Array(buffer),10)
    // A second byte view would upload the entire interleaved stream twice.
    g.setAttribute('position',new T.InterleavedBufferAttribute(short,3,0,true))
    g.setAttribute('materialId',new T.InterleavedBufferAttribute(short,1,3))
    g.setAttribute('atlas',new T.InterleavedBufferAttribute(short,2,4,true))
    g.setAttribute('direction',new T.InterleavedBufferAttribute(short,2,6))
    g.setAttribute('wood',new T.InterleavedBufferAttribute(short,2,8,true))
    const hi=c.lo.map((x,j)=>x+c.size[j])
    // The cedar side table is baked into the same batch as the parquet.
    // Slide only its top, shelf and frame clear of the dispenser and cup.
    if(c.lo[0]<6.53&&hi[0]>6.97&&c.lo[1]<6.37&&hi[1]>7.02&&c.lo[2]<6.09&&hi[2]>6.79){
      const a=short.array,dy=Math.round(.155*65535/c.size[1])
      for(let i=0;i<a.length;i+=10){
        if(a[i+3]!==19&&a[i+3]!==20&&a[i+3]!==39)continue
        const x=c.lo[0]+c.size[0]*a[i]/65535,y=c.lo[1]+c.size[1]*a[i+1]/65535,z=c.lo[2]+c.size[2]*a[i+2]/65535
        if(x>6.53&&x<6.97&&y>6.37&&y<6.86&&z>6.08&&z<6.80)a[i+1]+=dy
      }
    }
    arrangePatioPoufs(c,hi,short.array)
    // The two planters beside the drain share the wall's batch and its motion LOD.
    // Slide each pot, soil and crown together to flank the grill.
    if(c.lo[0]<5.35&&hi[0]>6.1&&c.lo[1]<16&&hi[1]>18.23&&hi[2]>2.48&&c.lo[2]<1.38){
      const v=short.array
      for(let i=0;i<v.length;i+=10){
        const id=v[i+3]
        if(id!==137&&id!==138&&id!==151&&(id<59||id>71))continue
        const x=c.lo[0]+c.size[0]*v[i]/65535,y=c.lo[1]+c.size[1]*v[i+1]/65535
        const z=c.lo[2]+c.size[2]*v[i+2]/65535
        if(z<1.36||z>2.95)continue
        const left=x>5.30&&x<5.901&&y>17.275&&y<17.87&&Math.hypot(x-5.62,y-17.57)<.292
        const right=x>5.44&&x<6.085&&y>16.62&&y<17.275
        if(!left&&!right)continue
        if(left)v[i]-=Math.round(.125*65535/c.size[0])
        v[i+1]+=Math.round((left?.398:-.954)*65535/c.size[1])
      }
    }
    fitBedroomFurniture(c,hi,short.array)
    clearCloth(c,short.array)
    const stairFilter=openLanding(c,hi,short.array)
    const chairFilter=chairs.detach(id,c,short.array,index)
    const opaque=usesGardenMaps(c)?garden:materials[0]
    const partsFilter=detachFurniture(id,c,index,scene,clusters,c.glass?materials[1]:opaque,g)
    const filters=[refitEntrance(c,hi,short.array),clearArchive(c,hi,short.array),clearDepot(c,hi,short.array),clearBathrooms(c,hi,short.array),
      clearPantry(c,hi,short.array),stairFilter,chairFilter,partsFilter].filter(Boolean)
    const filter=filters.length>1?ix=>filters.reduce((indices,apply)=>apply(indices),ix):filters[0]
    if(filter)index=filter(index)
    if(!index.length)continue
    const count=c.mask?index.length:trimPlants(c,short.array,index,p=>{if(trimmedLeaves++%7===0)shrubTips.push(p)})
    g.setDrawRange(0,count)
    g.setIndex(new T.BufferAttribute(index.subarray(0,count),1))
    g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),.867)
    const material=c.leaf?new T.ShaderMaterial({
      uniforms:{...u,movingSurface:{value:true},origin:{value:new T.Vector3(...c.lo)}},defines:c.glass?{PANE:1}:{},transparent:c.glass,depthWrite:!c.glass,
      side:T.DoubleSide,vertexShader:vertex,fragmentShader:surface
    }):c.glass?materials[1]:variants[surfaceProfile(c,short.array,meta.materials)]??opaque
    const m=new T.Mesh(g,material)
    if(c.event)m.userData.garden='event'
    if(c.leaf==='cupboard'){
      c.lo[1]+=cupboardDepth
      hi[1]+=cupboardDepth
    }
    m.position.fromArray(c.lo);m.scale.fromArray(c.size)
    m.updateMatrix();m.matrixAutoUpdate=false
    const center=m.scale.clone().multiplyScalar(.5).add(m.position)
    const bounds=new T.Box3(m.position.clone(),new T.Vector3(...hi)).expandByScalar(.001)
    // Include the banner displacement applied in the vertex shader.
    if(hi[0]>7.2&&c.lo[0]<9.3&&hi[1]>17.50&&c.lo[1]<18.2&&hi[2]>5.94&&c.lo[2]<6.99){
      bounds.expandByVector(new T.Vector3(0,.29,.41))
    }
    if(!c.event)panels(c,short.array,g.index.array,m,walls)
    const solid=!c.leaf&&!c.glass
    const hasMotion=solid&&c.count>=3000
    const batchable=solid&&!hasMotion&&!c.event
    const cluster={m,leaf:c.leaf,center,lo:c.lo,hi,bounds,batchable,ranges:runs(c,short.array,index,0,count,indexJobs)}
    clusters.push(cluster)
    // The stream reuses its scratch buffer. Retain only the vertex bitset
    // needed if the visitor switches to Performance after the initial load.
    if(hasMotion)pending.set(id,{cluster,filter,live:c.mask?bytes.slice(c.v+c.i,c.v+c.i+c.mask):null})
    scene.add(m)
    if(performance.now()-last>44){
      report(1+Math.floor(40*pos/meta.bytes))
      // Shader preparation can hold the compositor for several frames.
      // Keep decoding independent of presentation while allowing input.
      await (globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0)))
      last=performance.now()
    }
  }
  function applyMotion(data){
    if(!data||new Uint32Array(data,0,1)[0]!==(meta.sourceBytes??meta.bytes))return
    const table=new Uint32Array(data,4,meta.chunks.length*2)
    let cursor=4+table.byteLength
    for(const [id,c] of meta.chunks.entries()){
      const length=table[id*2],size=table[id*2+1]
      const offset=cursor
      cursor+=size
      if(!length||!pending.has(id))continue
      const {cluster,filter,live}=pending.get(id),g=cluster.m.geometry
      const indices=new Uint32Array(length)
      decoder.decodeIndexBuffer(new Uint8Array(indices.buffer),length,4,new Uint8Array(data,offset,size))
      if(live){
        const map=new Uint32Array(c.sourceN)
        let next=0
        for(let j=0;j<c.sourceN;j++)if(live[j>>3]&(1<<(j&7)))map[j]=next++
        for(let j=0;j<length;j++){
          const old=indices[j]
          if(!(live[old>>3]&(1<<(old&7))))throw Error('Regenerá motion.bin con npm run compact')
          indices[j]=map[old]
        }
      }
      const fast=cluster.fast=appendDetail(g,filter?filter(indices):indices)
      fast.ranges=runs(c,g.attributes.position.array,g.index.array,fast.start,fast.count)
    }
    pending.clear()
  }
  return {meta,boxes,u,clusters,walls,shrubTips,chairs,applyMotion,indexJobs}
}

function houseFiles({streams:files,mapVersions={}}){
  const keys=new Map()
  for(const name of surfaceFiles){
    if(mapVersions[name])keys.set(name,name+'?v='+mapVersions[name])
  }
  // Chromium may evict the entire model from the HTTP cache between visits.
  // Only persist content-addressed chunks. A blocked cache or quota failure
  // leaves the network path available, including on HTTP over the LAN.
  const cache=async()=>{
    if(!files||!window.isSecureContext)return
    try{
      const store=await caches.open('crypta-geometry:'+new URL('.',location.href).pathname)
      const keep=new Set(files.map(f=>new URL(asset(f),location.href).href))
      for(const key of keys.values())keep.add(new URL(asset(key),location.href).href)
      for(const key of await store.keys())if(!keep.has(key.url))store.delete(key).catch(()=>{})
      return store
    }catch{}
  }
  const store=cache()
  async function open(file,key=file){
    const saved=await store,url=asset(key)
    const hit=await saved?.match(url).catch(()=>null)
    if(hit)return {response:hit,discard:()=>saved.delete(url).catch(()=>{})}
    const response=await get(file)
    if(!saved)return {response}
    const write=saved.put(url,response.clone()).catch(()=>{})
    return {response,discard:()=>write.then(()=>saved.delete(url)).catch(()=>{})}
  }
  // Start the first requests while textures load. Bound the number of
  // unread response bodies so they cannot monopolize HTTP/1 connections.
  const names=files??['house.bin']
  // Packed streams are bounded (12 MiB each). Inflate the next one while
  // decoding this one, without a JS round trip per decompressor output block.
  // The single, much larger development archive still streams incrementally.
  const request=i=>open(names[i]).then(async chunk=>{
    if(!files)return chunk
    const {response,discard}=chunk
    try{
      const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
      return {data:new Uint8Array(await new Response(stream).arrayBuffer())}
    }catch(error){
      await discard?.()
      throw error
    }
  }).catch(error=>({error}))
  const pending=names.slice(0,2).map((_,i)=>request(i))
  async function* chunks(){
    for(let i=0;i<names.length;i++){
      const chunk=await pending.shift()
      if(chunk.error)throw chunk.error
      yield chunk
      if(i+2<names.length)pending.push(request(i+2))
    }
  }
  const images=new Map()
  for(const [name,key] of keys)images.set(name,()=>open(name,key))
  return {geometry:chunks(),images}
}
async function* inflate(responses){
  for await(const {response,discard,data} of responses){
    if(data){yield data;continue}
    const reader=response.body.pipeThrough(new DecompressionStream('gzip')).getReader()
    let complete=false
    try{
      for(;;){
        const {done,value}=await reader.read()
        if(done){complete=true;break}
        yield value
      }
    }finally{
      if(!complete)await discard?.()
      reader.releaseLock()
    }
  }
}
// A gzip block may end anywhere inside a mesh. Reuse one scratch buffer and
// consume the trailer as well, so truncated or oversized streams still fail.
async function* readChunks({geometry,chunks,bytes}){
  const reader=inflate(geometry)
  const chunkSize=c=>c.v+c.i+(c.mask||0)
  const scratch=new Uint8Array(Math.max(...chunks.map(chunkSize)))
  let block=new Uint8Array(0),offset=0,total=0
  try{
    for(const [id,c] of chunks.entries()){
      const length=chunkSize(c)
      let copied=0
      while(copied<length){
        if(offset===block.length){
          const next=await reader.next()
          if(next.done)throw Error('Archivo de geometría incompleto')
          block=next.value
          offset=0
        }
        const n=Math.min(block.length-offset,length-copied)
        scratch.set(block.subarray(offset,offset+n),copied)
        offset+=n
        copied+=n
      }
      total+=length
      yield [id,c,scratch]
    }
    if(total!==bytes||offset!==block.length||!(await reader.next()).done)
      throw Error('Tamaño de geometría incorrecto')
  }finally{
    await reader.return()
  }
}
