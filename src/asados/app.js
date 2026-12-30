import QRCode from 'qrcode'
import {invoice} from '../payments/legacy.js'
import {accountSigner} from '../ideas/sign.js'
import {relays} from '../ideas/network.js'
import {now,signAsAccount} from '../multiplayer/identity.js'
import {date,hosts,kinds,reference,request} from './events.js'
import {feed,recipient} from './feed.js'
import {localBooking,validBooking,newBooking,remember,parseTicket,recover,sendTicket,ticketUrl,verifyTicket} from './tickets.js'
import '../multiplayer/visit.css'
import './asados.css'

const root=document.querySelector('#asados')
const controller=new AbortController()
const {signal}=controller
const params=new URLSearchParams(location.search)
const embedded=window.parent!==window&&params.has('patio')
const tickets=location.pathname.endsWith('/entradas.html')
let management=params.has('gestion')
let selected=params.get('id')
let account,mode,proof,busy=false,online=false,failed=false,shows=[]
const attemptedMessages=new Set()
const currency=new Intl.NumberFormat('es-AR')
const amount=show=>currency.format(show.price)+' sats'
const when=show=>date.format(show.time*1000)
const name=item=>item.key?'Nostr · '+item.key.slice(0,12):'Invitado · '+item.reference.slice(0,8)
const address=id=>new URL('asados.html?id='+id,location.href).href

function node(tag,text,style){
  const element=document.createElement(tag)
  if(text)element.textContent=text
  if(style)element.className=style
  return element
}
function link(label,url,style){
  const a=node('a',label,style)
  a.href=url
  return a
}
function button(label,handler,style){
  const control=node('button',label,style)
  control.type='button'
  control.onclick=()=>run(handler)
  return control
}
function actions(...children){
  const row=node('div','','actions')
  row.append(...children)
  return row
}
document.body.classList.toggle('patio',embedded)
const header=node('header'),brand=link('la crypta','./','brand')
const logo=new Image(33,33)
logo.src='./arch.svg'
logo.alt=''
brand.prepend(logo)
const nav=node('nav')
nav.append(link('Asados','./asados.html',!management&&!tickets?'current':''),
  link('Mis entradas','./entradas.html',tickets?'current':''),link('Gestión','./asados.html?gestion',management?'current':''))
header.append(brand,nav)
const title=node('h1'),status=node('span','','status'),body=node('section'),notice=node('output')
notice.setAttribute('role','status')
const hero=node('div','','hero')
hero.append(status,title)
root.append(header,hero,notice,body)
if(embedded){
  header.replaceChildren(button('← Asados',()=>{management=false;selected=null;draw()}),
    button('Gestión',()=>{management=true;selected=null;draw()}),
    button('Cerrar ×',()=>parent.postMessage('cerrar-asados',location.origin)))
  document.addEventListener('keydown',e=>{if(e.key==='Escape')parent.postMessage('cerrar-asados',location.origin)})
}
if(tickets&&location.hash){
  try{
    proof=parseTicket(location.hash)
    selected=proof.id
  }catch(error){notice.textContent=error.message}
}

const network=feed(signal,(list,ready,disconnected)=>{
  shows=list
  online=ready
  failed=disconnected
  if(!busy)draw()
})
window.addEventListener('pagehide',()=>controller.abort(),{once:true})
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
window.addEventListener('storage',()=>{if(!busy)draw()})
function signer(kind){
  return accountSigner(mode,account,kind,signal,'La Crypta · Asados')
}
function sign(template){
  return signAsAccount(signer(template.kind),template,account)
}
async function run(handler){
  if(busy)return
  busy=true
  notice.textContent=''
  body.inert=true
  try{await handler()}
  catch(error){
    notice.textContent=error.name==='AbortError'?'Operación cancelada.':error.message||'No se pudo completar la operación.'
  }finally{
    busy=false
    body.inert=false
    draw()
  }
}

function login(callback){
  async function connect(method){
    mode=method
    const login=await sign({kind:28755,created_at:now(),content:'Acceder a los asados de La Crypta',
      tags:[['origin',location.origin],['challenge',crypto.randomUUID()]]})
    if(management&&!hosts.includes(login.pubkey))throw Error('Solo Gorila y Naranja pueden gestionar los asados.')
    account=login.pubkey
    await callback?.()
  }
  return actions(button('Usar extensión Nostr',()=>connect('extension'),'primary'),
    button('Conectar otra app',()=>connect('byPhone')),button('Entrar con nsec',()=>connect('nsec')))
}

