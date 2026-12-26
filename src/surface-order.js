const byDepth=(a,b)=>a.order-b.order||a.z-b.z||a.id-b.id

// Nearby surfaces can tie in the depth buffer. Precompute which pairs of
// different shaders must stay in depth order. Include the full wind and
// gravel displacement of the grass as well as a margin for depth precision.
export function prepareSurfaceOrder(list){
  const shaders=[]
  const fixed=[]
  for(const item of list){
    const {material}=item.m
    let shader=shaders.find(s=>s.material===material)
    if(!shader){
      shader={material,slot:shaders.length,pass:0,draws:[]}
      shaders.push(shader)
    }
    item.shader=shader
    item.order=material.userData.surfaceOrder??material.id
    item.pass=-1
    item.neighbors=[]
    item.rank=0
    if(!item.center)continue
    const box=item.bounds.clone(),a=item.m.geometry.attributes.position.array
    for(let i=3;i<a.length;i+=10)if(a[i]>=29&&a[i]<=36){
      const wind=.13*Math.max(0,box.max.z-1.35)
      box.min.x-=wind
      box.max.x+=wind
      box.min.z=Math.min(box.min.z,1.341)
      break
    }
    box.expandByScalar(.2)
    for(const other of fixed){
      if(item.order!==other.item.order||item.shader===other.item.shader)continue
      if(!box.intersectsBox(other.box))continue
      item.neighbors.push(other.item)
      other.item.neighbors.push(item)
    }
    fixed.push({box,item})
  }
  return draws=>{
    draws.sort(byDepth)
    schedule(draws,shaders)
    // A single depth sort also orders each shader's draws. The pass is
    // monotonic within one shader, so equal ranks are already contiguous.
    return shaders
  }
}

// Assign the earliest possible shader pass, keeping overlapping objects
// and all members of the same shader in their original order. Movable
// parts separate passes because their bounds can change at any time.
function schedule(draws,shaders){
  let floor=0,top=0
  for(const shader of shaders)shader.pass=shader.draws.length=0
  for(const item of draws){
    const {shader}=item
    let pass
    if(item.center){
      pass=Math.max(shader.pass,floor)
      for(const other of item.neighbors){
        if(other.pass>=pass)pass=other.pass+(other.shader.slot>shader.slot?1:0)
      }
      shader.pass=pass
      top=Math.max(pass,top)
    }else{
      pass=++top
      floor=++top
    }
    shader.draws.push(item)
    item.pass=pass
    item.m.userData.surfaceRank=item.rank=pass*shaders.length+shader.slot
  }
}

// Preserve the renderer's normal sort keys. A batch occupies the position
// of its first member. Mirrors and shadow cameras use the original order.
export function surfaceOrder(a,b){
  const priority=a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
    (a.material.userData.surfaceOrder??a.material.id)-(b.material.userData.surfaceOrder??b.material.id)||
    a.materialVariant-b.materialVariant
  if(priority)return priority
  const first=a.group?.surfaceDraw??a,second=b.group?.surfaceDraw??b
  return (first.rank??a.object.userData.surfaceRank??0)-(second.rank??b.object.userData.surfaceRank??0)||
    first.z-second.z||first.id-second.id
}
