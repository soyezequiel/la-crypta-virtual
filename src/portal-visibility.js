// Conservative visibility between a small volume of possible viewpoints
// and the scene's static sectors. The doors and windows are openings in
// the opaque geometry. No connectivity or wall is inferred from a room name.
const limit=32
const inset=.005
export const portalClearance=.15

// Project an inset wall edge away from the least favourable eye in the
// whole source box. Near and far are positive distances to the plane.
function lower(offset,near,far){
  return offset/(offset>0?near:far)
}
function upper(offset,near,far){
  return offset/(offset<0?near:far)
}
function cone(w,lo,hi,sign,near,far){
  const {u,v,x,y,X,Y,nx,ny}=w
  const a=x+inset,b=y+inset,A=X-inset,B=Y-inset
  const l=lower(a-lo[u],near,far),r=upper(A-hi[u],near,far)
  const d=lower(b-lo[v],near,far),t=upper(B-hi[v],near,far)
  let diag=0,edge=0
  if(nx){
    edge=1+nx*(nx<0?X:x)+ny*(ny<0?Y:y)-inset*(Math.abs(nx)+Math.abs(ny))
    diag=upper(edge-nx*(nx<0?lo[u]:hi[u])-ny*(ny<0?lo[v]:hi[v]),near,far)
  }
  return {w,sign,a,b,A,B,l,r,d,t,diag,edge}
}

// A target must be inside every extruded edge at both ends of its depth
// interval. This also checks the diagonal of unpaired triangle panels.
export function covers(c,lo,hi){
  const {k,u,v,plane,nx,ny}=c.w
  const front=c.sign>0?lo[k]-plane:plane-hi[k]
  if(front<=.02)return false
  const back=c.sign>0?hi[k]-plane:plane-lo[k]
  return lo[u]>c.a+c.l*(c.l>0?back:front)&&hi[u]<c.A+c.r*(c.r<0?back:front)&&
    lo[v]>c.b+c.d*(c.d>0?back:front)&&hi[v]<c.B+c.t*(c.t<0?back:front)&&
    (!nx||nx*(nx<0?lo[u]:hi[u])+ny*(ny<0?lo[v]:hi[v])<c.edge+c.diag*(c.diag<0?back:front))
}

// Build one potential visibility set per visited camera cell. Cache only
// static occluders, and recheck that the referenced wall is being drawn.
export function portalVisibility(walls,sectors){
  const cells=new Map()
  let last
  function region(camera,stereo=false){
    const p=camera.position
    const x=Math.round(p.x),y=Math.round(p.y),z=Math.round(p.z*2)
    const outdoor=x< -2||x>13||y< -3||y>22
    if(z<0||z>21||outdoor&&(!stereo||x< -8||x>20||y< -22||y>40))return
    // Include the street and the rear garden without aliasing floors.
    const key=x+32*y+2048*z
    if(last?.key===key)return last
    const found=cells.get(key)
    if(found)return last=found
    const lo=[x-.5,y-.5,z*.5-.25],hi=[x+.5,y+.5,z*.5+.25]
    const panels=[],stereoPanels=[],cones=[]
    for(const w of walls){
      const {k,u,v,plane}=w
      const a=Math.max(0,lo[k]-plane,plane-hi[k])
      const b=Math.max(0,lo[u]-w.X,w.x-hi[u])
      const c=Math.max(0,lo[v]-w.Y,w.y-hi[v])
      const r2=a*a+b*b+c*c
      const area=(w.X-w.x)*(w.Y-w.y)
      // A distant facade can cover many rooms, even through a doorway.
      // Bound candidates once per cell, before the per-frame projection.
      if(r2<=900&&area>=.001*r2)stereoPanels.push(w)
      if(outdoor||r2>144)continue
      // Solid angle is at most area / distance² for any eye in this cell.
      const threshold=k===1&&plane>lo[k] ? .009 : .04
      if(area>=threshold*r2)panels.push(w)
      if(a>portalClearance&&area>.008*r2){
        const sign=plane>hi[k]?1:-1
        const far=sign>0?plane-lo[k]:hi[k]-plane
        cones.push(cone(w,lo,hi,sign,a,far))
      }
    }
    const blockers=outdoor?undefined:sectors.map(({lo,hi})=>{
      for(const c of cones)if(covers(c,lo,hi))return c.w.mesh
    })
    function activate(){
      for(const w of stereoPanels)w.portal=null
      for(const c of cones)c.w.portal=c
    }
    const sector={key,panels,stereoPanels,blockers,activate}
    if(cells.size>=limit)cells.delete(cells.keys().next().value)
    cells.set(key,sector)
    return last=sector
  }
  return {region}
}
