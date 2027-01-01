// Read the selected recording on a private build without updating the note.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {build} from 'vite'
import {launchTestBrowser} from '../test-browser.mjs'
import {base,openStore} from './store.mjs'
import {serve} from './server.mjs'
import {reviewTake} from '../../src/director/related.js'
import {compare} from './compare.mjs'

const [raw,label='antes',...requested]=process.argv.slice(2)
if(!/^(?:todos|\d{1,10}(?:,\d{1,10})*)$/.test(raw)||!['antes','despues'].includes(label))
  throw Error('Indicá ID, varios ID separados por coma o todos, antes|despues [fotogramas]')
const store=openStore(process.env.DIRECTOR_TEST_ROOT||undefined)
const notes=await store.all()
const ids=raw==='todos'?notes.map(n=>n.id):raw.split(',').map(id=>id.padStart(3,'0'))
const site=join(base,'verificacion','site')
await build({mode:'director',base:'./',logLevel:'error',build:{outDir:site,emptyOutDir:true}})
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader'])
try{
  for(const id of ids){
    const note=notes.find(n=>n.id===id)
    if(!note)throw Error('Sin anotación #'+id)
    const {server,url}=await serve({site,store:{...store,all:async()=>[note],resume:async()=>{}},port:0})
    try{await verify(note,url)}finally{server.close()}
  }
}finally{await browser.close()}

async function verify(note,url){
  const id=note.id
  const data=JSON.parse(await readFile(join(store.dir(id),reviewTake(note)+'.json')))
  const last=data.frames.length-1
  const indexes=requested.length?requested.map(Number):[...new Set([0,.25,.5,.75,1].map(t=>Math.round(last*t)))]
  if(!indexes.every(i=>Number.isInteger(i)&&i>=0&&i<=last))throw Error('Fotograma fuera del rango 0…'+last)
  const dir=join(base,'comparaciones',id,String(reviewTake(note)))
  const destination=join(dir,label)
  await mkdir(destination,{recursive:true})
  const prior=label==='despues'?JSON.parse(await readFile(join(dir,'antes','frames.json'))):null
  const width=1280,height=Math.round(width/Math.max(.75,Math.min(3,data.frames[0].aspect)))
  const p=await browser.newPage({viewport:{width,height}})
  p.setDefaultTimeout(90000)
  const report=[]
  try{
    await p.goto(url)
    await p.waitForFunction(()=>document.body.classList.contains('ready'))
    await p.evaluate(()=>document.getElementById('enter').click())
    await p.waitForFunction(()=>crypta.state.active)
    await p.keyboard.press('F10')
    await p.waitForSelector('#director .player')
    await p.evaluate(()=>crypta.state.director.cleanView(true))
    await p.addStyleTag({content:'body > :not(#world){visibility:hidden!important}'})
    for(const i of indexes){
      const f=data.frames[i]
      await p.evaluate(i=>{
        const input=document.querySelector('#director .player input')
        input.value=i
        input.dispatchEvent(new Event('input'))
      },i)
      await p.waitForFunction(f=>crypta.camera.position.toArray().every((x,j)=>Math.abs(x-f.p[j])<1e-5)&&
        crypta.camera.quaternion.toArray().every((x,j)=>Math.abs(x-f.q[j])<1e-5),f)
      const result=await p.evaluate(async()=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        await frame()
        let time=await frame()
        const samples=[]
        for(let j=0;j<5;j++){
          const now=await frame()
          samples.push({...crypta.state.director.probe(),intervalMs:now-time})
          time=now
        }
        const median=k=>samples.map(s=>s[k]).sort((a,b)=>a-b)[2]
        return {...samples.at(-1),cpuMs:median('cpuMs'),intervalMs:median('intervalMs')}
      })
      const image=await p.screenshot({path:join(destination,i+'.png')})
      // Encode a JPEG of exactly the sampled PNG for the review history.
      const jpg=await p.evaluate(async encoded=>{
        const image=new Image()
        image.src='data:image/png;base64,'+encoded
        await image.decode()
        const canvas=document.createElement('canvas')
        canvas.width=image.width;canvas.height=image.height
        canvas.getContext('2d').drawImage(image,0,0)
        return canvas.toDataURL('image/jpeg',.95).split(',')[1]
      },image.toString('base64'))
      await writeFile(join(destination,i+'.jpg'),Buffer.from(jpg,'base64'))
      const row={i,t:f.t,p:f.p,q:f.q,...result}
      if(prior){
        const before=prior.find(r=>r.i===i)
        if(!before||before.t!==f.t)throw Error('Falta una muestra equivalente en antes para el cuadro '+i)
        const original=await readFile(join(dir,'antes',i+'.png'))
        const {diff,percent,alerts}=compare(before,row,original,image)
        await writeFile(join(destination,i+'.diff.png'),diff)
        Object.assign(row,{percent,alerts,before})
      }
      report.push(row)
      console.log('#'+id,i,prior?row.percent+'% de píxeles distintos · '+row.alerts.join(', '):'referencia')
    }
    await writeFile(join(destination,'frames.json'),JSON.stringify(report,null,2))
    console.log(destination)
  }finally{await p.close()}
}
