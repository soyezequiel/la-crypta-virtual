import * as T from 'three'

// The browser HUD is outside the headset. Reuse its visibility decisions,
// including range, closed doors, chat expiry and player departure.
function visitorLabels(overlay,game){
  const labels=new Map()
  const geometry=new T.PlaneGeometry(1,.25)
  function create(){
    const canvas=document.createElement('canvas')
    canvas.width=640
    canvas.height=160
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false}))
    mesh.renderOrder=-1
    overlay.add(mesh)
    return mesh
  }
  function paint(mesh,name,chat){
    const map=mesh.material.map
    const ctx=map.image.getContext('2d')
    ctx.clearRect(0,0,640,160)
    ctx.fillStyle='#19140fe0'
    ctx.font='600 34px system-ui'
    const width=chat?630:Math.min(630,ctx.measureText(name).width+44)
    ctx.beginPath()
    ctx.roundRect(320-width/2,4,width,chat?152:52,24)
    ctx.fill()
    ctx.textAlign='center'
    ctx.fillStyle='#ffda9e'
    ctx.fillText(name,320,41,600)
    if(chat){
      ctx.fillStyle='#fff5e7'
      ctx.font='29px system-ui'
      const chars=Array.from(chat)
      for(let i=0;i<3;i++)ctx.fillText(chars.slice(i*47,i*47+47).join(''),320,78+32*i,590)
    }
    map.needsUpdate=true
  }
  function remove(key,mesh){
    mesh.removeFromParent()
    mesh.material.map.dispose()
    mesh.material.dispose()
    labels.delete(key)
  }
  return {
    update(open){
      const avatars=game.multiplayer?.avatars
      for(const [key,mesh] of labels)if(!avatars?.has(key))remove(key,mesh)
      if(!avatars)return
      for(const [key,{tag,root}] of avatars){
        let mesh=labels.get(key)
        if(open||tag.hidden){
          if(mesh)mesh.visible=false
          continue
        }
        if(!mesh){mesh=create();labels.set(key,mesh)}
        mesh.visible=true
        const name=tag.children[1].textContent,bubble=tag.children[2]
        const chat=bubble.hidden?'':bubble.textContent
        if(mesh.name!==name||mesh.userData.chat!==chat){
          mesh.name=name
          mesh.userData.chat=chat
          paint(mesh,name,chat)
        }
        mesh.position.copy(root.position)
        mesh.position.z+=1.96-.5*root.crouch
        mesh.quaternion.copy(game.camera.quaternion)
        mesh.scale.setScalar(Math.max(.8,game.camera.position.distanceTo(mesh.position)*.48))
      }
    },
    dispose(){
      for(const [key,mesh] of labels)remove(key,mesh)
      geometry.dispose()
    }
  }
}

