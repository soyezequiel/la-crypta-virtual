import {verifyEvent} from 'nostr-tools/pure'
import {kinds,now,validGrant,readProfile} from './identity.js'
import {relayInterval} from './motion.js'

// Advertise full-band mono speech in the description sent to the other
// browser. Keep its negotiated payload number, FEC and transport settings.
function voiceDescription({type,sdp},shortFrames) {
  const opus = /^a=rtpmap:(\d+) opus\/48000/im.exec(sdp)
  if (!opus) return {type,sdp}
  const prefix = 'a=fmtp:'+opus[1]+' '
  const lines = sdp.split('\r\n')
  const index = lines.findIndex(line=>line.startsWith(prefix))
  if (index>=0) {
    const params = lines[index].slice(prefix.length).split(';')
      .filter(option=>!/^\s*maxaveragebitrate=/i.test(option))
    params.push('maxaveragebitrate=64000')
    lines[index] = prefix+params.join(';')
  } else {
    const mapping = lines.findIndex(line=>line.startsWith(opus[0]))
    lines.splice(mapping+1,0,prefix+'maxaveragebitrate=64000')
  }
  // A 10 ms frame doubles the packet rate on every incoming stream.
  // Keep the browser default for new links once the room gets busy.
  const audio=lines.findIndex(line=>line.startsWith('m=audio '))
  if (shortFrames && audio>=0) {
    let i=audio+1
    while (lines[i] && !/^(m=|a=ptime:)/.test(lines[i])) i++
    lines.splice(i,lines[i]?.startsWith('a=ptime:')?1:0,'a=ptime:10')
  }
  return {type,sdp:lines.join('\r\n')}
}

