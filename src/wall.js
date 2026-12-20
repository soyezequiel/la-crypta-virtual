import {Vector3,Raycaster,Plane} from 'three'
import {wallNetwork,npubEncode} from './wall-network'
import {paint,slotAt} from './wall-paint'
import {slots,width,height,inaugural,year} from './wall-event'
import {editor,pendingDrawing} from './wall-editor'
import {contacts} from './contacts'

export function wall(texture,walker,sound,invalidate,pay,focus){
 const {camera}=walker
 const request=new URLSearchParams(location.search).get('muro')
 let wanted=request,highlight=request,groups,index=0,ui,follow=true
 const animations=new Map()
 const net=wallNetwork(received)
 const ctx=texture.image.getContext('2d')
 const panel=document.createElement('dialog'),pad=document.createElement('dialog')
 panel.className='wall-panel';pad.className='ink'
 panel.setAttribute('aria-label','Muro de firmas');pad.setAttribute('aria-label','Firmar la pared')
 const dock=document.createElement('div')
 dock.id='wall-dock'
 dock.hidden=true
 dock.innerHTML=`<button class="show-qr" title="Ampliar QR"><img hidden alt="QR para firmar desde el celular"></button>
 <strong>Firmá desde tu celu</strong><small></small>
 <button class="here">Firmar acá</button><button class="archive">Ver firmas</button>`
 document.body.append(panel,pad,dock)
 const status=dock.querySelector('small')
 let share='',local=false
 net.ready.then(async url=>{
  if(!url){status.textContent='Sin enlace de red';dock.querySelector('strong').textContent='Muro de firmas';return}
  share=url
  local=/^http:\/\/(192\.168\.|10\.|172\.)/.test(url)
  const image=dock.querySelector('img')
  const qr=await import('qrcode')
  image.src=await qr.default.toDataURL(url,{margin:4,scale:8,errorCorrectionLevel:'M'})
  image.hidden=false
  function signal(){status.textContent=(net.live?'● En vivo':'Reconectando…')+(local?' · Mismo Wi-Fi':'')}
  signal();setInterval(signal,3000)
 })
 function refresh(){
  groups=net.groups()
  if(wanted){
   const page=groups.findIndex(p=>p.some(e=>e.event.id===wanted))
   if(page>=0){index=page;follow=false;wanted=null}
  }
  if(follow)index=groups.length-1
  index=Math.min(index,groups.length-1)
  ui?.refresh()
 }
 function render(time){
  paint(ctx,groups[index],animations,time)
  texture.needsUpdate=true
  invalidate()
 }
 function received(entry){
  const {event}=entry
  if(event&&!entry.hide&&Date.now()/1000-event.created_at<25&&!wanted)follow=true
  refresh()
  const slot=event?groups[index].findIndex(r=>r?.event.id===event.id):-1
  const now=performance.now()
  if(slot>=0&&Date.now()/1000-event.created_at<25){
   const duration=Math.min(3700,1200+entry.lines.reduce((n,l)=>n+l.length,0))
   animations.set(event.id,{start:now,duration})
   const [x,y]=slots[slot]
   sound.marker(duration/1000,new Vector3(.352,10.06+((x+width/2)/2048-.5)*3.35,4.76+(.5-(y+height/2)/1200)*1.96))
  }
  render(now)
 }
 refresh()
 if(groups[index].length)render(performance.now())
 function update(now,show){
  if(highlight&&show){
   const i=groups[index].findIndex(r=>r?.event.id===highlight)
   if(i>=0){
    const [x,y]=slots[i]
    const d=new Vector3(.352,10.06+((x+width/2)/2048-.5)*3.35,4.76+(.5-(y+height/2)/1200)*1.96).sub(camera.position)
    walker.yaw=Math.atan2(d.x,d.y)
    walker.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y))
    walker.aim()
    animations.set(highlight,{start:now,duration:2400})
    highlight=null
   }
  }
  dock.toggleAttribute('hidden',!show||panel.open||pad.open)
  if(!animations.size)return false
  for(const [id,a] of animations)if(now>=a.start+a.duration)animations.delete(id)
  render(now)
  return true
 }
 const plane=new Plane(new Vector3(1,0,0),-.352)
 const ray=new Raycaster(),hit=new Vector3()
 function target(e){
  const p=camera.position
  if(p.x<.35||p.x>3.55||p.z<3.6||p.z>5.98||p.y<7.95||p.y>11.94)return
  camera.updateMatrixWorld()
  ray.setFromCamera(e?{x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2}:{x:0,y:0},camera)
  if(!ray.ray.intersectPlane(plane,hit)||p.distanceTo(hit)>3.9)return
  const u=((hit.y-10.06)/3.35+.5)*2048,v=(.5-(hit.z-4.76)/1.96)*1200
  if(u<0||u>2048||v<0||v>1200)return
  return groups[index][slotAt(u,v)]||true
 }
 function closeButton(el){
  const b=document.createElement('button')
  b.className='dismiss';b.textContent='Cerrar';b.onclick=()=>el.close();el.append(b)
 }
 function write(){
  panel.close()
  if(!ui){
   ui=editor(pad,net,{see(id){wanted=highlight=id;refresh();render(performance.now());pad.close();focus()},
    pay(c){sound.enable();pay.open(c)}})
   closeButton(pad)
   pad.onclose=()=>ui.cancel()
  }
  pad.showModal()
 }
 function display(markup){
  panel.innerHTML=markup
  closeButton(panel)
  if(!panel.open)panel.showModal()
 }
 function archive(){
  refresh()
  display(`<small>LA CRYPTA</small><h2>Archivo del muro</h2><select aria-label="Página del muro"></select>
  <button class="primary">Ver en la pared</button><button class="follow">Seguir las firmas en vivo</button>`)
  const select=panel.querySelector('select')
  groups.forEach((p,i)=>{
   const ys=[...new Set(p.filter(Boolean).map(r=>inaugural(r.event.created_at)?'★ Inauguración':year(r.event.created_at)))]
   select.add(new Option('Pág. '+(i+1)+' · '+(ys.join(' / ')||'Muro original')+' · '+p.filter(Boolean).length+' firmas',i))
  })
  select.value=index
  panel.querySelector('.primary').onclick=()=>{index=Number(select.value);follow=false;refresh();render(performance.now());panel.close()}
  panel.querySelector('.follow').onclick=()=>{follow=true;wanted=null;refresh();render(performance.now());panel.close()}
 }
 function card({name,event}){
  const npub=npubEncode(event.pubkey),url='https://njump.me/'+npub
  const who=contacts.find(c=>c.key===event.pubkey)
  display(`<small>${inaugural(event.created_at)?'★ FIRMA INAUGURAL · CC':'FIRMA NOSTR'}</small><h2></h2>
   <p></p><a href="${url}" target="_blank" rel="noopener noreferrer">Ver perfil Nostr ↗</a>
   <button class="zap primary">⚡ Enviar zap</button>
   <button class="new">Dejar mi firma</button><button class="hide">Ocultar en esta pantalla</button>
   <button class="mod">Moderar con Nostr</button><output></output>`)
  const $=s=>panel.querySelector(s)
  $('h2').textContent=who?.name||name||'Visitante'
  $('p').textContent=npub.slice(0,15)+'… · '+new Date(event.created_at*1000).toLocaleDateString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'})
  if(!who)$('.zap').textContent='⚡ Zap desde Primal ↗'
  $('.zap').onclick=()=>{
   if(who){panel.close();pay.open(who)}
   else window.open('https://primal.net/p/'+npub,'_blank','noopener,noreferrer')
  }
  $('.new').onclick=write
  $('.mod').hidden=!window.nostr?.signEvent
  $('.hide').onclick=()=>{net.hide(event.id);panel.close()}
  $('.mod').onclick=async()=>{
   try{
    if(!window.nostr)throw Error()
    await net.publish({hide:event.id},window.nostr)
    panel.close()
   }catch{$('output').textContent='Se necesita la firma de Naranja o de La Crypta para ocultarla en todas las pantallas.'}
  }
 }
 function open(item){
  sound.enable()
  focus()
  if(item!==true){card(item);return}
  display(`<small>MURO DE FIRMAS</small><h2>Dejá tu huella</h2>
   <div></div><p></p><button class="primary">Firmar acá</button><button class="history">Archivo del muro</button>`)
  if(share){
   const a=document.createElement('a')
   a.href=share;a.target='_blank';a.rel='noopener';a.textContent=share
   panel.querySelector('div').append(dock.querySelector('img').cloneNode(),a)
  }
  panel.querySelector('p').textContent=local?'Escaneá desde la misma red Wi-Fi.':'Firmá desde el celular o desde esta pantalla.'
  panel.querySelector('.primary').onclick=write
  panel.querySelector('.history').onclick=archive
 }
 dock.querySelector('.show-qr').onclick=()=>open(true)
 dock.querySelector('.here').onclick=()=>{sound.enable();write()}
 dock.querySelector('.archive').onclick=archive
 if(pendingDrawing())queueMicrotask(()=>{focus();write()})
 return {open,target,update,request,get active(){return panel.open||pad.open},get page(){return groups[index]}}
}
