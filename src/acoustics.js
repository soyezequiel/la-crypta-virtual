// Rev15 world coordinates. Use the supporting span, never the jumping/bobbing eye.
import pavers from './pavers.json' with {type:'json'}

export function roomAt(x,y,h){
  if(y<.3)return 'street'
  if(h>5.94){
    if(y<3.51&&x<2.93)return 'street'
    if(y>15.00)return 'garden'
    if(y>11.19&&x>6.4)return 'office'
    if(y<3.5)return x<6.39?'bathA':'study'
    if(x<2.93&&y<8)return 'library'
    if(x>4.02&&x<6.39&&y>10.23)return 'bathB'
    return x<6.39?'upper':'landing'
  }
  if(y>17.3||y>13.14&&x<6.41&&!(x>2&&x<5.05&&y<14.77&&h>3))return 'garden'
  if(x>7.93&&y>8.1&&y<12.33&&h>.1&&h<5.95&&Math.abs(h-3.4)>.09)return 'stairs'
  if(h>2.9){
    if(x<6.4)return y<3.45?'studio':y<7.96?'salon':'dining'
    if(y>12.93)return 'kitchen'
    if(x>8.03&&y>=6.95&&y<8.96)return 'wc'
    return 'hall'
  }
  if(x<3.05)return y<3.34?'drive':'garage'
  if(y<3.44)return x>5.16?'front':'annex'
  if(y<6.56&&x>8.94)return 'courtYard'
  if(y<6.56&&x>6.45)return 'court'
  if(y<7.55&&x<6.45)return x<4.09?'passage':'storage'
  if(y>8.6&&x<6.41)return 'reception'
  if(y>12.44)return x<8.34?'wash':y>15.28?'service':'boiler'
  if(x>8.01&&y<9.55)return 'lounge'
  return 'checker'
}

export function floorAt(x,y,h,party=true){
  const room=roomAt(x,y,h)
  if(room==='garden'){
    if(h>5.94)return 'tile'
    if(h<.08)return 'tile'
    if(y<18.34||x>6.41&&y<22.5&&h<1.34)return 'stone'
    // Footprints of the 54 "Laja sobre césped" objects in the Blender export.
    for(const [a,b,c,d] of pavers){
      if(!party&&a>2.20&&a<7.99&&b>22.9&&b<25)continue
      if(x>=a&&x<=c&&y>=b&&y<=d)return 'stone'
    }
    return 'grass'
  }
  if(room==='street'||room==='drive')return 'stone'
  if(room==='stairs')return h>3.4?'timber':'tile'
  if(h>3){
    if(h>5.94&&(x>1.28&&x<3.6&&y>5.05&&y<6.7||x>6.84&&x<7.69&&y>8.48&&y<10.35))return 'rug'
    if(room==='dining'&&x>2.32&&x<4.74&&y>12.43&&y<14.32)return 'rug'
    if(room==='kitchen'||room==='wc'||room==='bathA'||room==='bathB'||room==='hall'&&y<3.57)return 'tile'
    return 'wood'
  }
  if(x>3.99&&x<5.91&&y>9.06&&y<10.64)return 'rug'
  if(room==='storage'&&x>4.17&&x<6.34&&y>5.66&&y<7.41)return 'tile'
  if(room==='passage'||x>3.05&&x<4.09&&y>.33&&y<3.45||x>=4.09&&x<6.43&&y>2.41&&y<3.45)return 'tile'
  if(y>7.55&&y<8.59&&x>3.01&&x<6.45||x>6.45&&y>6.56&&(x<8.01||y>9.55)||room==='courtYard')return 'tile'
  return 'concrete'
}

