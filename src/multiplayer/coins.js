import {Vector3} from 'three'
import {isKey,now} from './identity.js'
import {coinFlights} from './coin-flight.js'
import {coinPayments} from './coin-payment.js'
import {coinDialog} from './coin-dialog.js'

const connected=peer=>peer?.channel?.readyState==='open'&&!peer.limited

function aimedPeer(lab){
  const {camera,doors,walker}=lab.game
  const eye=camera.position,aim=camera.getWorldDirection(new Vector3())
  const direction=new Vector3()
  let best,score=.91
  for(const peer of lab.mesh.peers.values()){
    const p=peer.pose
    if(!connected(peer)||!p||p.fellAt||peer.account===lab.identity.account||
       Math.abs(p.floor-walker.level/25+.4)>.65)continue
    direction.set(p.x-eye.x,p.y-eye.y,p.z-.14-eye.z)
    const distance=direction.length()
    if(distance<.45||distance>3.5||!doors.visible(p,eye.x,eye.y,direction.x,direction.y))continue
    const alignment=direction.normalize().dot(aim)-distance*.006
    if(alignment>score){score=alignment;best=peer}
  }
  return best
}

export function coins(lab){
  const {game,mesh,identity,lifecycle:life,gestures}=lab
  const self=identity.session
  const payments=coinPayments(lab),flights=coinFlights(lab)
  const incoming=new Map(),reports=new Map(),seen=new Set()
  const button=document.createElement('button')
  button.type='button'
  button.textContent='4 · Zap'
  button.id='coin-action'
  document.querySelector('#gestures').append(button)
  life.add(()=>button.remove())
  function send(peer,move,fields){
    if(!connected(peer)||mesh.peers.get(peer.id)!==peer)return false
    try{return mesh.transmit(peer,{type:'gesture',action:'coin',move,...fields})}
    catch{return false}
  }
  function announce(move,peer,id){
    for(const other of mesh.peers.values())send(other,move,{partner:peer.id,id})
  }
  function prepare(peer,bill){
    const {requestId:id,payment,amount,expires}=bill
    send(peer,'prepare',{id,payment,amount,expires})
  }
  function launch(peer,bill){
    if(mesh.peers.get(peer.id)===peer)announce('toss',peer,bill.requestId)
    flights.start(self,peer.id)
    if(bill.amount>=1000000)game.skyShow.zap({payment:bill.payment,sats:bill.amount/1000})
  }
  function showHand(visible){
    for(const other of mesh.peers.values())send(other,visible?'hold':'stow')
  }
  const dialog=coinDialog(lab,payments,prepare,launch,showHand)
  function open(){
    if(!gestures.canStart()||lab.fall)return
    if(lab.ideaMode==='guest')return gestures.show('Entrá con Nostr para enviar un zap.',3000)
    if(game.bottles.carrying)return gestures.show('Dejá lo que tenés en la mano para sacar la moneda.',2600)
    if(dialog.resume())return
    const peer=aimedPeer(lab)
    if(!peer)return gestures.show('Mirá a alguien que esté a menos de tres metros y medio.',2700)
    dialog.open(peer)
  }
  life.add(game.state.interactions.register({id:'coin',intent:'coin',execute:open}))
  button.onclick=()=>game.state.interactions.send('coin','ui')
  window.addEventListener('keydown',e=>{
    if(e.code!=='Digit4'||e.ctrlKey||e.altKey||e.metaKey||e.repeat||
       e.target.closest?.('input,textarea,select,[contenteditable]')||!gestures.canStart())return
    e.preventDefault()
    game.state.interactions.send('coin','keyboard')
  },{signal:life.signal})

  function clear(peer){
    const entry=incoming.get(peer.id)
    if(!entry)return
    clearTimeout(entry.timer)
    entry.controller.abort()
    incoming.delete(peer.id)
  }
  function catchCoin(peer,entry){
    if(!entry.tossed||!entry.item||incoming.get(peer.id)!==entry)return
    clear(peer)
    seen.add(entry.id)
    flights.start(peer.id,self)
    announce('catch',peer,entry.id)
    game.sound.coffee('paid')
    gestures.show(peer.name+' te mandó '+entry.item.sats.toLocaleString('es-AR')+' sats.',4200)
    if(entry.item.sats>=1000)game.skyShow.zap(entry.item)
  }
  async function expect(peer,message){
    const {id,amount,payment,expires}=message
    if(!Number.isSafeInteger(amount)||amount<=0||amount%1000||!isKey(payment)||
       !Number.isSafeInteger(expires)||expires<=now()||lab.ideaMode==='guest')return
    const previous=incoming.get(peer.id)
    if(previous&&(previous.id===id||now()-previous.since<2))return
    clear(peer)
    const controller=new AbortController()
    const entry={id,controller,since:now()}
    incoming.set(peer.id,entry)
    entry.timer=setTimeout(()=>clear(peer),Math.min(14400,expires-now()+90)*1000)
    try{
      const target=await payments.destination(identity.account,controller.signal)
      if(controller.signal.aborted)return
      payments.watch(target,peer.account,{requestId:id,payment,amount},controller.signal,item=>{
        entry.item=item
        catchCoin(peer,entry)
      })
    }catch{
      if(incoming.get(peer.id)===entry)clear(peer)
    }
  }
  function receive(peer,message){
    const {move,id,partner}=message
    if(move==='hold'||move==='stow')return flights.hold(peer.id,move==='hold')
    if(!isKey(id)||seen.has(id))return
    if(move==='prepare')return void expect(peer,message)
    if(move!=='toss'&&move!=='catch')return
    if(partner===self){
      const entry=incoming.get(peer.id)
      if(move==='toss'&&entry?.id===id){
        entry.tossed=true
        catchCoin(peer,entry)
      }
      return
    }
    // A bystander animates only a pair of matching reports. Never expose
    // the amount, invoice or payment proof to spectators.
    const other=mesh.peers.get(partner)
    if(!connected(other)||peer===other)return
    const match=reports.get(partner)
    reports.set(peer.id,{id,move,partner,time:now()})
    if(match?.partner!==peer.id||match.id!==id||match.move===move||now()-match.time>30)return
    seen.add(id)
    reports.delete(partner)
    reports.delete(peer.id)
    if(move==='toss')flights.start(peer.id,partner)
    else flights.start(partner,peer.id)
  }
  lab.coin={
    sample:key=>key===self&&dialog.hold||flights.sample(key),
    frame:flights.frame,receive,
    leave(peer){
      flights.hold(peer.id,false)
      clear(peer)
      reports.delete(peer.id)
      dialog.left(peer)
    }
  }
  life.add(()=>{
    for(const key of incoming.keys())clear({id:key})
    delete lab.coin
  })
}
