import {beginSession} from '../src/multiplayer/session.js'
import {mesh} from '../src/multiplayer/mesh.js'
import {share} from '../src/multiplayer/shared.js'
import {pool} from '../src/multiplayer/pool.js'
import {floor} from './mp-floor.js'
import {poolTable} from '../src/billiards.js'
import {Group,Vector3} from 'three'
import {authorize} from '../src/multiplayer/identity.js'
import {generateSecretKey, getPublicKey, finalizeEvent} from 'nostr-tools/pure'

const topic = new URLSearchParams(location.search).get('topic') || 'drill'
const listener = new URLSearchParams(location.search).get('listener')
const relays = ['first','second'].map(name=>'ws://'+location.host+'/relay/'+name)
const clients = []
const audio = new AudioContext()
const audioOut = audio.createMediaStreamDestination()
const tone = audio.createOscillator()
tone.connect(audioOut)
tone.start()
async function join() {
  const key = generateSecretKey()
  const identity = await authorize(topic,{getPublicKey:()=>getPublicKey(key),signEvent:e=>finalizeEvent(e,key)})
  const chair={chair:true,mode:'home',group:new Group(),velocity:new Vector3(),spin:new Vector3()}
  const table=poolTable()
  const game={table,bottles:{chairs:[chair]},doors:{list:[]},viewer:{resetView(){}},wake(){}}
  const lab = {identity,topic,relays,profile:{name:'Ensayo'},received:0,game,chair,generation:'initial',
    objects:new Map([['chair',chair],['pool',table]]),ids:new Map([[chair,'chair']]),trace(){},status(){}}
  const life=beginSession(lab)
  lab.mesh = mesh(lab,{
    blocked:account=>!!listener && account!==listener,
    data(peer,message) {
      if (message.type === 'pose') lab.received++
      else lab.message(peer,message)
    },
    ready(peer) {
      peer.sender.replaceTrack(audioOut.stream.getAudioTracks()[0])
      lab.ready(peer)
    },
    left:peer=>lab.left(peer),
    event:(...args)=>lab.event(...args),
    ack:(...args)=>lab.ack(...args),
    synced:url=>lab.synced(url)
  })
  let next=0
  const timer=setInterval(()=>{
    if (lab.paused || performance.now()<next) return
    next=performance.now()+1000/(lab.hz||25)-1
    lab.shared.progress()
    lab.flights.update()
    table.update()
  },10)
  life.add(()=>clearInterval(timer))
  life.after(identity.close)
  share(lab)
  floor(lab)
  if (new URLSearchParams(location.search).has('pair')) lab.pair()
  pool(lab)
  clients.push(lab)
}
window.drill = {clients,join,
  count:()=>clients.map(c=>[...c.mesh.peers.values()].filter(p=>p.channel?.readyState==='open').length),
  stop() {
    clients.splice(0).forEach(c=>c.disconnect())
    audio.close()
  }}
