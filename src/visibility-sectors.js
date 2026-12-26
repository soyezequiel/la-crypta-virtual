import {Box3} from 'three'
import {roomAt} from './acoustics.js'

// Room names are locality hints only. A slab can cross several rooms, so
// always test the union of the actual boxes. Outside, split long streets
// and the garden into shorter sections. Dynamic bounds stay independent.
export function visibilitySectors(clusters,walls){
  const panels=new Set(walls.map(w=>w.mesh))
  const groups=new Map(),independent=[],sectors=[]
  for(const c of clusters){
    const {m,bounds,center}=c
    if(c.leaf||m.userData.furniture||panels.has(m)){
      independent.push(c)
      continue
    }
    const {x,y,z}=center
    const key=[roomAt(x,y,z),Math.floor(x/4),Math.floor(y/4),Math.floor(z/3)].join('/')
    let sector=groups.get(key)
    if(!sector){
      sector={box:new Box3(),items:[]}
      groups.set(key,sector)
    }
    sector.items.push(c)
    sector.box.union(bounds)
    sector.box.min.z=Math.min(sector.box.min.z,c.min[2])
  }
  for(const sector of groups.values()){
    if(sector.items.length<3)independent.push(...sector.items)
    else{
      sector.lo=sector.box.min.toArray()
      sector.hi=sector.box.max.toArray()
      sectors.push(sector)
    }
  }
  return {independent,sectors}
}

// A portal is the space left open between projected opaque panels. A box
// can span two separate panels even if neither one covers it alone.
// Subdivide only for the visibility test. Any unresolved strip (including
// a crack, glass or a door opening) keeps the original geometry visible.
export function portalParts(item){
  if(item.slices)return item.slices
  const {lo,hi}=item
  let axis=0
  for(let i=1;i<3;i++)if(hi[i]-lo[i]>hi[axis]-lo[axis])axis=i
  const middle=(lo[axis]+hi[axis])*.5
  const left=hi.slice(),right=lo.slice()
  left[axis]=right[axis]=middle
  return item.slices=[{lo,hi:left},{lo:right,hi}]
}
