import {fireSource} from '../extinguisher.js'
import {bars,roast,steam} from './roast.js'
import {portable} from '../loose-props.js'
import {aimRay} from '../interactions/ray.js'
import {Raycaster,Vector3,PlaneGeometry,CatmullRomCurve3,TubeGeometry,Shape,ExtrudeGeometry,
  Group,Box3,Ray,Matrix4,TorusGeometry} from 'three'
import {canvas} from '../fittings.js'
import {fixture,steel,walnut} from '../pieces.js'
import {seed} from '../artwork.js'

// Local X runs along the front apron. The rear hinge faces the ivy wall.
const origin=[5.78,16.92,1.372]
const yaw=-Math.PI/2
const enamel=0x36383b
const trim=0x232426
const hinge=[0,.279,.981]
const coating=24

function apron(ctx,show,online){
  const rand=seed(933)
  const brushed=ctx.createLinearGradient(0,0,1280,0)
  for(const [at,color] of [[0,'#acaaa6'],[.18,'#eceae6'],[.47,'#bdbab4'],[.76,'#e3e1de'],[1,'#adaeac']])
    brushed.addColorStop(at,color)
  ctx.fillStyle=brushed
  ctx.fillRect(0,0,1280,120)
  for(let y=0;y<120;y++){
    ctx.fillStyle=rand()<.5?'#fff1':'#1515150b'
    ctx.fillRect(0,y,1280,1)
  }
  ctx.fillStyle='#21201f'
  ctx.font='900 32px Arial'
  ctx.textAlign='right'
  ctx.fillText('LA CRYPTA',1238,73)
  if(!show||!online)return
  const time=new Date(show.time*1000).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',
    day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  ctx.textAlign='left'
  ctx.font='bold 35px Arial'
  ctx.fillText(time+'   ·   '+show.price.toLocaleString('es-AR')+' sats   ·   '+
    show.paid.size+' de '+show.capacity+'   ·   '+(show.open?'Anotate acá':show.status),46,73,925)
}

function searedSurface(ctx){
  const rand=seed(8755)
  ctx.fillStyle='#d8846f'
  ctx.fillRect(0,0,256,256)
  for(const size of [16,6,2]){
    for(let i=0;i<38000/size;i++){
      ctx.fillStyle=rand()<.55?'#35130850':'#ffa75e40'
      ctx.fillRect(rand()*256,rand()*256,rand()*size*2,rand()*size)
    }
  }
  // Fine, branching veins of intramuscular fat and muscle fibres.
  for(let i=0;i<175;i++){
    const x=rand()*256,y=rand()*256
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.bezierCurveTo(x+5,y+2,x-3,y+9,x+rand()*10,y+3+rand()*26)
    ctx.strokeStyle=i%4?'#6d251d44':'#fff0ce9a'
    ctx.lineWidth=.35+rand()*1.6
    ctx.stroke()
  }
  for(let i=0;i<900;i++){
    ctx.fillStyle=rand()<.7?'#341708':'#ffe6b490'
    ctx.fillRect(rand()*256,rand()*256,rand()*4,2)
  }
}

