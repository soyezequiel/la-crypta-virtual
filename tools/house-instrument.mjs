// Deterministic control test. Real sample decoding and playback are covered in
// tools/audio.mjs and tools/sonora.mjs against the six original banks and instrument.
import {music,eventLocations} from '../src/music.js'
import {airCurrent} from '../src/cup-motion.js'
import {Doors} from '../src/doors.js'
import {foley} from '../src/foley.js'
import {PerspectiveCamera,Matrix4} from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const doors=new Doors([],JSON.parse(readFileSync('public/house.json')).openings)
const current=airCurrent(doors)
const cues=JSON.parse(readFileSync('src/audio/instrument.json'))
const takes=[],points=[]
let loads=0
globalThis.fetch=async url=>{
  ++loads
  return {ok:true,arrayBuffer:async()=>url.pathname}
}
const param=()=>({value:1,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}})
const node=()=>({connect(dest){this.out=dest},disconnect(){this.out=null},gain:param()})
const ctx={
  state:'running',currentTime:0,createGain:node,decodeAudioData:async file=>({file,length:100,numberOfChannels:1}),
  createStereoPanner:()=>({...node(),pan:param()}),
  createBufferSource(){
    const item={...node(),playbackRate:param(),start(t,at){
      const name=Object.keys(cues).find(k=>cues[k].some(([a])=>Math.abs(a-at)<.0001))
      takes.push({name,at,source:this})
    },stop(){this.stopped=true;this.onended()}}
    return item
  }
}
const walker={camera:new PerspectiveCamera(),level:95,doors}
const room={music:node(),listener:'hall',stage:node(),buses:{steps:node()},
  connect(n,p,b){if(b==='instrument')points.push({...p});return ()=>n.disconnect()}}
const locations=eventLocations(),speakers=[]
const spatial=()=>{
  const p={...node(),setPosition(...xyz){this.xyz=xyz}}
  speakers.push(p)
  return p
}
const score=music(ctx,walker,room,spatial,{value:0},()=>{},undefined,ctx,current.cross,locations)
const sound=foley(ctx,{play:()=>()=>{}},room,spatial,walker,()=>{},score.gesture)
const tick=async t=>{ctx.currentTime=t;score.update(t);await new Promise(r=>setImmediate(r))}
const point={x:8,y:7,z:4}
await tick(0)
score.gesture('cue',point)
assert.equal(loads,0)
score.explore(true)
const dining=doors.list.find(d=>d.parts[0].id==='dining')
const main=doors.list.find(d=>d.parts[0].id==='main')
main.t=0
sound.motion(dining,'open')
assert.equal(loads,0)
main.t=1
sound.motion(main,'open')
await tick(.2)
assert.equal(takes.at(-1).name,'windVoice')
const air=takes.at(-1).source
main.t=.5
await tick(.45)
assert.equal(air.out.out.gain.value,.5)
main.t=0
await tick(.8)
assert(air.stopped)
room.listener='stairs'
walker.camera.position.set(8.5,10.4,5.55)
walker.level=108
sound.step(2,1,0)
sound.step(2,-1,0)
assert.equal(takes.length,1)
walker.level=113
sound.step(2,1,0)
assert.equal(takes.at(-1).name,'stairVoice')
const bow=takes.at(-1).source
await tick(2.5)
assert(bow.stopped)

// A shared room installs the transport handler even when nothing is playing.
// The stair sound belongs to the local climber and should still play.
score.explore(false);score.explore(true)
score.request=()=>assert.fail('A stair cue must not start shared playback')
await tick(3)
const beforeClimb=takes.length
walker.level=108
sound.step(2,1,0)
walker.level=113
sound.step(2,-1,0)
assert.equal(takes.length,beforeClimb+1)
assert.equal(takes.at(-1).name,'stairVoice')
const sharedBow=takes.at(-1).source
await tick(3.4)
assert(!sharedBow.stopped)
await tick(4.5)
assert(sharedBow.stopped)
delete score.request

score.explore(false);score.explore(true)
room.listener='salon'
await tick(10)
score.gesture('cue',point)
score.gesture('cue',point)
score.gesture('pocket',point)
score.gesture('neon',point)
assert.deepEqual(takes.slice(-3).map(t=>t.name),['woodVoice','glassVoice','bronzeVoice'])
assert.equal(loads,1)
const first=takes.at(-3)
point.x=11
await tick(12)
assert.equal(points.at(-1).x,8)
assert(takes.at(-1).source.buffer.file.endsWith('music.mp3'))
score.volume(0)
assert(first.source.stopped)
let count=takes.length
await tick(18)
score.gesture('cue',point)
assert.equal(takes.length,count)
score.volume(.55)
score.request=()=>{}
score.gesture('cue',point)
assert.equal(takes.length,count)
delete score.request
score.gesture('cue',point)
assert.notEqual(takes.at(-1).at,first.at)
const video=new EventTarget()
video.paused=false
video.pause=()=>{video.paused=true}
score.attach(video)
video.dispatchEvent(new Event('play'))
assert(takes.at(-1).source.stopped)
score.toggleStage()
await tick(21)
const parts=takes.filter(t=>t.source.buffer.file.endsWith('ensemble.mp3'))
assert.equal(parts.length,2)
const trio=speakers.slice(-3)
const moved=new Matrix4().makeRotationZ(Math.PI/2).setPosition(40,18,0)
locations.move('stage',moved,false)
score.relocate('stage')
assert.equal(score.playing,true)
assert.deepEqual(trio.map(n=>n.xyz.map(k=>+k.toFixed(2))),[[5.86,23.55,2.19],[5.86,22.55,2.19],[5.86,24.55,2.19]])
locations.move('coin',new Matrix4().makeTranslation(-2,-4,0),false)
assert.deepEqual(locations.coin.toArray().map(k=>+k.toFixed(3)),[6.145,30.335,2.016])
assert.deepEqual(eventLocations().coin.toArray(),[8.145,34.335,2.016])
const balance=()=>parts.map(t=>t.source.out.out.gain.value)
const resting=balance()
walker.camera.position.y+=1
await tick(21.1)
const walking=balance()
assert(walking[0]>resting[0]&&walking[1]<resting[1])
await tick(22.2)
assert.deepEqual(balance(),resting)
score.toggleStage()
score.explore(false)
await tick(125)
assert.equal(score.bytes,0)
console.log('Passages, staircase, overlap, memory, variation, mute, shared clock, laptop, stage mix and eviction OK')
