// Render the same score without distance attenuation for a listening check.
import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const server=await createServer({server:{host:'127.0.0.1',port:5194,strictPort:true}})
await server.listen()
const browser=await launchTestBrowser()
try{
  const page=await browser.newPage()
  await page.route('**/listen',r=>r.fulfill({contentType:'text/html',body:'<title>Music</title>'}))
  await page.goto(server.resolvedUrls.local[0]+'listen')
  const result=await page.evaluate(async()=>{
    const {music}=await import('/src/music.js')
    const {PerspectiveCamera}=await import('/node_modules/three/build/three.module.js')
    const rate=44100,ctx=new OfflineAudioContext(1,rate*43,rate)
    const camera=new PerspectiveCamera()
    const score=music(ctx,{camera},{stage:ctx.destination},()=>ctx.createGain(),{value:0},()=>{})
    await score.ready
    score.toggleStage()
    for(let i=1;i<43*20;i++)score.update(i/20)
    const audio=await ctx.startRendering()
    await new Promise(r=>setTimeout(r,100))
    score.update(43)
    const data=audio.getChannelData(0)
    const peak=(start,end)=>data.subarray(rate*start,rate*end).reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    const pcm=Int16Array.from(data,x=>Math.round(x*32767))
    const bytes=new Uint8Array(pcm.buffer)
    let raw=''
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return {raw:btoa(raw),rate,playing:score.playing,peak:peak(0,43),rest:peak(23,25),end:peak(41,43)}
  })
  const {raw,rate,...stats}=result
  console.log(stats)
  assert(!stats.playing&&stats.peak>.07&&stats.peak<.8&&stats.rest===0&&stats.end===0)
  const pcm=Buffer.from(raw,'base64')
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+pcm.length,4)
  header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
  header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28)
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(pcm.length,40)
  mkdirSync('review',{recursive:true})
  writeFileSync('review/Escenario.wav',Buffer.concat([header,pcm]))
}finally{await browser.close();await server.close()}
