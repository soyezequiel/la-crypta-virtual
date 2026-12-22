import {concertDuration} from '../music.js'
import {selector,skyAt} from './sky.js'

const length={stage:concertDuration,obelisk:2.7,coin:2.6,night:18.4,video:Infinity}
export function environment(lab) {
  const {game,mesh,shared}=lab
  const {sound,home,pc,layout,play}=game
  const {register,log,refresh}=shared
  const {video}=pc
  const checkbox=document.querySelector('#night')
  const original=checkbox.checked
  const {lifecycle:life}=lab
  // Restoring the sky calls sync(), which can install score.request again.
  life.after(()=>{if (sound.score) delete sound.score.request})
  life.after(()=>{
    checkbox.disabled=false
    checkbox.checked=original
    home.night.value=Number(original)
  })
  life.add(()=>{lab.environment=lab.clockMessage=lab.peerConnected=null})
  checkbox.disabled=true
  const ticker=()=>Date.now()
  let sky=null,media=null,offset=0,prevParty=layout.active
  // Estimate the author's clock from a round trip. Keep the last estimate
  // when the author leaves. Never use peer time to validate signatures.
  const offsets=new Map()
  lab.clockMessage=(peer,m)=>{
    if (!Number.isSafeInteger(m.sent)) return
    if (m.type==='clock') return mesh.transmit(peer,{type:'time',sent:m.sent,at:ticker()})
    const rtt=ticker()-m.sent
    if (rtt<0 || rtt>1200 || !Number.isSafeInteger(m.at)) return
    const difference=m.at-(m.sent+rtt/2)
    if (Math.abs(difference)<60000) offsets.set(peer.id,difference)
  }
  const probe=()=>mesh.broadcast({type:'clock',sent:ticker()})
  lab.peerConnected=probe
  const elapsed=()=>media?media.position+(media.playing?(ticker()+offset-media.at)/1000:0):0
  function sync(){
    const night=skyAt(sky,ticker()+(offsets.get(sky?.author)||0))
    checkbox.checked=night
    if (home.night.value!==Number(night)) {
      home.night.value=Number(night)
      refresh()
    }
    if (!sound.score) return
    sound.score.request=request
    if (!media) return
    if (prevParty && !layout.active && media.kind==='stage') media=null
    prevParty=layout.active
    if (!media) {sound.score.align(null);return}
    const estimate=offsets.get(media.author)||0
    offset+=Math.abs(estimate-offset)>1000?estimate-offset:(estimate-offset)*.25
    const position=Math.max(0,elapsed())
    const kind=media.kind
    const end=kind==='video'?video.duration:length[kind]
    const playing=media.playing && !(position>=end) && (kind!=='stage'||layout.active)
    if (kind==='video') {
      sound.score.align(null)
      if (playing && video.paused && !video.ended && !document.hidden && video.readyState!==1) pc.playLocal()
      if (!playing && !video.paused) video.pause()
      if (Number.isFinite(video.duration) && Math.abs(position-video.currentTime)>.35 && !video.seeking)
        video.currentTime=Math.min(video.duration,position)
    } else {
      if (!video.paused) video.pause()
      sound.score.align(playing?kind:null,position)
    }
  }
  function request(kind) {
    if (!lab.loaded || !Object.hasOwn(length,kind)) return
    if (!['video','stage'].includes(kind) && media?.playing &&
        (media.kind==='video'&&!video.ended || elapsed()<length[media.kind] && media.kind!=='night')) return
    const resume=media?.kind===kind && elapsed()<(kind==='video'?video.duration:length[kind])
    const value={kind,at:ticker(),playing:!resume || !media.playing,position:resume?Math.max(0,elapsed()):0}
    if (log.commit('garden/stage',value)) {
      media={...value,author:lab.identity.session}
      offset=0
      sync()
    }
  }
  register('garden/stage',{
    read:()=>null,
    valid:(v,_,e)=>v && Object.hasOwn(length,v.kind) && Number.isSafeInteger(v.at) &&
      Math.abs(v.at-e.created_at*1000)<3000 && typeof v.playing==='boolean' &&
      Number.isFinite(v.position) && v.position>=0 && v.position<86400,
    write(v,_,event){
      media=v && {...v,author:event.pubkey}
      if (media) {offset=offsets.get(media.author)||0;sync()}
      else {sound.score?.align(null);video.pause()}
    }
  })
  register('sky',{
    read:()=>null,
    valid:(v,_,e)=>v && typeof v.night==='boolean' && Number.isSafeInteger(v.until) &&
      Math.abs(v.until-e.created_at*1000-900000)<2000,
    write(v,_,e){sky=v && {...v,author:e.pubkey};sync()}
  })
  play.sky=selector(game,()=>{
    const v={night:!home.night.value,until:ticker()+900000}
    if (log.commit('sky',v)) {sky=v;sync()}
  })
  const skyControl=play.sky
  life.add(()=>skyControl.remove())
  life.add(()=>{delete play.sky})
  const stage=sound.toggleStage
  life.add(()=>{
    delete pc.intent
    sound.toggleStage=stage
  })
  sound.toggleStage=()=>{sound.enable();request('stage')}
  pc.intent=()=>request('video')
  function flightClock(){
    const clock=[lab.identity.session,...mesh.peers.keys()].sort()[0]
    if (clock!==lab.identity.session && !offsets.has(clock)) return
    return {clock,offset:Math.round(offsets.get(clock)||0)}
  }
  lab.environment={sync,request,elapsed,flightClock,peerTime:id=>ticker()+(offsets.get(id)||0),
    get sky(){return sky},get media(){return media}}
  const timer=setInterval(sync,350)
  life.add(()=>clearInterval(timer))
  const clocks=setInterval(probe,8000)
  life.add(()=>clearInterval(clocks))
  document.addEventListener('visibilitychange',sync,{signal:life.signal})
  sync()
}
