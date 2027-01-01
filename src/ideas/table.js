import {aimRay} from '../interactions/ray.js'
import {Raycaster,Vector3} from 'three'

export function ideaTable(walker,table,scene){
  const {camera,doors}=walker
  const ray=new Raycaster(),point=new Vector3()
  let active=false,book,controller
  const drafts=new Map()
  function closeXR(){
    controller?.abort()
    controller=null
    book?.dispose()
    book=null
  }
  function openXR(){
    if(active||controller||!scene||!table||table.hidden||table.stored)return false
    const life=window.crypta.multiplayer?.lifecycle
    controller=new AbortController()
    const {signal}=controller
    life?.signal.addEventListener('abort',closeXR,{once:true,signal})
    import('./notebook-xr.js').then(({openNotebook})=>{
      if(signal.aborted)return
      book=openNotebook({table,scene,camera,signal,drafts,close:closeXR})
    }).catch(()=>{if(!signal.aborted)closeXR()})
    return true
  }
  function target(pointer){
    if(!table||table.hidden||table.stored)return false
    const [x,y,angle,z]=table.pose
    const eye=camera.position
    if(Math.abs(x-eye.x)>2.8||Math.abs(y-eye.y)>2.8||eye.z<z+.42||eye.z>z+2.2)return false
    camera.updateMatrixWorld()
    aimRay(ray,camera,pointer)
    const distance=(z+1.79-table.origin[3]-ray.ray.origin.z)/ray.ray.direction.z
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
  return {target,open,openXR,closeXR,
    get screenXR(){return book?.panel},
    grabXR:hand=>book?.grab(hand),
    updateXR:()=>book?.update(),pageXR:pointer=>book?.target(pointer),
    actXR:pointer=>book?.select(pointer),touchXR:hand=>book?.touch(hand),
    get active(){return active}}
}
