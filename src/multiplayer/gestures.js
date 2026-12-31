import {mirrorPlayer} from './mirror-player.js'
import {gestureDuration} from './avatars/capabilities/hands.js'
import './gestures.css'

const connected=p=>p?.channel?.readyState==='open'&&!p.limited
const standing=p=>p&&!p.seat&&!p.fellAt&&!p.crouch&&Math.abs(p.z-p.floor-1.56)<.12
const facing=(p,x,y)=>Math.sin(p.yaw)*x+Math.cos(p.yaw)*y

// Reject a handshake through a door, across floors, or beyond arm's reach.
// The two opposite hands meet on the inviter's right.
export function meeting(a,b,doors){
  if(!standing(a)||!standing(b)||Math.abs(a.floor-b.floor)>.09)return
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  if(d<.62||d>1.08)return
  const nx=dx/d,ny=dy/d
  if(facing(a,nx,ny)<.87||facing(b,-nx,-ny)<.87)return
  if(!doors.visible(a,b.x,b.y,-dx,-dy))return
  // A small offset keeps contact inside a portrait phone's horizontal FOV.
  return {x:(a.x+b.x)/2+.066*ny,y:(a.y+b.y)/2-.066*nx,z:(a.floor+b.floor)/2+1.31,nx:-nx,ny:-ny}
}

