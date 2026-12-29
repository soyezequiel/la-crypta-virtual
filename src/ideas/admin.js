import {now,owner,signAsAccount} from '../multiplayer/identity.js'
import {ideaSigner} from './sign.js'
import {board} from './board.js'
import '../multiplayer/visit.css'

const root=document.querySelector('#ideas')
const login=root.firstElementChild
const output=login.querySelector('output')
const buttons=login.querySelectorAll('button')
let session

function logout(){
  session?.abort()
  session=null
  root.replaceChildren(login)
  output.textContent=''
  for(const button of buttons)button.disabled=false
}

async function enter(mode){
  if(session)return
  session=new AbortController()
  const {signal}=session
  for(const button of buttons)button.disabled=true
  output.textContent='Esperando la firma…'
  try{
    const challenge={kind:28750,created_at:now(),tags:[['challenge',crypto.randomUUID()],['origin',location.origin]],
      content:'Acceder a la gestión de ideas de La Crypta'}
    const signer=ideaSigner(mode,owner,challenge.kind,signal)
    await signAsAccount(signer,challenge,owner)
    if(signal.aborted)return
    board(root,{mode,account:owner,signal,admin:true,close:logout})
  }catch(error){
    if(signal.aborted)return
    logout()
    output.textContent=error.message==='La cuenta cambió'?'Solo la cuenta de Naranja puede entrar.':error.message||'No se pudo confirmar la firma.'
  }
}
for(const button of buttons)button.onclick=()=>enter(button.value)
window.addEventListener('pagehide',logout)