const form=node('form')
form.innerHTML=`<h2>Crear asado</h2>
  <label>Fecha<input type="date" required name="day"></label>
  <label>Hora de Buenos Aires<input type="time" required name="hour" value="21:00"></label>
  <label class="place">Lugar<input name="place" value="La Crypta" required maxlength="100"></label>
  <label>Precio por persona (sats)<input type="number" inputmode="numeric" min="1" step="1" required name="price"></label>
  <label>Cupo máximo<input type="number" inputmode="numeric" min="1" step="1" required name="capacity"></label>
  <button class="primary" type="submit">Publicar asado</button>`
let draft
form.onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form))
  run(async()=>{
    const time=Date.parse(data.day+'T'+data.hour+':00-03:00')/1000
    if(!(time>now()))throw Error('Elegí una fecha y hora futuras.')
    if(!data.place.trim())throw Error('Ingresá un lugar.')
    if(!network.ready())throw Error('Esperá la conexión con Nostr para publicar.')
    const min=Math.ceil(network.info.minSendable/1000),max=Math.floor(network.info.maxSendable/1000)
    if(Number(data.price)<min||Number(data.price)>max)throw Error('El precio debe estar entre '+min+' y '+max+' sats.')
    const event=request(kinds.asado,{time,place:data.place.trim(),price:Number(data.price),capacity:Number(data.capacity)})
    if(draft?.content!==event.content||draft.pubkey!==account)draft=await sign(event)
    await network.publish(draft)
    selected=draft.id
    draft=null
    form.reset()
    shows=network.list()
    notice.textContent='Asado publicado. Ya podés compartir el enlace.'
  })
}

function copy(value,label='Copiar enlace'){
  return button(label,async()=>{
    try{
      await navigator.clipboard.writeText(value)
      notice.textContent='Enlace copiado.'
    }catch{window.prompt('Copiá este enlace',value)}
  })
}
function qr(value,alt){
  const image=node('img','','qr')
  image.alt=alt
  QRCode.toDataURL(value,{scale:8,margin:4}).then(url=>image.src=url)
  return image
}
function renderTicket(row,show,item,url){
  const image=qr(url,'QR de ingreso al asado')
  const save=link('Descargar entrada','#','button primary')
  save.download='asado-'+show.id.slice(0,8)+'.png'
  save.onclick=()=>{save.href=image.src}
  const buttons=actions(save,copy(url,'Copiar enlace privado'))
  if(!tickets){
    const access=link('Mis entradas',url,'button')
    if(embedded){access.target='_blank';access.rel='noopener'}
    buttons.append(access)
  }
  if(account&&item.key===account&&mode==='extension')buttons.append(button('Enviarme el QR',async()=>{
    await sendTicket(show,url,account,signal)
    notice.textContent='Enlace al QR enviado por mensaje privado.'
  }))
  row.append(node('h3',show.arrived.has(item.payment)?'Ingreso registrado':'Entrada confirmada'),image,buttons)
  if(!item.key)row.append(node('p','Guardá el QR o el enlace privado. Cualquiera que tenga una copia puede usar la entrada.'))
}
let buying
async function buy(id,guest){
  const show=network.list().find(item=>item.id===id)
  if(!network.ready()||!show?.open)throw Error('No hay lugares disponibles en este momento.')
  const buyer=guest?null:account
  const booking=localBooking(id,buyer)||newBooking(id,buyer)
  const ref=reference(booking.secret)
  if([...show.paid.values()].some(item=>item.reference===ref||!guest&&item.key===account))
    throw Error('Ya tenés una entrada para este asado.')
  if(show.pending.has(booking.payment))return
  const payer=guest?null:{signEvent:event=>sign(event)}
  notice.textContent='Comprobando disponibilidad…'
  const bill=await invoice(recipient,show.price,payer,false,null,{event:id,reference:ref,relays,info:network.info,account:guest?null:account,signal})
  await network.reserve(id,bill,ref)
  remember(id,{secret:booking.secret,account:guest?null:account,payment:bill.payment,pr:bill.pr,expires:bill.expires})
  buying=null
  notice.textContent=''
}