export function mesh(lab, handlers) {
  const {topic,identity,relays,lifecycle} = lab
  const {run}=lifecycle
  const self = identity.session
  const peers = new Map(), sockets = new Map(), seen = new Set()
  const timers = new Set()
  let stopped = false
  const send = (ws,...message) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 1e6) ws.send(JSON.stringify(message))
  }
  function publish(event) {
    for (const ws of sockets.values()) send(ws,'EVENT',event)
  }
  function announce(leave=false) {
    if (stopped && !leave || now() >= identity.until) return
    publish(identity.sign(kinds.presence,{grant:identity.grant,name:lab.profile.name,leave,stamp:Date.now()}))
  }
  function direct(id,message) {
    if (stopped || now() >= identity.until) return
    publish(identity.sign(kinds.direct,{to:id,body:identity.seal(id,message),grant:identity.grant}))
  }
  function closeRound(peer) {
    const {pc,channel,motion,stream}=peer
    if (!pc) return
    peer.pc=peer.channel=peer.motion=peer.sender=peer.stream=null
    peer.switching=false
    peer.finishIce?.()
    pc.ontrack=pc.onconnectionstatechange=null
    for (const data of [channel,motion]) if (data) {
      data.onopen=data.onclose=data.onmessage=null
      run(()=>data.close())
    }
    run(()=>pc.close())
    if (stream) for (const track of stream.getTracks()) run(()=>track.stop())
  }
  function drop(peer,reason='leave') {
    if (peers.get(peer.id)!==peer) return
    peers.delete(peer.id)
    clearTimeout(peer.relayTimer)
    lab.lastDisconnect={reason,age:Date.now()-peer.last,state:peer.pc?.connectionState}
    closeRound(peer)
    handlers.left?.(peer)
  }
  function deliver(peer,message) {
    if (peers.get(peer.id) !== peer || !message || typeof message !== 'object') return
    peer.last = Date.now()
    if (message.type === 'leave') return drop(peer)
    if (message.type !== 'ping') handlers.data(peer,message)
  }
  // Coalesce updates while WebRTC is unavailable, including the final pose
  // when walking stops. Never queue a separate timer for each packet.
  function relayPose(peer) {
    peer.relayTimer=null
    const fallback=peer.latestPose
    peer.latestPose=null
    if (stopped || !peer.limited || peer.channel?.readyState==='open') return
    peer.fallback=Date.now()
    direct(peer.id,{fallback,colors:lab.appearance?.packet})
  }
  // True only when the local data channel accepted the packet. No remote ACK.
  function transmit(peer,message,fast=false) {
    const channel = fast && (message.type!=='pose' || peer.motion?.readyState==='open') ? peer.motion : peer.channel
    if (channel?.readyState === 'open') {
      if (channel.bufferedAmount < (fast?32768:524288)) {
        channel.send(JSON.stringify(message))
        return true
      }
    } else if (message.type==='pose' && peer.limited) {
      peer.latestPose=message
      if (!peer.relayTimer) {
        const wait=peer.fallback+relayInterval-Date.now()
        if (wait<=0) relayPose(peer)
        else peer.relayTimer=setTimeout(()=>relayPose(peer),wait)
      }
    }
    return false
  }
  function broadcast(message,fast=false) {
    for (const peer of peers.values()) transmit(peer,message,fast)
  }
  async function describe(peer,offer) {
    const pc = peer.pc
    const description=offer ? await pc.createOffer() : await pc.createAnswer()
    if (peer.pc!==pc) return
    await pc.setLocalDescription(description)
    if (peer.pc!==pc) return
    if (pc.iceGatheringState !== 'complete') await new Promise(resolve=>{
      const finish = () => {
        peer.finishIce=null
        clearTimeout(timeout)
        pc.removeEventListener('icegatheringstatechange',change)
        resolve()
      }
      const change = () => { if (pc.iceGatheringState === 'complete') finish() }
      peer.finishIce=finish
      const timeout = setTimeout(finish,3500)
      pc.addEventListener('icegatheringstatechange',change)
    })
    if (peer.pc === pc && peers.has(peer.id) && pc.localDescription) {
      direct(peer.id,{description:voiceDescription(pc.localDescription,peers.size<=4),round:peer.round,hello:lab.profile.name})
    }
  }
  function dial(peer,round=crypto.randomUUID()) {
    const hadStream=!!peer.stream
    closeRound(peer)
    if (hadStream) handlers.track?.(peer)
    peer.round = round
    peer.started = Date.now()
    const pc = new RTCPeerConnection({iceServers:lab.iceServers ?? []})
    peer.pc = pc
    if (self < peer.id) peer.sender = pc.addTransceiver('audio',{direction:'sendrecv'}).sender
    pc.ontrack = event => {
      if (pc !== peer.pc) return
      const receiver=event.receiver
      try {
        if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget=0
        else if ('playoutDelayHint' in receiver) receiver.playoutDelayHint=0
      } catch { /* The browser can retain its adaptive buffer. */ }
      peer.stream = new MediaStream([event.track])
      handlers.track?.(peer)
    }
    peer.channel = pc.createDataChannel('events',{negotiated:true,id:0})
    peer.motion = pc.createDataChannel('motion',{negotiated:true,id:2,ordered:false,maxRetransmits:0})
    for (const channel of [peer.channel,peer.motion]) {
      channel.onmessage = e => {
        if (pc !== peer.pc || typeof e.data !== 'string' || e.data.length > 65536) return
        let message
        try { message = JSON.parse(e.data) } catch { return }
        deliver(peer,message)
      }
    }
    peer.channel.onopen = () => {
      if (pc !== peer.pc || stopped) return
      peer.limited = false
      peer.last = Date.now()
      handlers.ready?.(peer)
    }
    peer.channel.onclose = () => {
      if (pc !== peer.pc || !peers.has(peer.id)) return
      peer.limited = true
      handlers.status?.()
    }
    pc.onconnectionstatechange = () => {
      if (pc !== peer.pc || !peers.has(peer.id)) return
      if (['failed','disconnected','closed'].includes(pc.connectionState)) {
        peer.limited = true
        handlers.status?.()
      }
    }
    return pc
  }
  function offer(peer) {
    const pc=dial(peer)
    describe(peer,true).catch(()=>{if (peer.pc===pc) peer.limited=true})
  }
  function discover(event,data) {
    const id = event.pubkey
    const grant = validGrant(data.grant,topic)
    if (!grant || grant.session !== id || handlers.blocked?.(data.grant.pubkey)) return
    let peer = peers.get(id)
    if (!peer) {
      if (data.leave || peers.size >= 32) return
      peer = {id,account:data.grant.pubkey,until:grant.until,started:Date.now(),last:Date.now(),
        name:id.slice(0,10),fallback:0,limited:false}
      peers.set(id,peer)
      // A direct reply introduces someone already in the house.
      handlers.joined?.(peer,event.kind===kinds.presence)
      for (const ws of sockets.values()) queryProfile(ws,peer.account)
      // The higher ID answers presence so a late subscriber can make its offer.
      if (self > id && event.kind === kinds.presence) direct(id,{hello:lab.profile.name})
      if (self < id) offer(peer)
    }
    if (peer.account !== data.grant.pubkey) return
    peer.last = Date.now()
    if (data.leave) return drop(peer)
    if (!peer.profileAt && typeof data.name === 'string') peer.name = data.name.slice(0,32)
    return peer
  }
  async function receive(event,url) {
    if (event?.kind === 0) {
      const profile = readProfile(event)
      if (!profile) return
      for (const member of [lab.profile,...peers.values()]) {
        if (member.account === event.pubkey && !(member.profileAt >= event.created_at))
          Object.assign(member,profile,{profileAt:event.created_at})
      }
      handlers.status?.()
      return
    }
    if (!event || event.tags?.[0]?.[1] !== topic) return
    if ([kinds.admin,kinds.change,kinds.snapshot].includes(event.kind)) {
      handlers.event?.(event,url)
      return
    }
    if (![kinds.direct,kinds.presence].includes(event.kind) ||
        event.pubkey === self || seen.has(event.id) || Math.abs(event.created_at-now())>45) return
    const data = JSON.parse(event.content)
    if (event.kind === kinds.direct && data.to !== self) return
    if (!verifyEvent(event)) return
    seen.add(event.id)
    if (seen.size > 1024) seen.delete(seen.values().next().value)
    const peer = discover(event,data)
    if (!peer || event.kind !== kinds.direct) return
    const {description,round,fallback,hello,colors} = identity.open(peer.id,data.body)
    if (typeof hello === 'string' && !peer.profileAt) peer.name = hello.slice(0,32)
    if (fallback?.type === 'pose') {
      if (peer.channel?.readyState!=='open' && colors?.type==='colors') deliver(peer,colors)
      return deliver(peer,{...fallback,relayed:true})
    }
    if (description?.type === 'offer' && peer.id < self && round !== peer.round) {
      const pc = dial(peer,round)
      await pc.setRemoteDescription(description)
      if (peer.pc !== pc) return
      const voice = pc.getTransceivers().find(t=>t.receiver.track.kind === 'audio')
      voice.direction = 'sendrecv'
      peer.sender = voice.sender
      await describe(peer,false)
    } else if (description?.type === 'answer' && peer.id > self && round === peer.round) {
      await peer.pc.setRemoteDescription(description)
    }
  }
  function queryProfile(ws,key) {
    send(ws,'REQ','profile-'+key.slice(0,12),{authors:[key],kinds:[0],limit:1})
  }
  let recoveryId=0
  function recover(ids) {
    const sub='recover-'+ ++recoveryId
    for (const ws of sockets.values()) {
      if (!ws.caughtUp) continue
      if (ws.recovery) send(ws,'CLOSE',ws.recovery)
      ws.recovery=sub
      send(ws,'REQ',sub,{ids,kinds:[kinds.change],'#t':[topic]})
    }
  }
  function connect(url,retry=1000) {
    if (stopped) return
    const ws = new WebSocket(url)
    sockets.set(url,ws)
    ws.onopen = () => {
      if (stopped) return
      retry = 1000
      // Busy rooms can reach the relay's history limit. Read assignments and
      // other administrative decisions in a separate subscription.
      send(ws,'REQ','admin',{'#t':[topic],kinds:[kinds.admin]})
      send(ws,'REQ','house',{'#t':[topic],kinds:[kinds.change,kinds.snapshot]})
      send(ws,'REQ','live',{'#t':[topic],kinds:[kinds.presence,kinds.direct],limit:0})
      if(lab.ideaInbox)send(ws,'REQ','ideas',lab.ideaInbox.filter)
      queryProfile(ws,identity.account)
      for (const peer of peers.values()) queryProfile(ws,peer.account)
      announce()
    }
    ws.onmessage = ({data}) => {
      if (stopped || typeof data !== 'string' || data.length > 524288) return
      try {
        const [type,id,event] = JSON.parse(data)
        if (type === 'EVENT' && id==='ideas') lab.ideaInbox?.receive(event)
        else if (type === 'EVENT') receive(event,url).catch(()=>{})
        if (type === 'EOSE' && (id === 'house' || id === 'admin')) {
          if (id === 'house') ws.houseRead=true
          else ws.adminRead=true
          if (ws.houseRead && ws.adminRead) {
            ws.caughtUp=true
            handlers.synced?.(url)
          }
        }
        if ((type==='EOSE'||type==='CLOSED') && id===ws.recovery) {
          if (type==='EOSE') send(ws,'CLOSE',id)
          ws.recovery=null
        }
        if (type === 'OK') handlers.ack?.(id,event,url,ws)
      } catch { /* Ignore malformed frames. */ }
    }
    ws.onclose = () => {
      sockets.delete(url)
      if (stopped) return
      handlers.status?.()
      const timer = setTimeout(()=>{
        timers.delete(timer)
        connect(url,Math.min(30000,retry*2))
      },retry)
      timers.add(timer)
    }
  }
  let ticks=0,heartbeat
  function close() {
    if (stopped) return
    stopped=true
    run(()=>broadcast({type:'leave'}))
    run(()=>announce(true))
    clearInterval(heartbeat)
    for (const timer of timers) clearTimeout(timer)
    timers.clear()
    for (const peer of peers.values()) run(()=>drop(peer))
    for (const ws of sockets.values()) {
      ws.onopen=ws.onmessage=ws.onclose=null
      run(()=>ws.close())
    }
    sockets.clear()
    seen.clear()
  }
  const network={peers,sockets,broadcast,transmit,publish,recover,drop,announce,close}
  lifecycle.add(()=>network.close())
  lab.profile.account = identity.account
  for (const url of relays) connect(url)
  heartbeat = setInterval(()=>{
    if (++ticks%4 === 0) announce()
    for (const peer of peers.values()) {
      const expired = now() >= peer.until || handlers.blocked?.(peer.account)
      const connected = peer.pc?.connectionState==='connected' && peer.channel?.readyState==='open'
      if (!connected && Date.now()-peer.last > 35000 || expired) {
        drop(peer,expired?'expired':'timeout')
        continue
      }
      if (peer.channel?.readyState === 'open' && !peer.limited) {
        transmit(peer,{type:'ping'})
      } else if (Date.now()-peer.started > 6000) {
        peer.limited = true
        if (self < peer.id && Date.now()-peer.started > 14000) {
          offer(peer)
        }
      }
    }
    handlers.status?.()
  },3000)
  return network
}
