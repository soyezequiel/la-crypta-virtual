// Render the same camera samples on two local builds. No state changes to notes.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {launchTestBrowser} from '../test-browser.mjs'
import {base,openStore} from './store.mjs'
import {serve} from './server.mjs'

const [raw,label='antes',...requested]=process.argv.slice(2)
if(!/^\d{1,10}$/.test(raw)||!['antes','despues'].includes(label))throw Error('Indicá ID antes|despues [fotogramas]')
const id=raw.padStart(3,'0'),store=openStore(process.env.DIRECTOR_TEST_ROOT||undefined)
const note=await store.get(id)
const data=JSON.parse(await readFile(join(store.dir(id),note.latest+'.json')))
const last=data.frames.length-1
const indexes=requested.length?requested.map(Number):[...new Set([0,.25,.5,.75,1].map(t=>Math.round(last*t)))]
if(!indexes.every(i=>Number.isInteger(i)&&i>=0&&i<=last))throw Error('Fotograma fuera del rango 0…'+last)
const destination=join(store.dir(id),'comparaciones',String(note.latest),label)
await mkdir(destination,{recursive:true})
const {server,url}=await serve({site:join(base,'site'),store:{...store,all:async()=>[note],resume:async()=>{}},port:0})
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader'])
try{
  const width=1280,height=Math.round(width/Math.max(.75,Math.min(3,data.frames[0].aspect)))
  const p=await browser.newPage({viewport:{width,height}})
  p.setDefaultTimeout(90000)
  await p.goto(url)
  await p.waitForFunction(()=>document.body.classList.contains('ready'))
  await p.evaluate(()=>document.getElementById('enter').click())
  await p.waitForFunction(()=>crypta.state.active)
  await p.keyboard.press('F10')
  await p.waitForSelector('#director .player')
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
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const file=join(destination,i+'.jpg')
    await p.screenshot({path:file,quality:95})
    console.log(i,f.t.toFixed(1)+' ms',file)
  }
  await writeFile(join(destination,'frames.json'),JSON.stringify(indexes.map(i=>({i,...data.frames[i]}))))
}finally{
  await browser.close()
  server.close()
}
