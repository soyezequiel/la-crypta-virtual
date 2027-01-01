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
const records=[],blobs=[],panels={}
for(const name of fleet){
  const file=cache+'/'+name
  const data=fs.readFileSync(file+'.vertices'),count=data.length/16
  const readIndices=ext=>{
    const buffer=fs.readFileSync(file+ext)
    return new Uint32Array(buffer.buffer,buffer.byteOffset,buffer.length/4)
  }
  const body=readIndices('.body'),glass=readIndices('.glass')
  const sections=panels[name]=JSON.parse(fs.readFileSync(file+'.panels'))
  if(name==='generic_hatchback_2011'){
    // In this asset revision the painted rear door skins are part of Body,
    // separate from the moving handles, glazing and interior door cards.
    // These are triangle ranges, ending before the fixed roof and pillars.
    function skin(door,ranges){
      for(const [a,b] of ranges){
        for(let i=3*a;i<3*b;i++)if(data[body[i]*16+15]!==1)throw Error('Unexpected door paint in '+name)
        sections[door][0].push([3*a,3*b])
      }
    }
    skin('Door_Left_1',[[97,102],[105,110],[478,542],[552,594],[618,630],[1784,1787]])
    skin('Door_Right_1',[[150,155],[158,163],[1228,1292],[1302,1344],[1368,1380],[1787,1790]])
    // The inner window seals belong to Interior_Static in the same file.
    for(const [door,a,b] of [['Door_Left_1',8292,8297],['Door_Right_1',8303,8308],
      // Leave the A-pillar triangles between the two front seal strips fixed.
      ['Door_Left_0',9173,9177],['Door_Left_0',9179,9181],
      ['Door_Right_0',9225,9229],['Door_Right_0',9231,9233],
      ['Door_Left_1',9181,9211],['Door_Right_1',9233,9263]]){
      const interior=sections.Interior_Static[0]
      const i=interior.findIndex(([from,to])=>from<=3*a&&to>=3*b)
      if(i<0)throw Error('Unexpected window trim in '+name)
      const [from,to]=interior[i]
      interior.splice(i,1,...[[from,3*a],[3*b,to]].filter(([start,end])=>start<end))
      sections[door][0].push([3*a,3*b])
    }
  }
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
fs.writeFileSync('src/vehicle-panels.json',JSON.stringify(panels)+'\n')