export function gestures(lab){
  const {game,mesh,identity,lifecycle:life}=lab
  const {state,walker,camera,doors}=game
  const self=identity.session
  const bar=document.createElement('div')
  bar.id='gestures'
  bar.innerHTML=`<button type="button">1 · Saludar</button>
    <button type="button">2 · Chocar manos</button>
    <button type="button" hidden>3 · Ahora no</button>
    <span hidden role="status"></span>`
  const editor=document.querySelector('#chat-editor')
  editor.after(bar)
  life.add(()=>bar.remove())
  const [wave,five,decline,status]=bar.children
  const busy=()=>!state.active||!(state.immersive?.visible??!document.hidden)||lab.dialog.open||game.pay.active||
    game.mural.active||!editor.hidden
  const active=new Map(),reports=new Map(),lastInvite=new Map()
  let pending,feedback,timer
  const local=()=>({x:camera.position.x,y:camera.position.y,
    z:walker.xrPose?walker.groundEye+walker.lift:camera.position.z,
    yaw:walker.yaw,floor:walker.level/25-.4,crouch:walker.xrPose?walker.xrCrouch:walker.crouch,seat:walker.seated,fellAt:lab.fall})
  const eligible=p=>connected(p)&&mesh.peers.get(p.id)===p&&meeting(local(),p.pose,doors)
  const send=(peer,action,fields={})=>{
    if(!connected(peer))return false
    try{return mesh.transmit(peer,{type:'gesture',action,...fields})}
    catch(e){if(e.name!=='InvalidStateError'&&e.name!=='OperationError')throw e;return false}
  }
  function show(text='',ms=0){
    clearTimeout(feedback)
    status.hidden=!text
    status.textContent=text
    if(ms)feedback=setTimeout(()=>show(),ms)
  }
  function reset(){
    pending=null
    clearInterval(timer)
    five.textContent='2 · Chocar manos'
    decline.hidden=true
    decline.textContent='3 · Ahora no'
    five.disabled=wave.disabled=false
    show()
  }
  function cancel(text){
    if(!pending)return
    const {peer,nonce}=pending
    reset()
    send(peer,'cancel',{nonce})
    if(text)show(text,2200)
  }
  function wait(peer,nonce,incoming){
    pending={peer,nonce,incoming,until:performance.now()+6000}
    wave.disabled=true
    five.disabled=!incoming
    five.textContent=incoming?'2 · Aceptar':'Esperando…'
    decline.hidden=false
    decline.textContent=incoming?'3 · Ahora no':'3 · Cancelar'
    show(incoming?peer.name+' quiere chocar las manos con vos.':'Invitaste a '+peer.name+'.')
    timer=setInterval(()=>{
      if(!pending)return
      if(performance.now()>pending.until)cancel('La invitación venció.')
      else if(busy()||!eligible(peer))cancel('Se canceló el choque de manos.')
    },140)
  }
  function sample(id,now){
    const coin=lab.coin?.sample(id)
    if(coin)return coin
    const gesture=active.get(id)
    if(!gesture)return
    if(gesture.kind==='five'){
      const pose=id===self?local():mesh.peers.get(id)?.pose
      if(!standing(pose)||facing(pose,-gesture.nx,-gesture.ny)<.8||
        Math.hypot(pose.x-gesture.x,pose.y-gesture.y)>.64||Math.abs(pose.z-gesture.z)>.43){
        active.delete(id)
        active.delete(gesture.partner)
        return
      }
    }
    if(now>=gesture.start+gestureDuration[gesture.kind]){
      active.delete(id)
      return
    }
    return gesture
  }
  function wake(){
    game.viewer.resetView()
    game.wake()
  }
  function startPair(a,b,at){
    const point=meeting(a===self?local():mesh.peers.get(a)?.pose,b===self?local():mesh.peers.get(b)?.pose,doors)
    if(!point)return false
    const start=performance.now()+(at-Date.now())
    active.set(a,{kind:'five',left:false,partner:b,start,...point})
    active.set(b,{kind:'five',left:true,partner:a,start,...point,nx:-point.nx,ny:-point.ny})
    wake()
    return true
  }
  function play(peer,nonce,incoming,at){
    reset()
    if(!startPair(incoming?peer.id:self,incoming?self:peer.id,at))return
    show('¡Esos cinco, '+peer.name+'!',1800)
    // Spectators wait for matching reports from both participants. A single
    // peer can never direct another avatar, even with a forged partner ID.
    for(const other of mesh.peers.values())if(other!==peer)
      send(other,'pair',{partner:peer.id,nonce,left:incoming,at})
  }
  function salute(){
    if(busy()||pending||lab.fall||sample(self,performance.now()))return
    active.set(self,{kind:'wave',start:performance.now()})
    let sent=false
    for(const p of mesh.peers.values())if(send(p,'wave',{at:Date.now()}))sent=true
    show(sent?'¡Saludaste!':'Saludaste. Aún no hay nadie conectado.',1800)
    wake()
  }
  function highFive(){
    if(busy()||lab.fall||sample(self,performance.now()))return
    if(pending){
      const {peer,nonce,incoming}=pending
      if(!incoming)return
      if(!eligible(peer)||performance.now()>pending.until)return cancel('Acérquense y mírense de frente.')
      const at=Date.now()+280
      lab.flushPose()
      if(!send(peer,'accept',{nonce,at}))return cancel('Se perdió la conexión.')
      return play(peer,nonce,true,at)
    }
    if(!standing(local()))return show('Ponete de pie para chocar las manos.',2500)
    let target,best=-Infinity
    for(const p of mesh.peers.values()){
      const contact=eligible(p)
      if(!contact)continue
      const score=-facing(local(),contact.nx,contact.ny)
      if(score>best){best=score;target=p}
    }
    if(!target)return show('Pónganse de frente, a un paso de distancia.',3200)
    const nonce=crypto.randomUUID()
    lab.flushPose()
    if(send(target,'invite',{nonce,at:Date.now()}))wait(target,nonce,false)
    else show('Se perdió la conexión.',1900)
  }
  function receive(p,m){
    if(!connected(p)||mesh.peers.get(p.id)!==p)return
    if(m.action==='coin')return lab.coin?.receive(p,m)
    const {action,nonce}=m
    const now=performance.now()
    if(action!=='cancel'&&!Number.isSafeInteger(m.at))return
    // Half a round trip can be fractional. All relayed start times on
    // the data channel use integer milliseconds, even for spectators.
    const delta=action==='cancel'?0:Math.round(m.at-(lab.environment?.peerTime(p.id)??Date.now()))
    if(delta < -1600||delta>600)return
    if(action==='wave'){
      if(!sample(p.id,now)){
        active.set(p.id,{kind:'wave',start:now+Math.min(0,delta)})
        wake()
      }
      return
    }
    if(typeof nonce!=='string'||nonce.length!==36)return
    if(action==='pair'){
      const other=mesh.peers.get(m.partner)
      if(!other||other===p||m.partner===self||typeof m.left!=='boolean'||delta< -600)return
      const match=reports.get(other.id)
      reports.set(p.id,{nonce,partner:other.id,left:m.left,now,start:now+delta})
      if(match?.nonce===nonce&&match.partner===p.id&&match.left!==m.left&&now-match.now<900){
        reports.delete(other.id)
        reports.delete(p.id)
        if(!sample(p.id,now)&&!sample(other.id,now))
          startPair(m.left?other.id:p.id,m.left?p.id:other.id,Date.now()+(delta+match.start-now)/2)
      }
      return
    }
    if(action==='invite'){
      if(now-(lastInvite.get(p.id)??-Infinity)<2000)return
      lastInvite.set(p.id,now)
      if(pending?.peer===p&&!pending.incoming&&p.id<self)reset()
      if(pending||busy()||!eligible(p)||sample(self,now))return send(p,'cancel',{nonce})
      wait(p,nonce,true)
    }else if(pending?.peer===p&&pending.nonce===nonce){
      if(action==='cancel'){
        reset()
        show('Invitación cancelada.',1600)
      }else if(action==='accept'&&!pending.incoming){
        if(busy()||delta< -500||!eligible(p)||now>pending.until)return cancel()
        play(p,nonce,false,Date.now()+delta)
      }
    }
  }
  function leave(p){
    lab.coin?.leave(p)
    if(pending?.peer===p)reset()
    active.delete(p.id)
    for(const [id,g] of active)if(g.partner===p.id)active.delete(id)
    reports.delete(p.id)
    lastInvite.delete(p.id)
  }
  let hands
  function frame(now){
    const flying=lab.coin?.frame(now)
    const action=sample(self,now)
    if(!action||state.immersive||(!state.active&&action.kind!=='coin')||lab.fall){
      if(!hands?.group.visible)return !!flying
      hands.group.visible=false
      hands.hide()
      return true
    }
    hands??=mirrorPlayer(game,camera,game.scene,true)
    hands.group.visible=true
    hands.update(lab,now)
    return true
  }
  lab.gestures={sample,receive,leave,frame,show,canStart:()=>!busy()&&!pending&&!sample(self,performance.now())}
  life.add(()=>hands?.dispose())
  life.add(()=>{
    clearTimeout(feedback)
    clearInterval(timer)
    lab.gestures=null
  })
  const {send:dispatch,group}=state.interactions
  const actions=['wave','highFive','skipFive']
  life.add(group(actions.map((id,i)=>({id,intent:id,execute:[salute,highFive,()=>cancel()][i]}))))
  for(const [i,button] of [wave,five,decline].entries())button.onclick=()=>dispatch(actions[i],'ui')
  window.addEventListener('keydown',event=>{
    const i=['Digit1','Digit2','Digit3'].indexOf(event.code)
    if(i<0||event.repeat||event.ctrlKey||event.altKey||event.metaKey||busy()||
      event.target.closest?.('input,textarea,select,[contenteditable]')||i===2&&!pending)return
    event.preventDefault()
    dispatch(actions[i],'keyboard')
  },{signal:life.signal})
}