// Acoustic portals. A fixed connection represents a stairwell, arch or window.
// The two ends of the exterior are distinct so a rear door cannot open the street.
const links=[
  ['street','drive','streetL',.75],['drive','garage','left'],['drive','annex','side'],
  // The white annex door swings across the passage, blocking the second path.
  ['garage','checker','garage'],['annex','front','front'],['annex','passage','annex',.23,true],
  ['passage','storage','annex'],['storage','checker','storage'],['passage','checker',null,.82],
  ['court','checker','court'],['courtYard','checker','patio'],['reception','checker','glass',.36],
  ['checker','lounge',null,.85],['checker','wash',null,.81],['wash','garden','wash'],['wash','service','service'],
  ['wash','boiler','boiler'],['checker','stairs','serviceTop',.45],['stairs','hall',null,.76],
  ['street','hall','main'],['hall','wc','wc'],['hall','salon','salon'],
  ['hall','dining','dining'],['hall','kitchen','kitchen'],['salon','dining',null,.85],
  ['studio','salon',null,.82],['studio','street',null,.21],['dining','garden','gardenL',.28],
  ['kitchen','garden',null,.18],['stairs','landing',null,.75],['landing','study','study'],
  ['landing','upper','landing'],['upper','bathA','bathA'],['upper','library','library'],
  ['upper','bathB','bathB'],['landing','office','office'],['office','garden','terraceL',.3],
  ['library','street','miniL',.29]
]

// A handle radiates into both spaces that share the leaf. A closed door
// should still attenuate sources behind it, including other doors.
export function doorRoom(part,floor,listener){
  if(links.some(([a,b,id])=>id===part.id&&(listener===a||listener===b)))return listener
  return roomAt(part.x,part.y,floor)
}

// A collision at floor level belongs to that floor. Subtracting an object's
// assumed height can send a dropped cup to the garage below the salon.
export function objectRoom({x,y,z}){
  const floor=z>=6.08?6.08:z>=3.4?3.4:0
  return roomAt(x,y,Math.max(floor,z-.65))
}

// Short reflections and diffuse tail, mixed continuously by the listener's room.
export function reflections(room){
  switch(room){
    case 'street':case 'garden':return [.02,0]
    case 'drive':case 'courtYard':return [.12,.075]
    case 'bathA':case 'bathB':case 'wc':case 'service':return [.33,.09]
    case 'wash':case 'kitchen':case 'checker':return [.26,.14]
    case 'garage':case 'boiler':return [.19,.29]
    case 'hall':case 'landing':case 'stairs':return [.15,.24]
    case 'salon':case 'dining':return [.16,.105]
    case 'studio':case 'office':case 'library':return [.105,.04]
    default:return [.14,.07]
  }
}

export function portals(doors){
  const byId=new Map(doors.list.map(d=>[d.parts[0].id,d]))
  const graph=new Map()
  for(const [a,b,id,closed=.17,inverted=false] of links){
    const door=byId.get(id)
    if(id&&!door)throw Error('Missing acoustic portal '+id)
    for(const [from,to] of [[a,b],[b,a]]){
      if(!graph.has(from))graph.set(from,[])
      graph.get(from).push({to,door,closed,inverted})
    }
  }
  // Strongest transmitted path. Recompute only on room change or actual leaf movement.
  let previous,revision
  const levels=new Map(),pending=new Set()
  // The first aperture determines apparent direction, even for indirect routes.
  const first=levels.first=new Map()
  const apertures=new Map()
  for(const [id,d] of byId){
    const p=d.parts[0]
    apertures.set(d,{x:p.x+p.dx*.5,y:p.y+p.dy*.5,z:d.floor+1.14,id})
  }
  return function transmit(room){
    if(previous===room&&revision===doors.revision)return levels
    previous=room;revision=doors.revision
    levels.clear();first.clear();levels.set(room,1);pending.add(room)
    while(pending.size){
      let best
      for(const key of pending)if(!best||levels.get(key)>levels.get(best))best=key
      pending.delete(best)
      for(const {to,door,closed,inverted} of graph.get(best)){
        const a=inverted?1-door.t:door?.t||0
        const transmission=closed+(.88-closed)*a*a*(3-2*a)
        const level=levels.get(best)*transmission
        if(level>(levels.get(to)||0)){
          levels.set(to,level)
          first.set(to,first.get(best)??apertures.get(door))
          pending.add(to)
        }
      }
    }
    return levels
  }
}
