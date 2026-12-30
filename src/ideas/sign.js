import {keySigner} from '../multiplayer/key-sign.js'
import {relays} from './network.js'

function mobile(signal,name){
  return {async signEvent(request){
    const [{phoneSigner}]=await Promise.all([import('../wall-network.js'),import('./ideas.css')])
    signal.throwIfAborted()
    const dialog=document.createElement('dialog')
    dialog.className='idea-phone'
    dialog.innerHTML=`<h2>Firmar con Nostr</h2><p>Escaneá el código con tu app de firma.</p>
      <img hidden alt="Código QR para Nostr Connect"><a>Abrir en este dispositivo</a><button>Cancelar</button>`
    document.body.append(dialog)
    const controller=new AbortController()
    const cancel=()=>controller.abort()
    signal.addEventListener('abort',cancel,{once:true})
    dialog.oncancel=dialog.querySelector('button').onclick=cancel
    dialog.onkeydown=e=>e.stopPropagation()
    dialog.showModal()
    const link=dialog.querySelector('a'),img=dialog.querySelector('img')
    const message=dialog.querySelector('p')
    try{
      const signer=phoneSigner(controller.signal,async uri=>{
        link.href=uri
        try{
          const {default:qr}=await import('qrcode')
          img.src=await qr.toDataURL(uri,{margin:3,scale:6})
          if(link.isConnected&&!link.hidden)img.hidden=false
        }catch{message.textContent='Abrí tu app desde este dispositivo.'}
      },()=>{
        link.hidden=img.hidden=true
        message.textContent='Confirmá la firma en tu app.'
      },{name,permission:request.kind,relays})
      return await signer.signEvent(request)
    }finally{
      signal.removeEventListener('abort',cancel)
      dialog.close()
      dialog.remove()
    }
  }}
}

export function accountSigner(mode,account,kind,signal,name){
  if(mode==='nsec')return keySigner(signal,account,kind)
  if(mode==='byPhone')return mobile(signal,name)
  if(mode==='simulate')return window.crypta.multiplayer.signer
  if(mode==='extension'&&window.nostr?.signEvent)return window.nostr
  throw Error('Usá una extensión Nostr o conectá otra app.')
}

export function ideaSigner(mode,account,kind,signal){
  return accountSigner(mode,account,kind,signal,'La Crypta · Ideas')
}
