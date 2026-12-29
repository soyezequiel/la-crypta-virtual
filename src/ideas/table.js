import {Raycaster,Vector3} from 'three'

export function ideaTable(walker,table){
  const {camera,doors}=walker
  const ray=new Raycaster(),point=new Vector3()
  let active=false
  function target(pointer){
    if(!table||table.hidden||table.stored)return false
    const [x,y,angle,z]=table.pose
    const eye=camera.position
    if(Math.abs(x-eye.x)>2.8||Math.abs(y-eye.y)>2.8||eye.z<z+.42||eye.z>z+2.2)return false
    camera.updateMatrixWorld()
    ray.setFromCamera(pointer?{x:2*pointer.clientX/innerWidth-1,y:1-2*pointer.clientY/innerHeight}:{x:0,y:0},camera)
    const distance=(z+1.79-table.origin[3]-eye.z)/ray.ray.direction.z
    if(!(distance>0&&distance<2.8))return false
    ray.ray.at(distance,point)
    const dx=point.x-x,dy=point.y-y,c=Math.cos(angle),s=Math.sin(angle)
    const margin=pointer?0:.1
    return Math.abs(dx*c+dy*s)<.405+margin&&Math.abs(dy*c-dx*s)<.588+margin&&
      doors.visible(table,eye.x,eye.y,point.x-eye.x,point.y-eye.y)
  }
  async function open(resume,tip){
    if(active)return
    active=true
    const dialog=document.createElement('dialog')
    dialog.id='ideas'
    dialog.setAttribute('aria-label','Mesa de ideas')
    dialog.onkeydown=e=>e.stopPropagation()
    const controller=new AbortController()
    const {signal}=controller
    const lab=window.crypta.multiplayer
    const life=lab?.identity?lab.lifecycle:null
    const close=()=>{
      controller.abort()
      dialog.close()
    }
    dialog.onclose=()=>{
      controller.abort()
      dialog.remove()
      active=false
      if(!life?.closed)resume?.()
    }
    document.body.append(dialog)
    dialog.textContent='Abriendo el cuaderno…'
    dialog.showModal()
    life?.signal.addEventListener('abort',close,{once:true,signal})
    try{
      const {board}=await import('./board.js')
      if(signal.aborted||!dialog.open)return
      const mode=lab?.ideaMode
      const account=mode&&mode!=='guest'?lab.identity?.account:null
      board(dialog,{mode,account,signal,close})
    }catch{
      close()
      tip('No se pudo abrir el cuaderno. Volvé a intentar.')
    }
  }
  return {target,open,get active(){return active}}
}
