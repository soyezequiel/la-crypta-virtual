import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplifier} from 'meshoptimizer'

const revision='1a63f13b5cfee3e01207a84b13b40fc172d92a95'
const fleet=['generic_hatchback_2011','generic_hatchback_2007','hyundai_tucson_2015',
  'toyota_corolla_2014','volvo_v60_polestar_2013','fiat_ducato_2014']
const cache='work/openx'
fs.mkdirSync(cache,{recursive:true})
for(const name of fleet){
  for(const [ext,host] of [['blend','media.githubusercontent.com/media'],['xoma','raw.githubusercontent.com']]){
    const file=cache+'/'+name+'.'+ext
    if(fs.existsSync(file))continue
    const response=await fetch('https://'+host+'/vevalabs/openx-assets/'+revision+'/src/vehicles/'+name+'/'+name+'.'+ext)
    if(!response.ok)throw Error('Could not fetch '+name+'.'+ext)
    fs.writeFileSync(file,new Uint8Array(await response.arrayBuffer()))
  }
}
execFileSync(process.env.BLENDER||'blender',['-b','--factory-startup','--python-exit-code','1','-P','tools/vehicle-meshes.py'],{stdio:'inherit'})
await Promise.all([encoder.ready,simplifier.ready])
const records=[],blobs=[]
for(const name of fleet){
  const file=cache+'/'+name
  const data=fs.readFileSync(file+'.vertices'),count=data.length/16
  const readIndices=ext=>{
    const buffer=fs.readFileSync(file+ext)
    return new Uint32Array(buffer.buffer,buffer.byteOffset,buffer.length/4)
  }
  const body=readIndices('.body'),glass=readIndices('.glass')
  const positions=new Float32Array(3*count)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++)positions[i*3+j]=data.readInt16LE(i*16+j*2)/8192
  // Keep seams between materials and hard normals intact at viewing distance.
  const [low]=simplifier.simplify(body,positions,3,9000,.018)
  const elements=[body,low,glass]
  const parts=[encoder.encodeVertexBuffer(data,count,16),...elements.map(a=>
    encoder.encodeIndexBuffer(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),a.length,4))]
  blobs.push(...parts)
  const {vehicleClassData:{axles},boundingBox}=JSON.parse(fs.readFileSync(file+'.xoma')).metadata
  records.push({name,count,indices:elements.map(a=>a.length),parts:parts.map(a=>a.length),
    axles:[axles.frontAxle,axles.rearAxle].map(a=>[a.positionX,a.positionZ]),boundingBox})
}
const header=Buffer.from(JSON.stringify(records)),length=Buffer.alloc(4)
length.writeUInt32LE(header.length)
fs.writeFileSync('public/fleet.bin',Buffer.concat([length,header,...blobs]))
// Index ranges refer to the evaluated mesh, including the mirror and glazing.
fs.writeFileSync('src/vehicle-panels.json',JSON.stringify(Object.fromEntries(fleet.map(name=>
  [name,JSON.parse(fs.readFileSync(cache+'/'+name+'.panels'))])))+'\n')