function purchase(row,show,booking){
  if(!online||show.full||show.past)return
  if(validBooking(booking,show,account)){
    const bill=booking.pr
    const wallet=link('Abrir billetera','lightning:'+bill,'button primary')
    const recovery=ticketUrl(show.id,booking.secret)
    const transfer=node('details')
    transfer.append(node('summary','Pasar al celular'),node('p','Escaneá con la cámara para abrir tu reserva.'),
      qr(recovery,'QR de recuperación de la reserva'))
    row.append(node('h3','Esperando pago · '+amount(show)),qr(bill.toUpperCase(),'QR de pago Lightning'),
      actions(wallet,copy(recovery,'Copiar enlace privado')),transfer,
      node('p','Tu lugar está reservado hasta las '+new Date(booking.expires*1000).toLocaleTimeString('es-AR')+'.'))
    return
  }
  if(!show.open)return
  if(buying!==show.id){
    row.append(button(embedded?'Me anoto':'Comprar entrada',()=>{buying=show.id},'primary'))
    return
  }
  if(account)row.append(button('Pagar con mi cuenta · '+amount(show),()=>buy(show.id,false),'primary'))
  else row.append(button('Continuar como invitado',()=>buy(show.id,true),'primary'),
    node('h3','O entrá con Nostr'),login(()=>buy(show.id,false)))
}

function manage(row,show){
  const list=node('div','','roster')
  list.append(node('h3','Comandas · '+show.arrived.size+' presentes'))
  for(const item of [...show.paid.values(),...show.overflow]){
    const line=node('div','','person')
    const time=show.arrived.get(item.payment)
    const text=time?'Ingresó '+new Date(time*1000).toLocaleTimeString('es-AR'):
      show.paid.has(item.payment)?'Pagado':'Revisar pago excedente'
    const person=node('span',name(item))
    person.title=item.key||item.reference
    line.append(person,node('strong',text))
    list.append(line)
  }
  row.append(actions(copy(address(show.id),'Copiar enlace de compra'),
    button('Escanear entrada',()=>scan(show.id))),list)
}

function scan(id){
  const dialog=node('dialog'),video=node('video'),result=node('p','Apuntá al QR de ingreso.')
  video.muted=true
  video.playsInline=true
  const field=node('input')
  field.placeholder='O pegá el enlace de entrada'
  const close=button('Cerrar',()=>dialog.close())
  const check=button('Verificar',()=>verify(field.value))
  const register=button('Registrar ingreso',async()=>{
    const {item}=lookup(field.value)
    await network.publish(await sign(request(kinds.entry,{event:id,payment:item.payment})))
    shows=network.list()
    dialog.close()
    notice.textContent='Ingreso registrado.'
  },'primary')
  register.hidden=true
  dialog.append(video,field,result,actions(check,register,close))
  document.body.append(dialog)
  let timer
  dialog.onclose=()=>{
    clearTimeout(timer)
    video.srcObject?.getTracks().forEach(track=>track.stop())
    dialog.remove()
  }
  dialog.showModal()
  function lookup(text){
    if(!network.ready())throw Error('Esperá a que se actualice la lista.')
    const show=network.list().find(event=>event.id===id)
    const item=verifyTicket(show,parseTicket(text))
    if(!item)throw Error('Reserva desconocida o pago sin confirmar.')
    const at=show.arrived.get(item.payment)
    if(at)throw Error('Ya ingresó a las '+new Date(at*1000).toLocaleTimeString('es-AR'))
    return {show,item}
  }
  field.oninput=()=>{register.hidden=true}
  function verify(text){
    field.value=text
    register.hidden=true
    try{
      const {item}=lookup(text)
      result.textContent='Pagado · '+name(item)
      register.hidden=false
    }catch(error){result.textContent=error.message}
  }
  async function start(){
    const {default:read}=await import('jsqr')
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
    if(!dialog.open){stream.getTracks().forEach(track=>track.stop());return}
    video.srcObject=stream
    await video.play()
    const canvas=document.createElement('canvas')
    const context=canvas.getContext('2d',{willReadFrequently:true})
    canvas.width=video.videoWidth
    canvas.height=video.videoHeight
    function frame(){
      if(!dialog.open)return
      context.drawImage(video,0,0)
      const pixels=context.getImageData(0,0,canvas.width,canvas.height)
      const code=read(pixels.data,pixels.width,pixels.height)
      if(code){verify(code.data);return}
      timer=setTimeout(frame,170)
    }
    frame()
  }
  start().catch(()=>{video.hidden=true;result.textContent='Cámara no disponible. Pegá el enlace de la entrada.'})
}

