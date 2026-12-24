import {readFileSync} from 'node:fs'

// Match the actual audio clock offsets and buffer lengths, including decoded MP3 padding.
export async function monitorSamples(page,bank){
  const cues=JSON.parse(readFileSync(new URL('../src/audio/'+bank+'.json',import.meta.url)))
  await page.addInitScript(cues=>{
    const entries=Object.entries(cues).flatMap(([name,ranges])=>ranges.map(([at,length])=>({name,at,length})))
    const duration=Math.max(...entries.map(e=>e.at+e.length))
    const start=AudioBufferSourceNode.prototype.start
    window.samplesPlayed=[]
    AudioBufferSourceNode.prototype.start=function(when,offset=0,length){
      if(this.buffer&&Math.abs(this.buffer.duration-duration)<.2){
        const clip=entries.find(e=>Math.abs(offset-e.at)<.001&&Math.abs(length-e.length)<.001)
        if(clip)samplesPlayed.push(clip.name)
      }
      return start.apply(this,arguments)
    }
  },cues)
}
