import {fireSource} from './extinguisher.js'
import {onTable} from './loose-props.js'
import {yardInteractions} from './yard-actions.js'
import {Vector3} from 'three'
import {worldEntity,tourView} from './world-entity.js'
import {furnitureSeats} from './seats.js'
import {depotSeats} from './depot-layout.js'
import {patioGravel} from './furniture.js'
import {furnitureDefaults} from './furniture-defaults.js'
import data from './furniture-data.json'
import floorURL from './furniture-floor.bin?url'

export async function floorChanges(){
  const response=await fetch(floorURL)
  if(!response.ok)throw Error('No se pudo cargar el plano de muebles')
  return new Uint8Array(await response.arrayBuffer())
}

// Clear the baked obstacles below movable pieces in both solo and shared visits.
function navigation(walker,bytes){
  const view=new DataView(bytes.buffer)
  const {spans,clearance}=walker
  function patch(grid,space,party){
    for(let i=0;i<bytes.length;i+=14){
      const k=view.getUint32(i,true)*5
      if(!party&&k>=37*25*1500&&grid[k]===44)continue
      grid.set(bytes.subarray(i+4,i+9),k)
      space?.set(bytes.subarray(i+9,i+14),k)
    }
  }
  let lastParty
  return {
    grid(party){
      const copy=spans.slice()
      patch(copy,null,party)
      return copy
    },
    use(party){
      if(party===lastParty)return
      lastParty=party
      patch(spans,clearance,party)
    }
  }
}

const names={
  'Salón · diván de terciopelo y almohadón':['divan','Diván'],
  'Palier · sillón orejero':['wing','Sillón orejero'],
  'Jardín · mesa de la notebook':['outside','Mesa de la notebook'],
  'Jardín · cuenco sobre ruedas':['cart','Cuenco sobre ruedas'],
  'Ratán · mesa':['rattanTable','Mesa de ratán'],
  'Postnet Lightning':['pos','Mesa del postnet'],
  'Metegol':['game','Metegol']
}

export function roomPlan({home,scene,walker,doors,sound,smoke,table,pc,futbol,pay,monument,extras,bytes,views}){
  const nav=navigation(walker,bytes),items=new Map(),parts=new Map()
  const destinations=new Map()
  const speaker=id=>({commit(matrix,angle,hidden){sound.moveEventPiece(id,matrix,hidden)}})
  const lamp=home.stageLamp.clone()
  const [gx,gy,,gz]=patioGravel,gravelCenter=new Vector3()
  home.gravelCover.set(gx,gy,1,0)
  function fireLight(){
    home.firePoint.value.copy(smoke.target).setW(smoke.hidden||!smoke.burner.lit?0:1)
  }
  function fireAudio(){sound.moveFire(smoke.target,smoke.hidden||!smoke.burner.lit)}
  smoke.burner=fireSource(home,'garden',smoke.target,[-.38,-.38,-.08],[.38,.38,.35],lit=>{
    if(!lit)smoke.extinguish()
    fireLight()
    fireAudio()
    walker.onInput?.()
  },()=>!!home.party.value&&!smoke.hidden)
  const definitions={
    stage:{view:53,walkable:true,footprint:[5.66,34.76,-.3525,1.35,3.98,1.94],
      components:[speaker('stage'),{move(matrix,angle,hidden){
        home.stageLamp.copy(lamp).applyMatrix4(matrix)
        if(hidden)home.stageLamp.z=-100
      }}]},
    coin:{view:81,footprint:[8.145,34.335,-.507,1.35,1.33,.15],components:[speaker('coin')]},
    brazier:{view:58,components:[smoke,{move:fireLight,commit:fireAudio}]},
    pool:{view:89,components:[table]},
    glass:{view:57,components:[pc]},
    game:{view:72,components:[futbol]},
    shelf:{components:[onTable(home,'shelf')]},
    pos:{view:82,components:[pay,onTable(home,'pos')]},
    obelisk:{view:79,components:[monument,speaker('obelisk'),onTable(home,'obelisk')]},
    rattanGravel:{footprint:patioGravel,groundCover:true,components:[{
      move(matrix,angle,hidden){
        gravelCenter.set(gx,gy,gz).applyMatrix4(matrix)
        const onLawn=!hidden&&Math.abs(gravelCenter.z-gz)<.05
        home.gravelCover.set(onLawn?gravelCenter.x:-100,gravelCenter.y,Math.cos(angle),Math.sin(angle))
      }
    }]},
    rattanTable:{view:62,components:[onTable(home,'rattanTable')]},balcony:{view:63,components:[onTable(home,'balcony')]},
    office1:{components:[onTable(home,'office1')]},office2:{view:64,components:[onTable(home,'office2')]}
  }
  const labels=new Map(data.list.map(o=>[o.id,o.name]))
  for(const {id,name,pose} of depotSeats){
    labels.set(id,name)
    definitions[id]={footprint:pose}
  }
  for(const [key,label] of Object.entries({brazier:'Brasero',coin:'Moneda de Bitcoin',balcony:'Mesa del balcón',bed:'Cama',nightstand:'Mesa de luz',stack1:'Mesas apiladas 1',
    stack2:'Mesas apiladas 2',fridge:'Heladera del patio',stool:'Mesa auxiliar del patio',rattanGravel:'Grava de los sillones'}))labels.set(key,label)
  let couch=0,bench=0
  for(const record of [...home.clusters,...extras]){
    const {m}=record
    let tag=names[m.name]
    if(m.name==='Ratán · asiento')tag=['rattan'+(++couch),'Sillón de ratán '+couch]
    if(m.name==='Jardín · banco')tag=['garden'+(++bench),'Banco del jardín '+bench]
    const id=m.userData.furniture||tag?.[0]
    if(!id)continue
    if(tag)labels.set(id,tag[1])
    m.userData.furniture=id
    if(!parts.has(id))parts.set(id,[])
    parts.get(id).push(record)
  }
  for(const [id,name] of labels){
    const group=parts.get(id)
    if(!group?.length)continue
    const {view,components=[],...options}=definitions[id]??{}
    if(view)components.push(tourView(views,view))
    const piece=worldEntity(scene,id,name,group,{...options,components})
    piece.defaultPose=furnitureDefaults.get(id)??piece.origin
    if(view)destinations.set(view,piece)
    items.set(id,piece)
  }
  const seats=furnitureSeats(items)
  const blocks=(x,y,floor,from)=>{
    for(const piece of items.values())if(piece.blocks(x,y,floor,from))return true
    return false
  }
  function updateFloor(party){
    nav.use(party)
    const stage=items.get('stage')
    doors.platform=party&&stage&&!stage.hidden?stage:null
  }
  doors.furniture=blocks
  function apply(poses,party){
    let changed=false
    for(const piece of items.values())if(piece.set(poses.get(piece.id)??piece.defaultPose))changed=true
    updateFloor(party)
    if(!changed)return false
    seats.update()
    doors.revision++
    return true
  }
  const yard=yardInteractions({home,walker,items,seats,doors,smoke})
  return {items,seats,apply,updateFloor,grid:nav.grid,extras,destinations,...yard}
}
