import {registry} from './registry.js'
import {resolver} from './resolver.js'
import {context} from './context.js'
import {prompt} from './prompt.js'
import {bindInput} from './input.js'
import {coffeeActions} from './coffee.js'
import {handActions} from './hand.js'
import {sceneActions} from './scene.js'

// The scene outlives visits. Look up replaceable owner methods at dispatch time.
export function interactions(world){
  const {walker,bottles,cafe,wall,pay,monument}=world
  const modal=()=>pay.active||wall.active
  return function connect({state,canvas,button,touch,tip,pause,close}){
    const list=registry(()=>{if(state.active)walker.onInput?.()})
    const actions=resolver(list)
    list.group(handActions(bottles))
    list.group(coffeeActions(cafe))
    list.group(sceneActions({...world,tip,pause,close}))
    const show=prompt(button,document.querySelector('#tip'))
    const preview=context('interact','mouse',true,false)
    state.prompt=sample=>{
      preview.inputType=touch.hidden?'mouse':'touch'
      preview.active=state.active
      preview.modal=modal()
      preview.sample=sample
      show(actions.resolve(preview),!touch.hidden,preview)
      preview.sample=null
    }
    state.interactions={register:list.register,group:list.group,enable:list.enable,send}
    function send(intent,type,source,x,y){
      if(intent==='cancel'){list.cancel();return true}
      const status=actions.dispatch(context(intent,type,state.active,modal(),null,source,x,y))
      return status==='executed'||status==='consumed'
    }
    const input=bindInput({state,canvas,button,walker,send,modal,
      buttons:{...bottles.buttons,...cafe.buttons},
      carrying:()=>bottles.carrying,chargeSource:()=>bottles.chargeSource})
    return {...input,modal,
      point(event){
        const ctx=context('interact',event.pointerType||'mouse',state.active,modal(),event)
        return actions.dispatch(ctx)!=='none'
      },
      initialView:wall.request?52:null,
      visit(id){
        if(id===52){if(navigator.userActivation?.hasBeenActive)world.sound.enable();tip('Tocá la pared o presioná E para firmar')}
        if(id===53)tip('Tocá el escenario o presioná E para escuchar')
        if(id===82)tip('Tocá el postnet o presioná E para enviar un zap')
        if(id===79)tip('Tocá la miniatura o presioná E')
        if(id===80&&!monument.active)tip('Activá «Obelisco de mesa» en el comedor')
      }
    }
  }
}
