import {contacts} from './contacts'
import './terminal.css'

const extension=()=>window.alby?.webln??window.webln
function avatar(person){
 const img=new Image()
 img.src=person.picture;img.referrerPolicy='no-referrer';img.alt=''
 img.onerror=()=>img.remove()
 return img
}
export function terminal(board,onPaid){
 const panel=document.createElement('dialog')
 panel.id='postnet'
 panel.setAttribute('aria-label','Postnet de La Crypta')
 panel.innerHTML=`<header><strong>la crypta</strong><span>⚡ LIGHTNING</span><button aria-label="Cerrar">×</button></header>
 <section></section><output role="status"></output><footer>POSTNET &nbsp; / &nbsp; CAFETERÍA</footer>`
 document.body.append(panel)
 const section=panel.querySelector('section'),status=panel.querySelector('output')
 let ticket=0,timer,screen,displayed,fromWall=false
 const pending=new Map()
 function waiting(){
  for(const [key,bill] of pending)if(bill.expires*1000+60000<Date.now())pending.delete(key)
  return pending.size>0
 }
 function confirm(item){
  const bill=pending.get(item.payment)
  if(!bill||bill.recipient!==item.recipient||bill.requestId!==item.requestId)return
  pending.delete(item.payment)
  const watching=panel.open&&displayed===bill
  if(watching){reset('paid');panel.close()}
  onPaid(bill.amount/1000,watching,bill)
 }
 function reset(id){
  ticket++
  displayed=null
  screen=id
  clearInterval(timer)
  status.textContent=''
  section.replaceChildren()
  panel.scrollTop=0
  return ticket
 }
 panel.querySelector('header button').onclick=()=>panel.close()
 panel.onclose=()=>reset('')
 function button(label,action,style=''){
  const b=document.createElement('button')
  b.type='button';b.className=style;b.textContent=label;b.onclick=action;section.append(b)
  return b
 }
 function copy(label,value){
  button(label,async()=>{
   try{await navigator.clipboard.writeText(value);status.textContent='Copiado al portapapeles.'}
   catch{
    const field=document.createElement('input')
    field.value=value;field.readOnly=true;status.replaceChildren('Seleccioná y copiá el texto.',field)
    field.focus();field.select()
   }
  },'copy')
 }
 function heading(label,back){
  button('‹  '+label,back,'back')
 }
 function home(){
  reset('pos')
  section.innerHTML='<h2>Enviar un zap</h2><p>Elegí a quién querés apoyar.</p>'
  contacts.forEach((person,i)=>{
   const b=button('',()=>detail(person),'contact')
   b.innerHTML=`<i>${i?'LC':'N'}</i><span>${person.name}<small>${person.role}</small></span><b>›</b>`
   b.querySelector("i").append(avatar(person))
  })
  if(board)button('Ver el top de zaps  ↗',ranking,'secondary')
 }
 function ranking(){
  reset('tv')
  heading('Contactos',home)
  const img=new Image()
  img.alt='Ranking de zaps en el postnet durante los últimos 30 días'
  img.className='board'
  section.append(img)
  refresh()
 }
 function refresh(){
  if(screen==='tv')section.querySelector('img').src=board.toDataURL()
 }
 function identity(person){
  const link=document.createElement('a')
  link.href='https://nostrich.org/p/'+person.profile
  link.target='_blank';link.rel='noopener noreferrer'
  link.textContent=person.name+' ↗'
  link.prepend(avatar(person))
  link.className='profile'
  section.append(link)
  const sub=document.createElement('p')
  sub.textContent=person.role
  section.append(sub)
 }
 function detail(person,amount=210){
  reset('detail')
  heading('Contactos',home)
  identity(person)
  const form=document.createElement('form')
  form.innerHTML=`<label for="sats">Monto en sats</label>
    <input id="sats" type="number" min="1" step="1" required inputmode="numeric">
    <div class="presets"></div>
    <label class="public"><input type="checkbox">Zap público con Nostr</label>
    <p></p><button class="pay">Generar factura y QR</button>`
  section.append(form)
  const input=form.querySelector('#sats'),zap=form.querySelector('[type=checkbox]')
  const signer=window.nostr?.signEvent
  zap.checked=!!signer;zap.disabled=!signer
  const info=form.querySelector('p')
  info.textContent=signer?'Con firma, tu perfil y el monto aparecen en el top. Sin firma, el zap es anónimo.':'Zap anónimo. Para aparecer en el top, conectá una extensión de Nostr.'
  if(extension()?.sendPayment){
   const pay=document.createElement('button')
   pay.type='button';pay.className='pay direct'
   pay.onclick=()=>{if(form.reportValidity())generate(person,input.valueAsNumber,zap.checked?window.nostr:null,true)}
   pay.textContent='⚡ Pagar con Alby / WebLN'
   form.querySelector('.pay').className='alternate'
   info.after(pay)
  }
  function choose(n){
   input.value=n
   for(const b of form.querySelectorAll('.presets button'))b.setAttribute('aria-pressed',String(+b.textContent===+n))
  }
  for(const n of [21,210,1000,2100])form.querySelector('.presets').append(button(String(n),()=>choose(n)))
  choose(amount)
  input.oninput=()=>{for(const b of form.querySelectorAll('.presets button'))b.setAttribute('aria-pressed',String(+b.textContent===input.value))}
  form.onsubmit=e=>{
   e.preventDefault()
   generate(person,input.valueAsNumber,zap.checked?window.nostr:null,false)
  }
  copy('Copiar dirección LN · '+person.address,person.address)
 }
 async function generate(person,sats,signer,direct){
  const id=reset('bill')
  const back=()=>detail(person,sats)
  heading('Cambiar monto',back)
  identity(person)
  status.textContent=signer?'Confirmá la firma en Nostr…':'Solicitando factura…'
  try{
   const [{invoice,payExtension},qr]=await Promise.all([import('./zaps'),import('qrcode')])
   if(id!==ticket)return
   const bill=await invoice(person,sats,signer,fromWall)
   if(id!==ticket)return
   displayed=bill
   pending.set(bill.payment,bill)
   const url=await qr.default.toDataURL(bill.pr.toUpperCase(),{errorCorrectionLevel:'M',margin:4,scale:6})
   if(id!==ticket)return
   const link=document.createElement('a')
   link.href='lightning:'+bill.pr
   link.className='qr'
   const img=new Image()
   img.src=url;img.alt='Escaneá para pagar o tocá para abrir tu billetera'
   link.append(img,document.createTextNode(sats.toLocaleString('es-AR')+' sats · Abrir billetera ↗'))
   section.append(link)
   const payButton=button('⚡ Pagar con Alby / WebLN',pay,'pay')
   payButton.hidden=!extension()?.sendPayment
   async function pay(){
    if(payButton.disabled||!pending.has(bill.payment))return
    payButton.disabled=true
    link.hidden=true
    section.querySelectorAll('.copy').forEach(b=>b.hidden=true)
    status.textContent='Confirmá '+sats.toLocaleString('es-AR')+' sats para '+person.name+' en tu extensión…'
    const current=()=>id===ticket&&panel.open&&pending.has(bill.payment)
    try{
     const valid=await payExtension(bill,extension(),current)
     if(valid){confirm(bill);return}
     if(current())status.textContent='Esperando el recibo. Revisá la billetera antes de volver a pagar.'
    }catch{
     if(!current())return
     status.textContent='Pago cancelado o sin confirmar. Revisá tu billetera antes de reintentar.'
     link.hidden=false
     section.querySelectorAll('.copy').forEach(b=>b.hidden=false)
     payButton.disabled=false
    }
   }
   copy('Copiar factura LN',bill.pr)
   copy('Copiar dirección LN · '+person.address,person.address)
   status.textContent=signer?'Escaneá este QR para completar el zap público.':'Escaneá el QR para pagar por Lightning.'
   if(direct)void pay()
   timer=setInterval(()=>{
    if(Date.now()<bill.expires*1000)return
    back();status.textContent='La factura venció. Generá otra para pagar.'
   },1000)
  }catch(e){
   if(id!==ticket)return
   status.textContent='No se pudo generar la factura. '+(e.message||'Revisá la conexión o la firma.')
   copy('Copiar dirección LN · '+person.address,person.address)
   button('Volver a intentar',back,'pay')
  }
 }
 function open(id){
  fromWall=contacts.includes(id)
  if(fromWall)detail(id)
  else if(id==='tv')ranking()
  else home()
  panel.showModal()
 }
 return {open,refresh,confirm,waiting,track(bill){pending.set(bill.payment,bill)},get active(){return panel.open}}
}