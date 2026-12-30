import {Vector3} from 'three'
import {payExtension} from '../payments/legacy.js'
import {now} from './identity.js'
import './coin.css'

const amounts=[21,100,210,500,1000,2100,10000]
const wallet=()=>window.alby?.webln??window.webln

export function coinDialog(lab,payments,prepare,launch,showHand){
  const {game,lifecycle:life,identity,mesh}=lab
  const dialog=document.createElement('dialog')
  dialog.id='zap-coin'
  dialog.setAttribute('aria-label','Moneda de La Crypta')
  dialog.innerHTML=`
    <div class="mint">
      <div class="payee">
        <img alt="" hidden referrerpolicy="no-referrer">
        <div><strong></strong><small></small></div>
        <button class="stow" aria-label="Guardar moneda">×</button>
      </div>
      <div class="balance">
        <button class="less" aria-label="Menos sats">−</button>
        <div class="token">
          <div class="die">
            <span class="stamp">LA CRYPTA</span>
            <span class="bitcoin">₿</span>
            <input type="text" inputmode="numeric" autocomplete="off" maxlength="10" value="21" aria-label="Cantidad de sats">
            <span class="unit">SATS</span>
          </div>
          <a class="invoice" hidden aria-label="Abrir factura en tu billetera">
            <img alt="QR de la factura Lightning">
          </a>
        </div>
        <button class="more" aria-label="Más sats">+</button>
      </div>
      <div class="instructions">
        <output role="status"></output>
        <div class="methods">
          <button class="webln">Pagar con Alby</button>
          <button class="scan">Pagar con QR</button>
          <button class="throw" hidden>Lanzar moneda</button>
          <button class="retry" hidden>Reintentar</button>
        </div>
        <button class="discard" hidden>Descartar factura</button>
      </div>
    </div>`
  document.body.append(dialog)
  const find=selector=>dialog.querySelector(selector)
  const coin=find('.token'),input=find('input'),qr=find('.invoice'),photo=find('.payee img')
  const status=find('output'),extension=find('.webln'),scan=find('.scan'),toss=find('.throw')
  const less=find('.less'),more=find('.more'),discard=find('.discard'),retry=find('.retry')
  const button=document.querySelector('#coin-action')
  const grip=new Vector3()
  let current,resumeGame,holding
  const live=op=>current===op&&!op.controller.signal.aborted&&!life.closed
  const connected=op=>mesh.peers.get(op.peer.id)===op.peer&&op.peer.channel?.readyState==='open'
  const wake=()=>{game.viewer.resetView();game.wake()}

  function pose(){
    if(!dialog.open)return
    const box=find('.balance').getBoundingClientRect()
    const size=coin.offsetWidth
    const x=(box.left+box.width/2+size*.33)/innerWidth*2-1
    const y=1-(box.top+size*.93)/innerHeight*2
    const projection=game.camera.projectionMatrix.elements
    grip.set(x*.33/projection[0],y*.33/projection[5],-.33)
    game.camera.localToWorld(grip)
    wake()
  }
  const observer=new ResizeObserver(pose)
  observer.observe(coin)
  window.addEventListener('resize',pose,{signal:life.signal})
  function reset(){
    if(current){
      current.controller.abort()
      clearTimeout(current.timer)
    }
    current=null
    button.textContent='4 · Zap'
    qr.removeAttribute('href')
    qr.firstElementChild.removeAttribute('src')
  }
  function hide(){
    holding=null
    showHand(false)
    dialog.close()
    if(!life.closed)resumeGame?.()
    resumeGame=null
    wake()
  }
  function stow(){
    if(!current?.bill||current.expired)reset()
    hide()
  }
  function reveal(){
    resumeGame=game.state.pauseForDialog()
    holding={kind:'coin',start:performance.now(),grip}
    showHand(true)
    dialog.showModal()
    pose()
  }
  life.add(()=>{
    reset()
    observer.disconnect()
    dialog.close()
    dialog.remove()
  })
  function display(op,phase,text){
    if(!live(op))return
    op.phase=phase
    dialog.dataset.phase=phase
    const editing=phase==='edit',paid=phase==='paid',waiting=phase==='waiting'
    input.readOnly=!editing
    less.hidden=more.hidden=!editing
    extension.hidden=!(editing||waiting)||!wallet()?.sendPayment
    extension.textContent=window.alby?.webln?'Pagar con Alby':'Pagar con WebLN'
    scan.hidden=!editing
    qr.hidden=!waiting
    find('.die').hidden=waiting
    retry.hidden=phase!=='error'
    toss.hidden=!paid
    discard.hidden=!waiting
    status.textContent=text
    if(op.bill)button.textContent=paid?'4 · Lanzar':'4 · Ver zap'
    if(dialog.open)pose()
  }
  function confirmPayment(op){
    if(!live(op)||op.paid)return
    op.paid=true
    clearTimeout(op.timer)
    game.sound.coffee('paid')
    display(op,'paid',connected(op)?'Pago confirmado · '+op.sats.toLocaleString('es-AR')+' sats':
      'Pago confirmado · Se desconectó. Lanzala al cielo.')
    if(!dialog.open)lab.gestures.show('Pago confirmado · 4 para lanzar la moneda.',4200)
  }
  function waiting(op,message){
    display(op,'waiting',message||'Escaneá o tocá el QR · '+op.sats.toLocaleString('es-AR')+' sats')
  }
  async function pay(op){
    if(!live(op)||op.paid||op.expired||op.paying)return
    op.paying=true
    display(op,'paying','Confirmá el pago en tu extensión.')
    try{
      const proof=await payExtension(op.bill,wallet(),()=>live(op)&&!op.paid&&!op.expired&&dialog.open)
      if(proof)confirmPayment(op)
      else if(live(op)&&!op.paid&&!op.expired)waiting(op,'Sin confirmación. Revisá tu billetera antes de reintentar.')
    }catch{
      if(live(op)&&!op.paid&&!op.expired)waiting(op,'Pago sin confirmar. Podés usar el mismo QR.')
    }finally{op.paying=false}
  }
  async function issue(direct){
    const op=current
    if(!op||!dialog.open||op.phase!=='edit')return
    if(!connected(op))return display(op,'error','Se perdió la conexión con esta persona.')
    const sats=Number(input.value)
    if(!/^[0-9]+$/.test(input.value)||!Number.isSafeInteger(sats)||sats<1){
      status.textContent='Ingresá una cantidad entera de sats.'
      input.focus()
      return
    }
    op.sats=sats
    const {signal}=op.controller
    display(op,'signing','Firmá el zap en Nostr.')
    try{
      const [{default:encoder},bill]=await Promise.all([
        import('qrcode'),payments.prepare(op.target,sats,signal)
      ])
      if(!live(op))return
      const url=await encoder.toDataURL(bill.pr.toUpperCase(),{margin:4,scale:7,errorCorrectionLevel:'L'})
      if(!live(op))return
      if(!connected(op))return display(op,'error','Se perdió la conexión con esta persona.')
      qr.firstElementChild.src=url
      qr.href='lightning:'+bill.pr
      op.bill=bill
      payments.watch(op.target,identity.account,bill,signal,()=>confirmPayment(op))
      prepare(op.peer,bill)
      op.timer=setTimeout(()=>{
        if(!live(op)||op.paid)return
        op.expired=true
        display(op,'expired','Factura vencida. Revisá tu billetera antes de generar otra.')
        if(!dialog.open)reset()
      },Math.max(0,Math.min(2147483647,(bill.expires-now())*1000)))
      if(direct)await pay(op)
      else waiting(op)
    }catch(error){
      if(live(op)&&!op.bill)display(op,'edit',error.message||'No se pudo preparar la factura.')
    }
  }
  function change(direction){
    if(current?.phase!=='edit')return
    const value=Number(input.value)
    const next=direction>0?amounts.find(n=>n>value):amounts.findLast(n=>n<value)
    if(next)input.value=String(next)
    fit()
  }
  function fit(){
    input.style.setProperty('--digits',Math.max(4,input.value.length))
  }
  function throwCoin(){
    const op=current
    if(!op?.paid||!dialog.open)return
    reset()
    hide()
    launch(op.peer,op.bill)
  }
  async function load(op){
    display(op,'loading','Buscando dirección Lightning…')
    try{
      const target=await payments.destination(op.peer.account,op.controller.signal)
      if(!live(op))return
      if(!connected(op))return display(op,'error','Se perdió la conexión con esta persona.')
      op.target=target
      const {person}=target
      find('strong').textContent=person.name
      find('small').textContent=person.address+' · '+person.key.slice(0,8)
      if(person.picture){photo.src=person.picture;photo.hidden=false}
      display(op,'edit','Zap público · Tocá el monto para editarlo')
    }catch(error){
      if(live(op))display(op,'error',error.message||'No se pudo consultar la billetera.')
    }
  }
  function open(peer){
    current={peer,controller:new AbortController()}
    input.value='21'
    fit()
    photo.hidden=true
    photo.removeAttribute('src')
    find('strong').textContent=peer.name
    find('small').textContent=peer.account.slice(0,12)+'…'
    load(current)
    reveal()
  }
  function left(peer){
    if(current?.peer!==peer)return
    if(current.paid)display(current,'paid','Pago confirmado · Se desconectó. Lanzala al cielo.')
    else if(!current.bill){
      reset()
      hide()
      lab.gestures.show('La persona se desconectó.',2400)
    }
  }
  photo.onerror=()=>{photo.hidden=true}
  retry.onclick=()=>load(current)
  input.onfocus=()=>{if(!input.readOnly)input.select()}
  input.oninput=fit
  less.onclick=()=>change(-1)
  more.onclick=()=>change(1)
  dialog.onwheel=e=>{
    if(!e.deltaY||current?.phase!=='edit'||e.ctrlKey)return
    e.preventDefault()
    change(-Math.sign(e.deltaY))
  }
  let start
  coin.onpointerdown=e=>{start=e.clientY}
  coin.onpointerup=e=>{
    if(Math.abs(start-e.clientY)>24)change(Math.sign(start-e.clientY))
  }
  coin.oncontextmenu=e=>{
    e.preventDefault()
    if(current?.phase==='edit'){input.focus();input.select()}
  }
  coin.onclick=()=>{if(current?.paid)throwCoin()}
  toss.onclick=throwCoin
  scan.onclick=()=>issue(false)
  extension.onclick=()=>current?.bill?pay(current):issue(true)
  find('.stow').onclick=stow
  discard.onclick=()=>{
    if(current?.phase!=='waiting')return
    reset()
    hide()
  }
  dialog.oncancel=e=>{e.preventDefault();stow()}
  dialog.onkeydown=e=>{
    e.stopPropagation()
    if(e.target===input&&!input.readOnly)return
    if(e.code==='Digit3')stow()
    if(e.code==='ArrowUp'||e.code==='ArrowDown')change(e.code==='ArrowUp'?1:-1)
  }
  return {open,left,get hold(){return holding},resume(){
    if(!current)return false
    reveal()
    return true
  }}
}
