import {WorldMaterial} from '../world-material.js'
import * as T from 'three'
import {chronological,kinds,limits,request} from './events.js'
import {notebook,relays} from './network.js'
import {ideaSigner} from './sign.js'
import {phoneSigner} from '../wall-network.js'

const connection={loading:'Actualizando…',synced:'En línea',partial:'Conexión parcial',offline:'Sin conexión'}
const paper='#fff8e9',ink='#213835',green='#126257',gold='#f8c758'
const keyboard=['1234567890','qwertyuiop','asdfghjklñ','zxcvbnm.,?','áéíóúü¿!:-']
const width=1200,height=900
const planeWidth=.68,planeHeight=planeWidth*height/width

// The tablet starts over the table. Letting go pins it at the last pose.
// Drafts belong to one account and one proposal, including across a cancelled signature.
export function openNotebook({table,scene,camera,signal,drafts,close}){
  const lab=window.crypta.multiplayer,mode=lab?.ideaMode
  const account=mode&&mode!=='guest'?lab.identity?.account:null
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const panel=new T.Mesh(new T.PlaneGeometry(planeWidth,planeHeight),new WorldMaterial({map,toneMapped:false}))
  const rim=new T.Mesh(new T.BoxGeometry(planeWidth+.028,planeHeight+.028,.022),new WorldMaterial({color:0x18312e}))
  rim.position.z=-.012
  panel.add(rim)
  let holder
  const start=[...table.pose]
  const [x,y,,z]=start,angle=Math.atan2(camera.position.y-y,camera.position.x-x)
  panel.name='Ideas · Cuaderno'
  panel.position.set(x+.22*Math.cos(angle),y+.22*Math.sin(angle),z+1.79-table.origin[3]+.3)
  panel.rotation.set(1.24,0,angle+Math.PI/2,'ZXY')
  scene.add(panel)
  panel.updateWorldMatrix(true,false)
  const inverse=panel.matrixWorld.clone().invert()
  const ray=new T.Ray(),point=new T.Vector3(),depths=new WeakMap(),buttons=[]
  let rows=[],profiles=new Map(),id,page=0,sync='loading',status='',draft,key,field,comment,upper=false
  let pending=false,code,debounce=0
  const current=()=>rows.find(row=>row.id===id)
  const who=author=>profiles.get(author)?.name||author.slice(0,12)
  const publish=notebook(signal,(ideas,authors,state)=>{
    sync=state
    profiles=authors
    rows=ideas.filter(row=>!row.hidden).sort((a,b)=>chronological(b,a))
    if(!current()&&!draft){id=rows[0]?.id;page=0}
    paint()
  })
  function text(str,x,y,size=34,color=ink,max=width-x-32){
    ctx.font='600 '+size+'px system-ui'
    ctx.fillStyle=color
    ctx.textBaseline='middle'
    ctx.fillText(str,x,y,max)
  }
  function button(label,x,y,w,h,run,bg=green){
    ctx.fillStyle=bg
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,12)
    ctx.fill()
    ctx.textAlign='center'
    text(label,x+w/2,y+h/2,32,bg===green?paper:ink,w-16)
    ctx.textAlign='left'
    buttons.push({x,y,w,h,run})
  }
  function wrap(value){
    const lines=[]
    ctx.font='600 34px system-ui'
    for(const line of value.split('\n')){
      let part=''
      for(const word of line.split(/(\s+)/)){
        if(ctx.measureText(part+word).width<=1100){part+=word;continue}
        if(part){lines.push(part);part=''}
        if(ctx.measureText(word).width<=1100){part=word;continue}
        for(const letter of word){
          if(ctx.measureText(part+letter).width>1100){lines.push(part);part=''}
          part+=letter
        }
      }
      lines.push(part)
    }
    return lines
  }
  function compose(reply){
    if(!account){status='Entrá con tu cuenta para publicar o votar.';return}
    comment=reply
    key=account+'/'+(reply?id:'new')
    draft=drafts.get(key)||{title:'',text:''}
    drafts.set(key,draft)
    field=reply?'text':'title'
    status=''
  }
  function type(value){
    const limit=comment?limits.comment:limits[field]
    draft[field]=(draft[field]+value).slice(0,limit)
    status=''
  }
  function editor(){
    const select=(label,y,prop)=>button(label,40,y,1120,72,()=>field=prop,field===prop?gold:'#d2e4df')
    if(comment)text('Comentario para '+(current()?.data.title||'una idea no disponible'),40,150)
    else select(draft.title.slice(-50)||'Título',112,'title')
    select(draft.text.slice(-55)||'Escribí el texto',198,'text')
    keyboard.forEach((row,i)=>[...row].forEach((letter,j)=>{
      const value=upper?letter.toUpperCase():letter
      button(value,40+113*j,288+i*78,103,68,()=>type(value))
    }))
    button('Mayús',40,684,230,72,()=>upper=!upper,upper?gold:'#d2e4df')
    button('Espacio',280,684,590,72,()=>type(' '))
    button('Borrar',880,684,280,72,()=>draft[field]=draft[field].slice(0,-1))
    button('Volver',40,800,220,72,()=>{draft=null;status='Borrador guardado en esta sesión'})
    button('Firmar y publicar',780,800,380,72,()=>send(false),gold)
    text(status||draft[field].length+' / '+(comment?limits.comment:limits[field]),280,835,29,ink,480)
  }
  async function send(vote){
    if(!account){status='Entrá con tu cuenta para publicar o votar.';return}
    if(sync==='offline'){status='Sin conexión. Reintentá al volver.';return}
    const idea=current(),previous=idea?.votes.get(account)
    if((vote||comment)&&!idea){status='La idea ya no está disponible.';return}
    if(!vote&&(!draft.text.trim()||(!comment&&!draft.title.trim()))){status='Completá los campos.';return}
    const event=vote?request(kinds.vote,{up:!previous?.data.up},idea,previous):
      comment?request(kinds.comment,{text:draft.text.trim()},idea):
        request(kinds.idea,{title:draft.title.trim(),text:draft.text.trim()})
    pending=true
    status='Esperando la firma…'
    let connected=false
    try{
      const signer=mode==='byPhone'||mode==='nsec'?phoneSigner(signal,async uri=>{
        try{
          const {default:qr}=await import('qrcode')
          const image=await qr.toCanvas(uri,{margin:3,scale:6})
          if(signal.aborted||connected||!pending)return
          code=image
          status='Escaneá el código con tu app de firma.'
        }catch{
          if(signal.aborted||connected||!pending)return
          status='No se pudo mostrar el QR. Cerrá y volvé a intentar.'
        }
        paint()
      },()=>{
        connected=true
        code=null
        status='Confirmá la firma en tu app.'
        if(!signal.aborted)paint()
      },{name:'La Crypta · Ideas',permission:event.kind,relays}):ideaSigner(mode,account,event.kind,signal)
      const saved=await publish(event,signer,account)
      if(signal.aborted)return
      if(!vote){
        if(!comment){id=saved;page=0}
        drafts.delete(key)
        draft=null
      }
      status='Publicación confirmada'
    }catch{
      status=vote?'No se confirmó el voto. Volvé a intentar.':'Sin confirmar. Guardamos el borrador.'
    }finally{
      connected=true
      pending=false
      code=null
      if(!signal.aborted)paint()
    }
  }
  function read(){
    const idea=current(),index=rows.indexOf(idea)
    function browse(step){
      id=rows[(index+step+rows.length)%rows.length].id
      status=''
      page=0
    }
    if(idea){
      text(idea.data.title,40,139,44)
      text((index+1)+' / '+rows.length+'    ·    '+who(idea.author)+'    ·    '+idea.status+'    ·    '+idea.score+' votos',40,200,30,green)
      const lines=wrap(idea.data.text)
      for(const reply of idea.comments)lines.push('',...wrap(who(reply.author)+'   ·   '+reply.data.text))
      const total=Math.ceil(lines.length/10)
      page=Math.min(total-1,page)
      lines.slice(page*10,page*10+10).forEach((line,i)=>text(line,40,262+i*41))
      if(page)button('← Página',40,676,210,70,()=>page--)
      if(page+1<total)button('Página →',260,676,210,70,()=>page++)
      if(total>1)text((page+1)+' / '+total,492,710,31)
      button(idea.votes.get(account)?.data.up?'Quitar voto':'Votar',650,676,230,70,()=>send(true))
      button('Comentar',890,676,270,70,()=>compose(true))
      if(rows.length>1){
        button('← Idea',40,800,220,72,()=>browse(-1))
        button('Idea →',270,800,220,72,()=>browse(1))
      }
    }else text(sync==='loading'?'Buscando ideas…':sync==='offline'?'Sin conexión con el cuaderno':'Todavía no hay propuestas.',40,360,42)
    button('Nueva idea',890,800,270,72,()=>compose(false),gold)
    text(status||(!account?'Lectura de invitado':''),40,773,28,green)
  }
  function paint(){
    buttons.length=0
    ctx.fillStyle=paper
    ctx.fillRect(0,0,width,height)
    ctx.fillStyle=ink
    ctx.fillRect(0,0,width,96)
    text(holder?'Soltá para fijar':'Lateral para mover',36,48,42,paper,530)
    text(connection[sync],610,48,32,paper)
    button('Cerrar',942,14,224,68,close,gold)
    if(pending){
      if(code)ctx.drawImage(code,300,134,600,600)
      text(status,64,806,39)
    }else if(draft)editor()
    else read()
    map.needsUpdate=true
  }
  function inside(){
    return Math.abs(point.x)<=planeWidth/2&&Math.abs(point.y)<=planeHeight/2
  }
  function target(hand){
    if(!hand?.ray||hand===holder)return false
    ray.copy(hand.ray).applyMatrix4(inverse)
    if(ray.origin.z<0||ray.direction.z>=-.001||-ray.origin.z/ray.direction.z>2.8)return false
    ray.at(-ray.origin.z/ray.direction.z,point)
    return inside()
  }
  function click(){
    const u=(.5+point.x/planeWidth)*width,v=(.5-point.y/planeHeight)*height
    const hit=buttons.find(b=>u>=b.x&&u<b.x+b.w&&v>=b.y&&v<b.y+b.h)
    if(hit&&performance.now()>=debounce){
      debounce=performance.now()+145
      hit.run()
      if(!signal.aborted)paint()
    }
    return true
  }
  paint()
  return {panel,target,select:hand=>target(hand)&&click(),
    grab(hand){
      if(holder||!target(hand)&&!(Math.abs(point.copy(hand.position).applyMatrix4(inverse).z)<.095&&inside()))return
      holder=hand
      const side=hand.side==='left'?1:-1
      const relative=hand.quaternion.clone().invert().multiply(panel.quaternion)
      const offset=new T.Vector3(side*(planeWidth/2+.014),.024,-.016)
      depths.delete(hand)
      paint()
      return {tablet:true,heldBody:{r:.017},move(){
        if(signal.aborted)return
        panel.quaternion.copy(hand.quaternion).multiply(relative)
        panel.position.copy(offset).applyQuaternion(panel.quaternion).add(hand.position)
        panel.updateWorldMatrix(true,false)
        inverse.copy(panel.matrixWorld).invert()
      },release(){
        holder=null
        if(!signal.aborted)paint()
      }}
    },
    touch(hand){
      if(hand===holder)return false
      point.copy(hand.indexTip).applyMatrix4(inverse)
      const previous=depths.get(hand)
      depths.set(hand,point.z)
      if(!(previous>.014&&point.z<=.014&&point.z>-.065&&inside()))return false
      hand.pulse(.23,24)
      return click()
    },
    update(){
      if(table.hidden||table.stored||start.some((n,i)=>table.pose[i]!==n)||
        camera.position.distanceTo(panel.position)>2.8||mode!==lab?.ideaMode||
        account&&account!==lab?.identity?.account)close()
    },
    dispose(){
      rim.geometry.dispose()
      rim.material.dispose()
      panel.removeFromParent()
      map.dispose()
      panel.geometry.dispose()
      panel.material.dispose()
    }}
}
