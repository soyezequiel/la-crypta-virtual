import {build} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const target=path.resolve('work/mobile-sites')
const dist=path.join(target,'dist')
const house=fs.readFileSync('public/house.bin')
const segments=[]
for(let i=0;i<house.length;i+=12*1024**2)segments.push(house.subarray(i,i+12*1024**2))
await build({base:'./', publicDir:false,build:{outDir:dist,emptyOutDir:true},plugins:[{
  name:'split-house',
  transform(code,id){
    if(!id.endsWith('/src/house.js'))return
    const mark="get('house.bin').then("
    assert(code.includes(mark))
    const files=JSON.stringify(segments.map((_,j)=>'mesh-'+j+'.bin'))
    return code.replace(mark,"Promise.all("+files+".map(part=>get(part).then(r=>r.blob()))).then(parts=>new Response(new Blob(parts))).then(")
  }
}]})
for(const name of fs.readdirSync('public'))if(name!=='house.bin')fs.copyFileSync(path.join('public',name),path.join(dist,name))
segments.forEach((chunk,i)=>fs.writeFileSync(path.join(dist,'mesh-'+i+'.bin'),chunk))
fs.writeFileSync(path.join(target,'.gitattributes'),'* -text\n')
assert(Buffer.concat(segments.map((_,i)=>fs.readFileSync(path.join(dist,'mesh-'+i+'.bin')))).equals(house))
console.log('Verified segmented geometry',house.length)


