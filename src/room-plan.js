import {Vector3} from 'three'
import {worldEntity,tourView} from './world-entity.js'
import {patioGravel} from './furniture.js'
import data from './furniture-data.json'
import floorURL from './furniture-floor.bin?url'

export async function floorChanges(){
  const response=await fetch(floorURL)
  if(!response.ok)throw Error('No se pudo cargar el plano de muebles')
  return new Uint8Array(await response.arrayBuffer())
}

// Keep the authored grid for solo play. The sparse patch contains the floors
// below the furniture and the headroom of each storey in those cells.
function navigation(walker,bytes){
  const view=new DataView(bytes.buffer),original=bytes.slice()
  const {spans,clearance}=walker
  const cell=i=>view.getUint32(i,true)*5
  for(let i=0;i<bytes.length;i+=14){
    const k=cell(i)
    original.set(spans.subarray(k,k+5),i+4)
    original.set(clearance.subarray(k,k+5),i+9)
  }
  function patch(grid,space,values,party){
    for(let i=0;i<bytes.length;i+=14){
      const k=cell(i)
      if(!party&&k>=37*25*1500&&grid[k]===44)continue
      grid.set(values.subarray(i+4,i+9),k)
      space?.set(values.subarray(i+9,i+14),k)
    }
  }
  let enabled=false,lastParty
  return {
    grid(party){
      const copy=spans.slice()
      patch(copy,null,bytes,party)
      return copy
    },
    use(on,party){
      if(enabled===on&&(!on||party===lastParty))return
      lastParty=party
      patch(spans,clearance,on?bytes:original,party)
      enabled=on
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
  const definitions={
    stage:{view:53,walkable:true,footprint:[5.66,34.76,-.3525,1.35,3.98,1.94],
      components:[speaker('stage'),{move(matrix,angle,hidden){
        home.stageLamp.copy(lamp).applyMatrix4(matrix)
        if(hidden)home.stageLamp.z=-100
      }}]},
    coin:{view:81,footprint:[8.145,34.335,-.507,1.35,1.33,.15],components:[speaker('coin')]},
    brazier:{view:58,components:[smoke,{
      move(matrix,angle,hidden){home.firePoint.value.copy(smoke.target).setW(hidden?0:1)},
      commit(){sound.moveFire(smoke.target,smoke.hidden)}
    }]},
    pool:{components:[table]},
    glass:{view:57,components:[pc]},
    game:{view:72,components:[futbol]},
    pos:{view:82,components:[pay]},
    obelisk:{view:79,components:[monument,speaker('obelisk')]},
    rattanGravel:{footprint:patioGravel,groundCover:true,components:[{
      move(matrix,angle,hidden){
        gravelCenter.set(gx,gy,gz).applyMatrix4(matrix)
        const onLawn=!hidden&&Math.abs(gravelCenter.z-gz)<.05
        home.gravelCover.set(onLawn?gravelCenter.x:-100,gravelCenter.y,Math.cos(angle),Math.sin(angle))
      }
    }]},
    rattanTable:{view:62},balcony:{view:63},office2:{view:64}
  }
  const labels=new Map(data.list.map(o=>[o.id,o.name]))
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
    if(view)destinations.set(view,piece)
    items.set(id,piece)
  }
  const blocks=(x,y,floor,from)=>{
    for(const piece of items.values())if(piece.blocks(x,y,floor,from))return true
    return false
  }
  function apply(poses,party){
    let changed=false
    for(const piece of items.values())if(piece.set(poses.get(piece.id)||piece.origin))changed=true
    const on=poses.size>0
    nav.use(on,party)
    const stage=items.get('stage')
    doors.platform=on&&party&&stage&&!stage.hidden?stage:null
    doors.furniture=on?blocks:null
    if(!changed)return false
    doors.revision++
    return true
  }
  return {items,apply,grid:nav.grid,extras,destinations}
}
