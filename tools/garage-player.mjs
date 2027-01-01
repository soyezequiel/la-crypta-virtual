import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {garagePlayer,playlist} from '../src/garage-player.js'
import {Doors} from '../src/doors.js'
import {roomAudio} from '../src/room-audio.js'
import {Walker} from '../src/walk.js'
import {landing} from '../src/xr/locomotion.js'
import {fitReception,openReceptionAisle} from '../src/reception-layout.js'

const files={'../Música/10.ogg':'ten','../Música/2 - Dos (128kbit_AAC).m4a':'two'}
const context=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>context})}

test('#117 and #118 · level ceiling and shorter counter leave walls and laptop in place',()=>{
  const chunk={lo:[0,8,0],size:[3,5,4]}
  // The side wall and ceiling share a material, even at the same XY.
  const vertices=[
    [.289,8.78,2.631,72],[2.819,11.967,2.625,72],[.289,12.86,2.631,72],
    [.327,9.875,2.637,72],[2.797,12.022,2.637,72],[1.754,11.53,1.19,45],
    [.34,11.36,1.064,20],[.342,12.006,1.01,20],[2.536,11.36,1.064,20]
  ]
  const words=new Uint16Array(vertices.length*10)
  for(const [i,p] of vertices.entries()){
    words[i*10+3]=p[3]
    for(let j=0;j<3;j++)words[i*10+j]=Math.round((p[j]-chunk.lo[j])*65535/chunk.size[j])
  }
  const before=words.slice()
  fitReception(chunk,[3,13,4],words)
  const coord=(i,j)=>chunk.lo[j]+chunk.size[j]*words[i*10+j]/65535
  for(const i of [0,1,2])assert.ok(Math.abs(coord(i,2)-2.912)<.0001)
  assert.ok(Math.abs(coord(0,1)-8.05)<.0001)
  assert.deepEqual(words.slice(30,60),before.slice(30,60))
  assert.ok(Math.abs(coord(6,0)-1.15)<.0001&&coord(7,0)>1.15)
  assert.ok(Math.abs(coord(8,0)-2.536)<.0001)
})

test('#118 · walk and teleport through the aisle, never through the counter',()=>{
  const camera=new T.PerspectiveCamera()
  const w=new Walker(camera,readFileSync('public/walk.bin'),new Doors(),readFileSync('public/clearance.bin'))
  const upstairs=w.headroom(.76,11.6,95)
  openReceptionAisle(w)
  assert.equal(w.height(.76,11.6,95),95)
  assert.equal(w.headroom(.76,11.6,95),upstairs)
  assert.equal(w.headroom(.76,11.6,10),.6)
  assert.equal(w.height(.49,11.6,10),null)
  const teleport=x=>{
    w.place(['Garage',null,[x,10.75,1.56],[x,12,1.56]])
    return landing(w,new T.Ray(new T.Vector3(x,10.75,1.2),new T.Vector3(0,1,-.56).normalize()),[])
  }
  assert.equal(teleport(1.75),undefined)
  assert.ok(teleport(.76)?.point.y>12.22)
  w.travel(0,1.6)
  w.travel(.994,0)
  assert.ok(camera.position.distanceTo(new T.Vector3(1.754,12.35,1.56))<.001)
  w.travel(0,-1.6)
  assert.ok(camera.position.y>12.2)
  w.travel(-.994,0)
  w.travel(0,-1.6)
  assert.ok(camera.position.y<11)
})

test('garage playlist uses filenames, numeric order and the static asset URL',()=>{
  assert.deepEqual(playlist(files),[
    {url:'two',artist:'2',title:'Dos'},{url:'ten',artist:'',title:'10'}
  ])
  assert.deepEqual(playlist(),[])
})

test('garage controls use the tilted screen for aim and fingertip, and share one audio source',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  camera.position.set(1.754,12.17,1.56)
  const audio=Object.assign(new EventTarget(),{
    paused:true,duration:150,currentTime:0,hasAttribute(){return !!this.src},
    async play(){this.paused=false},pause(){this.paused=true}
  })
  let calls=0
  const player=garagePlayer(scene,{camera},{receptionPlayer(point){
    calls++
    assert(point.equals(scene.children[0].position))
    return audio
  }},files)
  const point=(x,y=482)=>scene.children[0].localToWorld(new T.Vector3((x/960-.5)*.304,(.5-y/600)*.189,0))
  const aim=(x,y)=>player.target(new T.Ray(camera.position,point(x,y).sub(camera.position).normalize()))
  assert(!calls&&!aim(-10))
  assert(aim(480).activate()&&!audio.paused)
  assert.equal(audio.src,'two')
  assert(player.target(null,point(480)).activate()&&audio.paused)
  assert(aim(480,317).activate())
  assert(Math.abs(audio.currentTime-75)<.001)
  assert(aim(690).activate()&&!audio.paused)
  assert.equal(audio.src,'ten')
  audio.dispatchEvent(new Event('ended'))
  assert.equal(audio.src,'two')
  assert(aim(270).activate())
  assert.equal(audio.src,'ten')
  const before=audio.volume
  assert(aim(96).activate()&&audio.volume<before)
  assert(aim(864).activate()&&audio.volume===before)
  assert.equal(calls,1)
  camera.position.y=10.6
  assert(!aim(480))
  camera.position.set(1.75,12.1,4.96)
  assert(!aim(480))
})

test('garage audio follows the music fader and passes through floors with attenuation',()=>{
  const param=()=>({setTargetAtTime(v){this.value=v}})
  function node(){
    return {gain:param(),frequency:param(),delayTime:param(),pan:param(),Q:param(),connect(target){this.output=target}}
  }
  const ctx={sampleRate:48000,currentTime:0,createGain:node,createBiquadFilter:node,createStereoPanner:node,createDelay:node}
  const {openings}=JSON.parse(readFileSync('public/house.json'))
  const walker={camera:{position:{x:1.754,y:12.1}},level:10,doors:new Doors([],openings)}
  // Isolate transmission through the floor from the open stairwell.
  for(const door of walker.doors.list)door.t=0
  const rooms=roomAudio(ctx,walker,node(),node())
  rooms.update(0)
  const filter=rooms.garageMusic(),level=filter.output.gain
  assert.equal(filter.output.output,rooms.music)
  assert.equal(level.value,1)
  const clear=filter.frequency.value
  walker.level=95
  rooms.update(1)
  assert.equal(rooms.listener,'dining')
  assert(level.value>=.39&&level.value<1)
  assert(filter.frequency.value>2000&&filter.frequency.value<clear)
  walker.level=162
  rooms.update(2)
  assert(level.value>=.22&&level.value<.39)
  for(const door of walker.doors.list)door.t=1
  walker.doors.revision++
  rooms.update(2.5)
  assert(level.value>.39&&level.value<1)
  walker.level=10
  rooms.update(3)
  assert.equal(level.value,1)
})