function cuts(scene,home,make,lid,burner){
  const p=(x,y,z)=>[x-.162,y-.118,z+.036]
  const crust=canvas(256,256,searedSurface)
  const food=[]
  function place(kit,name,[x,y,z],shape){
    // Preserve the original network slot as the authored cut settles onto
    // the actual bars. A resting cut can cool, move or flip independently.
    const slot=new Vector3(origin[0]+y,origin[1]-x,origin[2]+z)
    const world=[slot.x,slot.y,origin[2]+bars.z+bars.r+shape[0][1]+.0004]
    const b=portable(scene,home,kit,name,world,yaw,.05,.115,name==='Bife'?.24:.12,'food',
      {shape,slot,food:true,stable:true,bounce:.035,friction:.78,drag:22,spinDrag:36,stepLimit:.01})
    // Soft cuts span neighbouring bars. Resolve the upper contact against
    // their common tangent instead of rolling each sphere into a gap.
    b.grateDepth=(point,r)=>{
      const along=origin[1]-point.y-bars.first
      if(Math.abs(point.x-origin[0])>bars.half||along<0||along>bars.pitch*(bars.count-1))return 0
      const dz=point.z-origin[2]-bars.z
      return dz>bars.r?r+bars.r-dz:0
    }
    b.covered=()=>{
      const p=b.group.position
      return lid.rotation.x>-.65&&Math.abs(p.x-origin[0])<.24&&
        Math.abs(p.y-origin[1]-.14)<.42&&Math.abs(p.z-origin[2]-1)<.064
    }
    b.roast=roast(b,origin,burner)
    food.push(b)
  }
  for(let i=0;i<3;i++){
    const x=.136+i*.052,center=p(x,.10,.978)
    const kit=make('Chorizo',center.map(v=>-v),0)
    const curve=new CatmullRomCurve3([new Vector3(x,.013,.976),
      new Vector3(x-.023,.091,.981),new Vector3(x,.19,.974)])
    const color=i===1?0xbd592d:0x9d4120
    kit.add(new TubeGeometry(curve,20,.021,14),p(0,0,0),0xda906f,0,crust)
    for(const end of [0,1]){
      const point=curve.getPoint(end)
      kit.oval(p(point.x,point.y,point.z),[.021,.021,.021],color)
    }
    place(kit,'Chorizo',center,[-.085,-.045,0,.045,.09].map(y=>[0,.021,y,Math.abs(y)<.06?-.016:0]))
  }
  for(const x of [-.17,-.01]){
    const center=p(x,.11,.979)
    const kit=make('Bife',center.map(v=>-v),0)
    const cut=new Shape()
    cut.moveTo(-.054,-.092)
    cut.bezierCurveTo(-.094,.004,-.05,x<-.1?.13:.111,.033,.103)
    cut.bezierCurveTo(.076,.09,x<-.1?.026:.058,.04,.058,-.057)
    cut.bezierCurveTo(.07,-.113,-.041,-.123,-.054,-.092)
    const steak=new ExtrudeGeometry(cut,{depth:.032,bevelSize:.008,bevelThickness:.009,bevelSegments:3})
    const {position,uv,normal}=steak.attributes
    for(let i=0;i<position.count;i++){
      const u=position.getX(i),v=position.getY(i),z=position.getZ(i)
      if(Math.abs(normal.getZ(i))<.8)uv.setXY(i,.5+u*3.6+v*2.22,.29+z*11)
      else uv.setXY(i,.5+u*5,.5+v*3.75+z*.6)
      position.setZ(i,z+.0025*Math.sin(u*170)*Math.cos(v*94)+.0016*Math.cos(v*54+u*42))
    }
    steak.computeVertexNormals()
    // Blend the side normals across narrow strips of the bevel.
    for(let i=0;i<normal.count;i++){
      const n=new Vector3().fromBufferAttribute(normal,i)
      if(Math.abs(n.z)>.72)continue
      const radial=new Vector3(position.getX(i)*1.55,position.getY(i),0).normalize()
      n.lerp(radial,.52*(1-Math.abs(n.z))).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    steak.rotateZ(x<-.1?.11:-.08)
    kit.add(steak,p(x,.11,.963),0xffe7c9,0,crust)
    const fat=new CatmullRomCurve3([new Vector3(x+.051,.044,.996),
      new Vector3(x+.035,.121,.999),new Vector3(x+.049,.187,.996)])
    kit.add(new TubeGeometry(fat,14,.0085,8),p(0,0,0),0xedba86)
    place(kit,'Bife',center,[-.08,-.04,0,.04,.08].flatMap(y=>[-.035,0,.035].map(x=>[0,.024,y,x])))
  }
  return steam(scene,food)
}

function chassis({box,rod,add}){
  const black=0x171717
  for(const side of [-1,1]){
    const x=side*.589
    for(const end of [-1,1]){
      const y=end*.254
      const bottom=side===1?.084:.006
      box([x,y,(.978+bottom)/2],[.048,.05,.978-bottom],enamel,.003,coating)
      if(side<0){
        box([x,y,.008],[.05,.052,.016],black,.002)
      }else{
        // Wheel axles run front to back, with a recessed pressed steel hub.
        const center=[x,y+end*.04,.087]
        add(new TorusGeometry(.066,.021,10,40).rotateX(Math.PI/2),center,0x131416)
        rod([x,center[1]-.015,.087],[x,center[1]+.015,.087],.061,trim,0,36)
        rod([x,y,.087],[x,y+end*.06,.087],.021,0x707274,steel,24)
        rod([x,y+end*.059,.087],[x,y+end*.066,.087],.013,0xb9babc,steel,6)
      }
      for(const z of [.222,.632,.698,.953]){
        rod([x,y+end*.025,z],[x,y+end*.029,z],.012,trim,0,12)
        rod([x,y+end*.029,z],[x,y+end*.032,z],.0075,0x858788,steel,6)
      }
    }
    for(const z of [.215,.666,.934])
      box([x,0,z],[.046,.478,z===.215?.038:.087],enamel,.002,coating)
  }
  for(const y of [-.254,.254]){
    box([0,y,.215],[1.14,.047,.038],enamel,.002,coating)
    box([0,y,.665],[1.14,.044,.113],0x777671,.003,steel)
    box([0,y,.93],[1.14,.051,.091],enamel,.002,coating)
  }
  for(let i=0;i<5;i++)
    box([0,(i-2)*.107,.244],[1.129,.104,.022],[0x8f5129,0x995a30,0x98522a][i%3],.003,walnut)
  box([0,0,.704],[1.134,.522,.041],trim,.002)
  for(let i=0;i<8;i++){
    box([-.496+i*.1417,0,.744],[.139,.531,.037],i%2?0x895532:0x915d39,.0025,coating)
  }
}

function grate({box,rod,oval}){
  const rand=seed(4687)
  box([-.146,.011,.872],[.842,.44,.021],0x151516,.004)
  for(let i=0;i<110;i++){
    const x=-.53+rand()*.77,y=rand()*.38-.18
    const color=[0x393737,0x211916,0x9a3a15,0xd25519,0x4b3e34][i%5]
    oval([x,y,.89+rand()*.018],[.027+rand()*.022,.034,.021],color,25,rand(),6)
  }
  for(const y of [-.232,.233])box([-.144,y,.961],[.843,.023,.025],trim,.002)
  for(let i=0;i<bars.count;i++){
    const x=bars.first+i*bars.pitch
    rod([x,-bars.half,bars.z],[x,bars.half,bars.z],bars.r,0x696969,steel,8)
  }
  // The open side firebox has a separate grate and a folded metal divider.
  for(const x of [.30,.564])box([x,0,.917],[.008,.50,.123],trim,.002)
  box([.432,0,.849],[.277,.501,.013],0x161517)
  for(let i=0;i<7;i++){
    const x=.32+i*.037
    rod([x,-.25,.915],[x,.25,.915],.005,0x4e5152,steel,8)
  }
  for(const y of [-.14,0,.14])rod([.3,y,.905],[.561,y,.905],.006,trim)
  box([.296,0,.977],[.03,.55,.009],enamel,.002)
}

function hood({box,rod,add}){
  // Extrude the bent sheet section along the barrel axis, about the rear hinge.
  const profile=new Shape()
  profile.moveTo(-.568,0)
  profile.lineTo(-.568,.063)
  profile.bezierCurveTo(-.568,.123,-.515,.166,-.444,.166)
  profile.lineTo(-.056,.166)
  profile.quadraticCurveTo(0,.164,0,.117)
  profile.lineTo(0,0)
  profile.closePath()
  const shell=new ExtrudeGeometry(profile,{depth:.894,curveSegments:16,bevelSize:.003,bevelThickness:.003,bevelSegments:3})
  shell.rotateX(Math.PI/2).rotateZ(Math.PI/2)
  add(shell,[-.608,0,.006],0x414142,coating)
  box([-.161,-.284,.003],[.908,.574,.008],0x2a2826,.003)
  for(const x of [-.596,.274]){
    box([x,-.284,-.001],[.024,.552,.011],0x393937,.002,coating)
    for(const y of [-.505,-.053])rod([x,y,0],[x,y,-.011],.007,0x97948e,steel,6)
  }
  for(const y of [-.55,-.024])box([-.161,y,-.002],[.851,.016,.009],0x363535,.002)
  for(const x of [-.506,.174])rod([x-.057,.003,0],[x+.057,.003,0],.011,0x57585b,steel)
  for(const x of [-.282,-.04]){
    rod([x,-.565,.046],[x,-.628,.046],.009,0x999588,steel)
    rod([x-.011,-.63,.046],[x+.011,-.63,.046],.017,0x524437,steel)
  }
  rod([-.313,-.63,.046],[-.009,-.63,.046],.015,0xde9753,walnut,24)
}

export function grill(scene,home,doors){
  const make=(name,point,angle)=>fixture(scene,home,name,point,angle,16,[.81,.76,.69],[.54,.44,.32])
  const frame=make('Parrilla · chulengo',origin,yaw)
  chassis(frame)
  grate(frame)
  const display=canvas(1280,120,ctx=>apron(ctx))
  display.userData.screenId=6
  frame.add(new PlaneGeometry(1.125,.1055).rotateX(Math.PI/2),[0,-.277,.665],0xffffff,0,display)
  const first=home.clusters.length
  frame.build()
  const lid=new Group()
  lid.position.set(origin[0]+hinge[1],origin[1],origin[2]+hinge[2])
  lid.rotation.order='ZXY'
  lid.rotation.z=yaw
  const cover=make('Parrilla · tapa',[0,0,0],0)
  hood(cover)
  cover.build(lid)
  scene.add(lid)
  doors.addBarrier([origin[0],origin[1]-.41,1.98],[origin[0],origin[1]+.41,1.98],.29)
  const coals=new Vector3(origin[0],origin[1]+.14,origin[2]+.90)
  const material=home.clusters[first].m.material
  material.defines.GRILL=1
  const hot=material.uniforms.grillLit={value:true}
  const burner=fireSource(home,'grill',coals,[-.23,-.41,-.023],[.23,.41,.091],
    value=>{hot.value=value},()=>lid.rotation.x<-.65)
  return {display,lid,burner,cook:cuts(scene,home,make,lid,burner)}
}

export function asadoBoard(walker,{display,lid,cook,burner},changed){
  const {camera}=walker
  const ray=new Raycaster(),local=new Ray(),impact=new Vector3()
  const inverse=new Matrix4(),floor={floor:origin[2]}
  const front=new Box3().setFromCenterAndSize(new Vector3(...origin).add(new Vector3(0,0,.58)),new Vector3(.6,1.23,.8))
  const emberHit=new Vector3(),grateBox=burner.bounds.clone().translate(burner.point)
  const cover=new Box3(new Vector3(-.615,-.65,0),new Vector3(.294,.002,.172))
  let active=false,started=false,raised=false,progress=0
  function target(pointer){
    const eye=camera.position
    if(active||Math.abs(eye.x-origin[0])>3.4||Math.abs(eye.y-origin[1])>3.6||
      eye.z<origin[2]||eye.z>origin[2]+2.7)return false
    camera.updateMatrixWorld()
    aimRay(ray,camera,pointer)
    lid.updateMatrixWorld()
    local.copy(ray.ray).applyMatrix4(inverse.copy(lid.matrixWorld).invert())
    const lidHit=local.intersectBox(cover,impact)
    if(lidHit)impact.applyMatrix4(lid.matrixWorld)
    let part=lidHit?'lid':'asados'
    if(!burner.lit&&burner.accessible()&&ray.ray.intersectBox(grateBox,emberHit)&&
        (!lidHit||emberHit.distanceToSquared(ray.ray.origin)<impact.distanceToSquared(ray.ray.origin))){
      impact.copy(emberHit)
      part='coals'
    }else if(!lidHit&&!ray.ray.intersectBox(front,impact))return false
    if(eye.distanceToSquared(impact)>9||!walker.doors.visible(floor,eye.x,eye.y,impact.x-eye.x,impact.y-eye.y))return false
    return part
  }
  function open(resume){
    if(active)return
    active=true
    const dialog=document.createElement('dialog')
    const frame=document.createElement('iframe')
    frame.src='./asados.html?patio'
    frame.allow='camera; clipboard-write'
    frame.title='Pizarra de asados'
    dialog.className='asado-board'
    dialog.append(frame)
    document.body.append(dialog)
    const life=window.crypta.multiplayer?.lifecycle
    const cleanup=new AbortController()
    const {signal}=cleanup
    window.addEventListener('message',event=>{
      if(event.origin===location.origin&&event.source===frame.contentWindow&&event.data==='cerrar-asados')dialog.close()
    },{signal})
    life?.signal.addEventListener('abort',()=>dialog.close(),{once:true,signal})
    dialog.onclose=()=>{
      cleanup.abort()
      dialog.remove()
      active=false
      if(!life?.closed)resume?.()
    }
    dialog.showModal()
  }
  function follow(){
    started=true
    if(import.meta.env?.MODE==='director')return
    import('./feed.js').then(({feed})=>{
      const life=new AbortController()
      window.addEventListener('pagehide',event=>{if(!event.persisted)life.abort()},{once:true})
      feed(life.signal,(shows,online)=>{
        apron(display.image.getContext('2d'),shows.find(show=>!show.past),online)
        display.needsUpdate=true
        changed()
      })
    }).catch(()=>{started=false})
  }
  let dragging=false
  function grab(hand){
    const handle=new Vector3(-.16,-.63,.046)
    lid.localToWorld(handle)
    if(hand.position.distanceTo(handle)>.19&&(hand.ray.distanceToPoint(handle)>.15||target(hand)!=='lid'))return
    const start=hand.position.clone(),angle=progress*1.46
    dragging=true
    return {
      move(){
        const x=.63*Math.cos(angle)+start.x-hand.position.x
        const z=.63*Math.sin(angle)+hand.position.z-start.z
        progress=Math.min(1,Math.max(0,Math.atan2(z,x)/1.46))
        lid.rotation.x=-1.46*progress
      },
      release(){dragging=false;raised=progress>.5;changed()}
    }
  }
  function update(delta){
    const cooking=cook(delta,burner.lit&&lid.rotation.x<-.1,camera.position)
    if(dragging)return true
    if(!started&&camera.position.distanceToSquared(lid.position)<49)follow()
    if(progress===Number(raised))return cooking
    progress=Math.min(1,Math.max(0,progress+(raised?1:-1)*delta*1.9))
    lid.rotation.x=-1.46*progress
    return true
  }
  return {open,target,update,grab,
    relight(){
      if(!burner.accessible()||!burner.set(true))return false
      changed()
      return true
    },
    toggle(){raised=!raised;changed()},
    get lidLabel(){return raised?'Cerrar la tapa':'Abrir la tapa'},
    get active(){return active}}
}