function card(show){
  const booking=localBooking(show.id,account)||localBooking(show.id)
  const token=proof?.id===show.id?proof:booking
  const mine=token&&verifyTicket(show,{...token,id:show.id})
  const other=account&&[...show.paid.values()].find(item=>item.key===account)
  if(tickets&&!booking&&!mine&&!other&&!selected)return
  const row=node('article')
  const summary=node('div','','summary')
  const count=node('strong',show.paid.size+' de '+show.capacity)
  const meter=node('progress')
  meter.max=show.capacity
  meter.value=show.paid.size
  meter.setAttribute('aria-label','Lugares confirmados')
  summary.append(count,meter,node('span',online?show.status:'Actualizando cupo…'))
  row.append(node('h2',when(show)),node('p',show.place+' · '+amount(show)),summary)
  if(management)manage(row,show)
  else if(mine){
    const url=token.secret?ticketUrl(show.id,token.secret):location.href
    renderTicket(row,show,mine,url)
    if(!booking&&token.secret)remember(show.id,{secret:token.secret})
    if(mine.key===account&&mode==='extension'&&!localStorage.getItem('dm.'+mine.payment)&&!attemptedMessages.has(mine.payment)){
      attemptedMessages.add(mine.payment)
      sendTicket(show,url,mine.key,signal).then(()=>{
        localStorage.setItem('dm.'+mine.payment,'sent')
      }).catch(()=>{notice.textContent='Tu entrada está disponible. Podés reintentar el mensaje privado.'})
    }
  }else if(other){
    row.append(button('Mostrar QR',async()=>{
      const url=await recover(show,other,signer(28756))
      location.assign(url)
      if(tickets)location.reload()
    },'primary'))
  }else if(booking&&show.overflow.some(item=>item.reference===reference(booking.secret))){
    row.append(node('p','Pago recibido fuera de cupo. Contactá a la organización para gestionar la devolución.'))
  }else if(tickets){
    row.append(node('p','Todavía no se encontró un pago confirmado para esta reserva.'),
      link('Ver asado',address(show.id),'button'))
  }else purchase(row,show,booking)
  return row
}

function draw(){
  title.textContent=management?'Gestión de asados':tickets?'Mis entradas':selected?'Asado en La Crypta':'Próximos asados'
  status.textContent=online?'Buenos Aires':failed?'Sin conexión · Reintentando…':'Sincronizando con Nostr…'
  const admin=management&&hosts.includes(account)
  if(management&&!admin){
    if(account){account=null;mode=null}
    body.replaceChildren(node('h2','Acceso de Gorila y Naranja'),login())
    return
  }
  const content=[]
  if(admin&&!selected)content.push(form)
  if(tickets&&!account&&!proof)content.push(login())
  if(account)content.push(button('Cerrar sesión',()=>{account=null;mode=null},'logout'))
  if(selected)content.push(embedded?button('← Ver todos',()=>{selected=null}):
    link('← Ver todos',management?'?gestion':tickets?'./entradas.html':'./asados.html'))
  for(const show of shows){
    if(selected?show.id!==selected:show.past&&!management&&!tickets)continue
    const item=card(show)
    if(item)content.push(item)
  }
  if(!content.some(element=>element.tagName==='ARTICLE')){
    const empty=!online?'Buscando asados…':selected?'No encontramos este asado.':
      tickets?'No encontramos entradas en este dispositivo.':'Todavía no hay asados publicados.'
    content.push(node('p',empty,'empty'))
  }
  // Updating the inventory must not discard an organizer’s in-progress draft.
  if(form.isConnected&&content.includes(form)){
    for(const child of [...body.children])if(child!==form)child.remove()
    body.append(...content.slice(1))
  }else body.replaceChildren(...content)
}
draw()
