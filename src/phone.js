import {wallNetwork} from './wall-network'
import {editor} from './wall-editor'
import {terminal} from './terminal'
import './style.css'
const pad=document.querySelector('#signer')
let ui
const net=wallNetwork(()=>ui?.refresh())
const pay=terminal(null,()=>{pad.querySelector('output').textContent='¡Pago confirmado! Gracias por tu apoyo.'})
let listening=false
ui=editor(pad,net,{pay:c=>{
 pay.open(c)
 if(!listening){
  listening=true
  import('./zaps').then(({listen})=>listen(()=>{},pay.confirm))
 }
}})