// Draw the controls at a real stereo depth. Repaint only on a change of
// label, microphone state or hovered action.
export function panel(game){
  const overlay=new T.Scene()
  const labels=visitorLabels(overlay,game)
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=768
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const plane=new T.Mesh(new T.PlaneGeometry(1,.75),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,depthTest:false
  }))
  const cursor=new T.Mesh(new T.SphereGeometry(.009,12,8),new T.MeshBasicMaterial({
    color:0xffbe75,transparent:true,depthTest:false,depthWrite:false
  }))
  cursor.renderOrder=2
  const beam=new T.Mesh(new T.CylinderGeometry(.001,.002,1,6),new T.MeshBasicMaterial({
    color:0xffdfb3,transparent:true,opacity:.52,depthWrite:false,depthTest:false
  }))
  overlay.add(plane,beam,cursor)
  const up=new T.Vector3(0,1,0),local=new T.Ray(),inverse=new T.Matrix4()
  const {camera,walker,state}=game
  const actions=[
    ['Volver','close'],['Micrófono','mic'],['Saltar','jump'],
    ['Sentarme','sit'],['Agacharme','crouch'],['Devolver','return'],
    ['Saludar','wave'],['Chocar manos','highFive'],['Ahora no','skipFive'],
    ['Tomar café','sip'],['Soltar','drop'],['Lanzar','quick-throw'],
    ['Recentrar','center'],['Zap','coin'],['Salir de VR','exit']
  ]
  let open=false,hover=-1,previous='',start,places,page=0
  let buttons=actions
  function browse(step){
    if(!places)places=state.xrPlaces()
    const pages=Math.ceil(places.length/12)
    page=(page+step+pages)%pages
    buttons=places.slice(page*12,page*12+12).map(([id,name])=>[name,id])
    buttons[12]=['Anterior','prev']
    buttons[13]=['Menú','back']
    buttons[14]=['Siguiente','next']
    previous=''
  }
  function toggle(){
    open=!open
    places=null
    page=0
    buttons=actions
    hover=-1
    if(open){
      plane.quaternion.setFromEuler(new T.Euler(Math.PI/2-.13,0,-walker.yaw,'ZXY'))
      plane.position.set(0,0,-1.15).applyQuaternion(plane.quaternion).add(camera.position)
    }
  }
  function box(x,y,w,h,r,color){
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fillStyle=color
    ctx.fill()
  }
  function text(label,x,y,size,color='#fff4e0',width=950){
    ctx.fillStyle=color
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='600 '+size+'px system-ui'
    ctx.fillText(label,x,y,width)
  }
  function update(pointer,prompt,now,hands){
    start??=now
    const joined=!!game.multiplayer?.identity
    const mic=state.microphone
    const live=!!mic.track?.enabled
    const voice=mic.error?'Revisar micrófono':live?'Micrófono activo':mic.mode==='open'?'Esperando permiso':'Micrófono apagado'
    const presence=document.getElementById('presence')?.textContent||'Explorando a solas'
    const notice=document.querySelector('#gestures [role=status]:not([hidden])')?.textContent
    hover=-1
    let distance=pointer?.distance??1.45
    if(open&&pointer){
      plane.updateMatrixWorld()
      local.copy(pointer.ray).applyMatrix4(inverse.copy(plane.matrixWorld).invert())
      if(local.direction.z<-.001&&local.origin.z>0){
        distance=-local.origin.z/local.direction.z
        const x=(local.origin.x+local.direction.x*distance+.5)*1024-44
        const y=(.375-local.origin.y-local.direction.y*distance)*1024-175
        if(x>=0&&x<948&&y>=0&&y<465&&x%316<302&&y%93<81)hover=Math.floor(y/93)*3+Math.floor(x/316)
      }
    }else if(!open){
      plane.quaternion.copy(camera.quaternion)
      plane.position.set(0,-.128,-1.14).applyQuaternion(camera.quaternion).add(camera.position)
    }
    cursor.visible=beam.visible=!!pointer
    if(pointer){
      const {ray}=pointer
      distance=Math.min(5.8,distance)
      ray.at(distance,cursor.position)
      const start=Math.min(distance,.11)
      ray.at((distance+start)*.5,beam.position)
      beam.quaternion.setFromUnitVectors(up,ray.direction)
      beam.scale.y=distance-start
      const hit=open?hover>=0:!!prompt
      cursor.material.color.setHex(hit?0x6dffcf:0xffbe75)
      cursor.scale.setScalar(distance*(hit?1.15:.72))
    }
    const hint=hands?'Pinza derecha para usar · Izquierda para menú o mantené para caminar':
      'Gatillo para usar · B menú · A salto · X asiento · Y micrófono'
    const label=notice||prompt||(now-start<9000?hint:'')
    const bar=joined&&(live||mic.error||now-start<9000||mic.mode==='open')?voice:''
    plane.visible=!!(open||label||bar)
    const invite=document.querySelector('#gestures button:nth-child(3):not([hidden])')
    const key=[open,hover,label,bar,presence,hands,walker.seated?.id,walker.crouchLocked,joined,!!invite].join('|')
    if(key===previous)return
    previous=key
    ctx.clearRect(0,0,1024,768)
    if(open){
      box(8,8,1008,752,52,'#151311f5')
      text(places?'Lugares':'La Crypta',512,65,53)
      text(places?(page+1)+' / '+Math.ceil(places.length/12):presence,512,126,29,'#f4bc79')
      actions[1][0]=joined?(live?'Silenciar':'Activar mic.'):'Entrar en grupo'
      actions[3][0]=walker.seated?'Levantarme':'Sentarme'
      actions[4][0]=walker.crouchLocked?'Pararme':'Agacharme'
      actions[7][0]=invite?'Aceptar':'Chocar manos'
      actions[8]=invite?['Ahora no','skipFive']:['Lugares','places']
      buttons.forEach(([name],i)=>{
        const x=44+i%3*316,y=175+Math.floor(i/3)*93
        const focused=i===hover
        box(x,y,302,81,22,focused?'#ffcc8e':'#342e28')
        text(name,x+151,y+40,32,focused?'#191410':'#fff4e0',271)
      })
      text(notice||hint,512,681,27,'#fff4e0')
      text(hands?'Cerrá la pinza sobre una opción':'Palanca izquierda para caminar · Derecha para girar o regular el tiro',512,720,25,'#e0c5a5')
    }else{
      if(label){
        box(14,584,996,86,36,'#171410ed')
        text(label,512,627,36)
      }
      if(bar){
        box(300,682,424,65,28,'#171410ed')
        text(bar,512,715,29,live?'#70f3c1':'#ffcd8e',396)
      }
    }
    map.needsUpdate=true
  }
  function select(){
    const action=buttons[hover]?.[1]
    if(action==='places')return browse(0)
    if(action==='next'||action==='prev')return browse(action==='next'?1:-1)
    if(action==='back'){
      places=null
      buttons=actions
      previous=''
      return
    }
    return action
  }
  return {overlay,toggle,update,select,showVisitors:()=>labels.update(open),
    get open(){return open},
    dispose(){
      labels.dispose()
      map.dispose()
      for(const mesh of overlay.children){mesh.geometry.dispose();mesh.material.dispose()}
    }}
}
