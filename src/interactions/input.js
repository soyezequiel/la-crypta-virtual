// The tour still owns movement and pointer capture. Only actions enter here.
export function bindInput({canvas,button,portal,walker,state,send,modal,carrying,chargeSource,buttons,releaseInteract}){
  const {pick,toss,place,inspect,drop,restore,grab,fill,sip,put}=buttons
  const keys=new Map([['KeyP','travel'],['KeyQ','sit'],['KeyE','interact'],['KeyR','return'],['KeyF','charge'],['KeyG','drop']])
  let throwing=false
  const locked=()=>document.pointerLockElement===canvas
  const ui=intent=>()=>send(intent,'ui')
  button.onclick=ui('interact')
  if(portal)portal.onclick=ui('travel')
  if(buttons.sit)buttons.sit.onclick=ui('sit')
  pick.onclick=ui('pickup')
  place.onclick=()=>send(locked()?'interact':'place','ui')
  inspect.onclick=ui('inspect')
  drop.onclick=ui('drop')
  restore.onclick=ui('return')
  grab.onclick=ui('grab')
  fill.onclick=ui('fill')
  sip.onclick=ui('sip')
  put.onclick=ui('put')
  toss.onpointerdown=e=>{
    if(e.button===0&&send('charge','ui',e.pointerId))toss.setPointerCapture(e.pointerId)
  }
  toss.onpointerup=e=>send('throw','ui',e.pointerId)
  toss.onlostpointercapture=toss.onpointercancel=e=>{
    if(chargeSource()===e.pointerId)send('cancel','ui')
  }
  toss.onclick=e=>{if(e.detail===0)send('quick-throw','ui')}

  canvas.addEventListener('mousedown',e=>{
    if(!locked()||modal())return
    if(e.button===2)send('inspect','mouse',true)
    if(e.button===0)throwing=send('charge','mouse','mouse')
  })
  window.addEventListener('mouseup',e=>{
    if(e.button===2)send('inspect','mouse',false)
    if(e.button===0)send('throw','mouse','mouse')
  })
  canvas.addEventListener('click',e=>{
    if(e.button===0&&!throwing&&locked())send('interact','mouse')
    throwing=false
  })
  canvas.addEventListener('contextmenu',e=>{if(carrying())e.preventDefault()})
  window.addEventListener('wheel',e=>{
    if(!state.active||modal()||e.ctrlKey&&!walker.crouching)return
    const amount=e.deltaY*(e.deltaMode===0?.001:e.deltaMode===1?.035:.25)
    if(send('zoom','mouse',null,Math.max(-.18,Math.min(.18,amount))))e.preventDefault()
  },{passive:false})
  return {
    reset(){throwing=false;send('cancel','system')},
    rotate:(type,x,y)=>send('rotate',type,null,x,y),
    ownsKey:code=>keys.has(code),
    keyDown(code){
      const intent=keys.get(code)
      if(!intent)return false
      send(intent,'keyboard','key')
      return true
    },
    keyUp(code){
      if(code==='KeyE')releaseInteract()
      if(code==='KeyF')send('throw','keyboard','key')
    }
  }
}
