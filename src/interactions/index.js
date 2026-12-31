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
  const {walker,bottles,cafe,wall,pay,monument,travel}=world
  const modal=()=>pay.active||wall.active||!!world.ideas?.active||!!world.asados?.active
  return function connect({state,canvas,button,touch,tip,pause,close,pauseForWall}){
    state.pauseForDialog=pauseForWall
    const list=registry(()=>{if(state.active)walker.onInput?.()})
    const actions=resolver(list)
    const holdMs=600
    let timer
    function cancel(){
      if(timer===undefined)return
      clearTimeout(timer)
      timer=undefined
      button.classList.remove('wall-hold')
    }
    function open(){
      wall.explore(pauseForWall())
    }
    function hold(){
      if(timer!==undefined)return
      button.style.setProperty('--hold-duration',holdMs+'ms')
      button.classList.add('wall-hold')
      timer=setTimeout(()=>{
        cancel()
        if(!state.active||document.hidden||modal())return
        // Resolve again without dispatching E to a different object.
        const next=actions.resolve(context('interact','keyboard',true,false))
        if(next.status==='available'&&next.definition.id==='wall')open()
      },holdMs)
    }
    list.group(handActions(bottles))
    list.group(coffeeActions(cafe))
    list.group(sceneActions({...world,tip,pause,close,pauseForWall,wallInput:{hold,cancel,open}}))
    const show=prompt(button,document.querySelector('#tip'))
    const preview=context('interact','mouse',true,false)
    function showPortal(on){
      if(travel.button.hidden===on)travel.button.hidden=!on
    }
    state.portalPrompt=()=>showPortal(travel.enabled&&!modal()&&!bottles.carrying&&monument.nearby())
    // Let the visitor play directly from a stop, using the same priorities
    // and fresh hit test as E. Do not announce unrelated nearby objects.
    state.activityPrompt=sample=>{
      if(!state.atActivity){
        world.play.guide()
        if(!button.hidden)button.hidden=true
        return
      }
      preview.active=false
      preview.inputType='ui'
      preview.modal=modal()
      preview.sample=sample
      const selected=actions.resolve(preview)
      world.play.guide(selected.target)
      if(selected.status==='available'&&selected.definition.id==='play')show(selected,false,preview)
      else if(!button.hidden)button.hidden=true
      preview.sample=null
    }
    state.prompt=sample=>{
      preview.inputType=touch.hidden?'mouse':'touch'
      preview.active=state.active
      preview.modal=modal()
      preview.sample=sample
      const selected=actions.resolve(preview)
      world.play.guide(selected.target)
      if(timer!==undefined&&selected.definition?.id!=='wall')cancel()
      show(selected,!touch.hidden,preview)
      showPortal(travel.enabled&&selected.status==='available'&&selected.definition.id==='obelisk')
      preview.sample=null
    }
    function xrPrompt(pointer){
      pointer.distance=undefined
      const ctx=context('interact','xr',state.active,modal(),pointer)
      const selected=actions.resolve(ctx)
      world.play.guide(selected.target)
      if(selected.status!=='available')return ''
      const {definition,target}=selected
      if(definition.id==='pickup')return 'Agarrar '+(target.name||'objeto')
      if(definition.id==='held')return 'Apoyar o soltar'
      if(definition.id==='coffee'&&target!=='panel')return target==='fill'?'Llenar taza':'Agarrar taza'
      if(definition.id==='wall')return 'Abrir muro'
      if(definition.id==='pool-board')return 'Marcador de pool'
      if(target.precise)return 'Tirar con la blanca · Potencia '+world.play.power
      const info=definition.describe?.(ctx,target)
      return typeof info==='string'?info:info?.label||'Usar'
    }
    state.interactions={register:list.register,group:list.group,enable:list.enable,send,xrPrompt}
    function send(intent,type,source,x,y,pointer=null){
      if(intent==='cancel'){list.cancel();return true}
      const status=actions.dispatch(context(intent,type,state.active,modal(),pointer,source,x,y))
      return status==='executed'||status==='consumed'
    }
    const input=bindInput({state,canvas,button,walker,send,modal,releaseInteract:cancel,portal:travel.button,
      play:world.play,
      buttons:{...bottles.buttons,...cafe.buttons},
      carrying:()=>bottles.carrying,chargeSource:()=>bottles.chargeSource})
    state.interactions.xr=input.xr
    return {...input,modal,
      point(event){
        const ctx=context('interact',event.pointerType||'mouse',state.active,modal(),event)
        return actions.dispatch(ctx)!=='none'
      },
      initialView:wall.request?52:null,
      visit(id){
        if(id===52){if(navigator.userActivation?.hasBeenActive)world.sound.enable();tip('Elegí «Dejar mi firma» o tocá una firma para verla')}
        if(id===53)tip('Tocá el escenario o presioná E para escuchar')
        if(id===93)tip('Tocá la manija para levantar la tapa o el frente para ver los asados')
        if(id===62)tip('Tocá la mesa o presioná E para abrir el cuaderno de ideas')
        if(id===82)tip('Tocá el postnet o presioná E para enviar un zap')
        if(id===79)tip('Tocá la miniatura o presioná E')
        if(id===80&&!monument.active)tip('Activá «Obelisco de mesa» desde el menú de lugares')
      }
    }
  }
}
